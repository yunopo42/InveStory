import { Group, MathUtils, type Object3D } from 'three';

import type { DragonMood } from '@/shared/types';

import type { GroundPoint } from './camera';
import type { WorldMaterials } from './materials';
import { createModel, type MeshPart } from './models';

const SCALE = 1.5;
/** Otururken kameraya bakar. */
const FACING_CAMERA = Math.PI / 4;
const FLIGHT_SECONDS = 9;
/** Kalkışta biraz yükselir; binaların üstünden geçerken daha yüksekten uçar. */
const TAKE_OFF_HEIGHT = 0.5;
const FLIGHT_HEIGHT = 2.4;
/** Uçuş halkasının köye doğru uzunluğu ve genişliği; kale halkanın içinde kalır. */
const LOOP = { length: 3.4, width: 2.6 };
/** Uyanıkken oturduğu yerde bu kadar saniyede bir kanatlarını açıp çırpar. */
const STRETCH = { every: 5, seconds: 2 };

interface Manner {
  /** Soluk hızı (saniyedeki tur) ve başın eğikliği (artı öne eğer). */
  breath: number;
  headTilt: number;
  /** Kanatların açıklığı: 0 dinlenir, 1 tam açık. */
  wings: number;
  eyesClosed: boolean;
  /** İki hareket arasındaki saniye; `null` ise yerinden kalkmaz. */
  restlessAfter: number | null;
}

const manners: Record<DragonMood, Manner> = {
  happy: { breath: 0.32, headTilt: -0.04, wings: 0.9, eyesClosed: false, restlessAfter: 9 },
  calm: { breath: 0.2, headTilt: 0.02, wings: 0.55, eyesClosed: false, restlessAfter: null },
  excited: { breath: 0.55, headTilt: -0.1, wings: 1, eyesClosed: false, restlessAfter: 4 },
  concerned: { breath: 0.26, headTilt: 0.14, wings: 0.35, eyesClosed: false, restlessAfter: null },
  tired: { breath: 0.14, headTilt: 0.22, wings: 0.2, eyesClosed: true, restlessAfter: null },
  celebrating: { breath: 0.55, headTilt: -0.12, wings: 1, eyesClosed: false, restlessAfter: 25 },
};

/** Köyün ejderhası: ruh hâline göre soluk alır, kanat çırpar, zıplar, kutlamada köyü dolaşır. */
export class DragonActor {
  readonly group = new Group();
  private readonly parts: Record<string, Object3D>;
  private mood: DragonMood = 'calm';
  private time = 0;
  private rest = 3;
  /** Süren hareketin başından beri geçen saniye. */
  private hop: number | null = null;
  private flight: number | null = null;
  private wings = 0.5;
  private tilt = 0;

  constructor(
    parts: readonly MeshPart[],
    materials: WorldMaterials,
    private readonly home: Required<GroundPoint>,
    private readonly still: boolean
  ) {
    const model = createModel(parts, materials);
    this.parts = Object.fromEntries(model.children.map((part) => [part.name, part]));
    this.group.add(model);
    this.group.scale.setScalar(SCALE);
    this.update(0);
  }

  setMood(mood: DragonMood): void {
    // Her kayıtta köy yeniden hesaplanır; aynı ruh hâli hareketi baştan başlatmaz.
    if (mood !== this.mood) this.rest = 6;
    this.mood = mood;
    if (this.still) this.update(0);
  }

  /** Olumlu bir hareket olunca yerinde sevinir. */
  cheer(): void {
    if (!this.still && this.flight === null) this.hop = 0;
  }

  celebrate(): void {
    if (!this.still && this.flight === null) this.flight = 0;
  }

  /** Köyün üstünden süzülüp yuvasına konar. */
  comeHome(): void {
    if (!this.still) this.flight = FLIGHT_SECONDS * 0.42;
  }

  update(delta: number): void {
    this.time += delta;
    const manner = manners[this.mood];
    // Hareketsiz görünümde ruh hâli hemen yansır.
    const ease = this.still ? 1 : 1 - Math.exp(-delta * 3);
    this.wings += (manner.wings - this.wings) * ease;
    this.tilt += (manner.headTilt - this.tilt) * ease;

    if (manner.restlessAfter !== null && this.hop === null && this.flight === null && !this.still) {
      this.rest -= delta;
      if (this.rest <= 0) {
        this.rest = manner.restlessAfter;
        if (this.mood === 'celebrating') this.flight = 0;
        else this.hop = 0;
      }
    }

    const breath = Math.sin(this.time * manner.breath * Math.PI * 2);
    const { body, head, tail, eyes_open: open, eyes_closed: closed } = this.parts;
    body.scale.y = body.scale.x * (1 + breath * 0.012);
    tail.rotation.y = Math.sin(this.time * 0.9) * 0.16;
    const look = Math.sin(this.time * 0.37) * Math.sin(this.time * 0.23) * 0.42;
    for (const part of [head, open, closed]) part.rotation.set(this.tilt + breath * 0.02, look, 0);
    const blink = manner.eyesClosed || (!this.still && this.time % 4.3 < 0.14);
    open.visible = !blink;
    closed.visible = blink;

    let flap = breath * 0.05;
    let spread = this.wings;
    let height = 0;
    let turn = FACING_CAMERA;
    let x = this.home.x;
    let y = this.home.y;

    if (this.flight !== null) {
      this.flight += delta;
      const part = Math.min(1, this.flight / FLIGHT_SECONDS);
      const lift = Math.sin(Math.PI * MathUtils.smoothstep(Math.min(part, 1 - part) * 2, 0, 0.5) * 0.5);
      // Yuvadan başlayıp yuvada biten, köyün üstünden geçen halka
      const angle = Math.PI * 2 * MathUtils.smootherstep(part, 0, 1);
      x = this.home.x + LOOP.length * (1 - Math.cos(angle)) + LOOP.width * Math.sin(angle);
      y = this.home.y - LOOP.length * (1 - Math.cos(angle)) + LOOP.width * Math.sin(angle);
      height = lift * TAKE_OFF_HEIGHT + ((1 - Math.cos(angle)) / 2) * FLIGHT_HEIGHT;
      const dx = LOOP.length * Math.sin(angle) + LOOP.width * Math.cos(angle);
      const dy = -LOOP.length * Math.sin(angle) + LOOP.width * Math.cos(angle);
      const heading = Math.atan2(dx, -dy);
      const difference = MathUtils.euclideanModulo(heading - FACING_CAMERA + Math.PI, Math.PI * 2) - Math.PI;
      turn = FACING_CAMERA + difference * lift;
      spread = 1;
      flap = Math.sin(this.flight * 9) * 0.55;
      if (part >= 1) this.flight = null;
    } else if (this.hop !== null) {
      this.hop += delta;
      const part = this.hop / 1.3;
      height = Math.abs(Math.sin(part * Math.PI * 2)) * 0.22;
      flap = Math.sin(this.hop * 15) * 0.4;
      spread = 1;
      if (part >= 1) this.hop = null;
    } else if (!this.still && !manner.eyesClosed) {
      const part = (this.time % STRETCH.every) / STRETCH.seconds;
      const open = part < 1 ? Math.sin(part * Math.PI) : 0;
      spread = MathUtils.lerp(spread, 1, open);
      flap += Math.sin(part * Math.PI * 6) * open * 0.4;
    }

    const fold = (1 - spread) * 0.85;
    this.parts.wing_l.rotation.set(0, -fold * 0.9, fold * 0.55 - flap);
    this.parts.wing_r.rotation.set(0, fold * 0.9, -fold * 0.55 + flap);
    this.group.position.set(x, this.home.z + height, -y);
    this.group.rotation.y = turn;
  }
}
