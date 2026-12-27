import type { IslandId } from '@/shared/types';

import {
  focusOn,
  islandView,
  pan,
  project,
  startView,
  zoomAt,
  type GroundPoint,
  type ScreenPoint,
  type Size,
  type View,
} from './camera';
import { isleOf } from './isles';

/** Parmak kalkınca kaymanın sönme hızı. */
const FRICTION = 5;
const GLIDE = 6;
/** Açılışta kamera köye gökten, daha yavaş iner. */
const DESCENT = { glide: 1.5, zoom: 0.4 };
const SELECT_ZOOM = 58;
/** Yarı genişliği bundan büyük yerler (çevredeki adalar) daha uzaktan görünür. */
const WIDE = { half: 2, zoom: 40 };

/** İzlenen karakter ekranın bu kısmında kaldıkça kamera kıpırdamaz (genişliğin ve yüksekliğin oranı). */
const COMFORT = { left: 0.18, right: 0.82, top: 0.3, bottom: 0.74 };
const FOLLOW = 3;
/** Karakter ekranın bu kadar dışındaysa (ekran boyunun oranı) kamera onun peşine düşmez. */
const FAR_OFF = 0.3;
/** Bir adadan ötekine uçuş. */
const HOP = 3;
/** Hızlı kaydırma: saniyedeki piksel ve yana gidişin dikeye oranı. */
const FLING = { speed: 900, sideways: 1.5 };
/** Kamera adanın görünümüne bu kadar yakınsa o adaya odaklanmış sayılır (zemin birimi, yakınlık oranı). */
const RESTING = { distance: 2.4, zoom: 1.35 };

/** Kameranın o anki durumu: sürükleme, kayma ve seçilen yere süzülme. */
export class CameraRig {
  view: View = { x: 0, y: 0, zoom: 40 };
  private size: Size = { width: 0, height: 0 };
  private goal: View | null = null;
  private velocity = { left: 0, top: 0 };
  private returnTo: View | null = null;
  private draggedAt = 0;
  private pace = GLIDE;
  /** Karakter yola çıkmadan önceki görünüm; kullanıcı haritayı oynatınca izleme bırakılır. */
  private following: { from: View } | 'released' | null = null;
  /** Açık adalar, geçiş sırasıyla. */
  private open: readonly IslandId[] = ['home'];
  private destination: IslandId | null = null;
  /** Sürükleme başladığında odaklanılan ada; hızlı kaydırma buradan sonrakine geçirir. */
  private draggedFrom: IslandId | null | undefined = undefined;
  /** Başka adadaki bir olayı gösterip geri dönmek için. */
  private glance: { from: View; seconds: number } | null = null;

  /** `still`: hareket azaltılmışsa kamera süzülmez, doğrudan yerine geçer. */
  constructor(private readonly still: boolean) {}

  resize(size: Size): void {
    const first = this.size.width === 0;
    this.size = size;
    this.view = first ? startView(size) : pan(this.view, 0, 0, size);
  }

  /** Açılış: kamera bulutların üstünden köye iner. */
  enter(): void {
    if (this.still) return;
    const start = startView(this.size);
    this.view = { ...start, zoom: start.zoom * DESCENT.zoom };
    this.travel(start);
    this.pace = DESCENT.glide;
  }

  setOpen(open: readonly IslandId[]): void {
    this.open = open;
  }

  /** Kameranın baktığı ya da gitmekte olduğu ada. */
  get island(): IslandId {
    if (this.destination) return this.destination;
    const reach = (id: IslandId) => this.offset(isleOf(id)) - isleOf(id).radius;
    return this.open.reduce((best, next) => (reach(next) < reach(best) ? next : best));
  }

  goTo(island: IslandId): void {
    this.stopFollowing();
    this.glance = null;
    this.returnTo = null;
    this.destination = island;
    this.travel(islandView(isleOf(island), this.size));
    this.pace = HOP;
  }

  /** Olayın geçtiği adayı bir süre gösterir, kullanıcı haritaya dokunmadıysa geri döner. */
  show(island: IslandId, seconds: number): void {
    if (this.returnTo || this.island === island) return;
    const from = this.goal ?? this.view;
    this.goTo(island);
    this.glance = { from, seconds };
  }

  /** Bakılan ada kapandı: bulutlar toplanırken bekler, sonra köye döner. */
  leave(seconds: number): void {
    this.returnTo = null;
    this.glance = { from: startView(this.size), seconds };
  }

  /** Ekranın ortasının noktaya uzaklığı. Derinlik ekranda yarıya iner. */
  private offset({ x, y }: GroundPoint): number {
    const dx = x - this.view.x;
    const dy = y - this.view.y;
    return Math.hypot((dx + dy) * Math.SQRT1_2, (dy - dx) * Math.SQRT1_2 * 0.5);
  }

  private get restingAt(): IslandId | null {
    const { island } = this;
    const rest = islandView(isleOf(island), this.size);
    const ratio = this.view.zoom / rest.zoom;
    const near = this.offset(rest) < RESTING.distance && ratio < RESTING.zoom && ratio > 1 / RESTING.zoom;
    return near || this.destination ? island : null;
  }

  /** Haritayı elle oynatmak, süren her kendiliğinden hareketi bırakır. */
  private take(): void {
    this.stopFollowing();
    this.goal = null;
    this.glance = null;
    this.destination = null;
  }

  /** Sürükleme yeni bittiyse parmağın altında kalan etikete basılmış sayılmaz. */
  get justDragged(): boolean {
    return Date.now() - this.draggedAt < 120;
  }

  drag(left: number, top: number): void {
    this.draggedAt = Date.now();
    if (this.draggedFrom === undefined) this.draggedFrom = this.restingAt;
    this.take();
    this.velocity = { left: 0, top: 0 };
    this.view = pan(this.view, left, top, this.size);
  }

  /** Parmak kalktı. Odaklanılan adadan yana hızlı kaydırıldıysa sıradaki adaya geçer. */
  release(velocityLeft: number, velocityTop: number): void {
    const from = this.draggedFrom;
    this.draggedFrom = undefined;
    const sideways = Math.abs(velocityLeft) > Math.abs(velocityTop) * FLING.sideways;
    if (from && sideways && Math.abs(velocityLeft) > FLING.speed) {
      const next = this.open[this.open.indexOf(from) + (velocityLeft < 0 ? 1 : -1)];
      if (next) {
        this.goTo(next);
        return;
      }
    }
    if (!this.still) this.velocity = { left: velocityLeft, top: velocityTop };
  }

  zoom(factor: number, focus: ScreenPoint): void {
    this.take();
    this.view = zoomAt(this.view, factor, focus, this.size);
  }

  focus(point: GroundPoint & { half: number }, lift: number): void {
    this.stopFollowing();
    this.glance = null;
    this.destination = null;
    // Kamera hâlâ yoldaysa (açılış inişi gibi) yarı yoldaki değil, varacağı görünüm hatırlanır.
    this.returnTo ??= this.goal ?? this.view;
    const zoom = point.half > WIDE.half ? WIDE.zoom : Math.max(this.view.zoom, SELECT_ZOOM);
    this.travel(focusOn(point, zoom, lift, this.size));
  }

  /** Kart kapanınca, kullanıcı bu arada kamerayı oynatmadıysa eski görünüme döner. */
  unfocus(): void {
    if (this.returnTo) this.travel({ ...this.view, zoom: this.returnTo.zoom });
    this.returnTo = null;
  }

  /**
   * Yoldaki karakter ekranın kenarına yaklaşınca haritayı onunla kaydırır. Karakter evine dönünce
   * `null` gelir ve kamera baştaki görünümüne süzülür.
   */
  follow(point: GroundPoint | null, delta: number): void {
    if (this.still) return;
    if (!point) {
      if (this.following && this.following !== 'released') {
        this.travel(this.following.from);
        this.pace = FOLLOW;
      }
      this.following = null;
      return;
    }
    if (this.following === 'released' || this.returnTo || this.goal) return;
    const { width, height } = this.size;
    const at = project(point, this.view, this.size);
    // Kullanıcı başka adaya bakıyorsa kamera onu oradan çekip almaz.
    const outside = Math.max(
      Math.abs(beyond(at.left, 0, width)) / width,
      Math.abs(beyond(at.top, 0, height)) / height
    );
    if (!this.following && outside > FAR_OFF) return;
    const left = beyond(at.left, width * COMFORT.left, width * COMFORT.right);
    const top = beyond(at.top, height * COMFORT.top, height * COMFORT.bottom);
    if (left === 0 && top === 0) return;
    this.following ??= { from: this.view };
    const part = 1 - Math.exp(-delta * FOLLOW);
    this.view = pan(this.view, -left * part, -top * part, this.size);
  }

  private stopFollowing(): void {
    if (this.following) this.following = 'released';
  }

  update(delta: number): void {
    if (this.glance) {
      this.glance.seconds -= delta;
      if (this.glance.seconds <= 0) {
        this.travel(this.glance.from);
        this.pace = HOP;
        this.glance = null;
        this.destination = null;
      }
    }
    if (this.goal) {
      const part = 1 - Math.exp(-delta * this.pace);
      const { x, y, zoom } = this.view;
      this.view = {
        x: x + (this.goal.x - x) * part,
        y: y + (this.goal.y - y) * part,
        zoom: zoom + (this.goal.zoom - zoom) * part,
      };
      if (Math.abs(this.goal.x - x) + Math.abs(this.goal.y - y) + Math.abs(this.goal.zoom - zoom) < 0.02) {
        this.goal = null;
        this.destination = null;
      }
      return;
    }
    const { left, top } = this.velocity;
    if (Math.hypot(left, top) < 8) return;
    this.view = pan(this.view, left * delta, top * delta, this.size);
    const slow = Math.exp(-delta * FRICTION);
    this.velocity = { left: left * slow, top: top * slow };
  }

  private travel(view: View): void {
    this.velocity = { left: 0, top: 0 };
    this.pace = GLIDE;
    if (this.still) this.view = view;
    else this.goal = view;
  }
}

/** Sınırın ne kadar dışında; içindeyse 0. */
function beyond(value: number, min: number, max: number): number {
  return value < min ? value - min : Math.max(0, value - max);
}
