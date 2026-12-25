import { focusOn, pan, startView, zoomAt, type GroundPoint, type ScreenPoint, type Size, type View } from './camera';

/** Parmak kalkınca kaymanın sönme hızı. */
const FRICTION = 5;
const GLIDE = 6;
/** Açılışta kamera köye gökten, daha yavaş iner. */
const DESCENT = { glide: 1.5, zoom: 0.4 };
const SELECT_ZOOM = 58;
/** Yarı genişliği bundan büyük yerler (çevredeki adalar) daha uzaktan görünür. */
const WIDE = { half: 2, zoom: 40 };

/** Kameranın o anki durumu: sürükleme, kayma ve seçilen yere süzülme. */
export class CameraRig {
  view: View = { x: 0, y: 0, zoom: 40 };
  private size: Size = { width: 0, height: 0 };
  private goal: View | null = null;
  private velocity = { left: 0, top: 0 };
  private returnTo: View | null = null;
  private draggedAt = 0;
  private pace = GLIDE;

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

  /** Sürükleme yeni bittiyse parmağın altında kalan etikete basılmış sayılmaz. */
  get justDragged(): boolean {
    return Date.now() - this.draggedAt < 120;
  }

  drag(left: number, top: number): void {
    this.draggedAt = Date.now();
    this.goal = null;
    this.velocity = { left: 0, top: 0 };
    this.view = pan(this.view, left, top, this.size);
  }

  release(velocityLeft: number, velocityTop: number): void {
    if (!this.still) this.velocity = { left: velocityLeft, top: velocityTop };
  }

  zoom(factor: number, focus: ScreenPoint): void {
    this.goal = null;
    this.view = zoomAt(this.view, factor, focus, this.size);
  }

  focus(point: GroundPoint & { half: number }, lift: number): void {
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

  update(delta: number): void {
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
