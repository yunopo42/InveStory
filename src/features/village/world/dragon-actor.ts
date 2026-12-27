import { BufferGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, type Object3D } from 'three';

import type { DragonMood } from '@/shared/types';

import { Flight, FROM_DEN, PATROLS, TO_DEN, turnBetween, type Spot } from './flight';
import type { WorldMaterials } from './materials';
import { createModel, type MeshPart } from './models';

const SCALE = 1.5;
/** Otururken kameraya bakar. */
const FACING_CAMERA = Math.PI / 4;
/** Açılışta uçuşun bu kadarını bitirmiş görünür, kaleye konmak üzeredir. */
const COMING_HOME = 0.58;
/** İninde kaldığı saniye. */
const DEN_SECONDS = 4.5;
/** Köy açıldıktan sonra ilk turuna kadar geçen saniye. */
const FIRST_PATROL = 14;
/** Gölge çimin ve yolun üstünde görünsün. */
const SHADOW_HEIGHT = 0.035;
/** Uçarken gövdesi öne uzanır, başı ufka bakar (radyan). */
const LEAN = 0.72;
/** Uçarken iki kanat çırpma arasındaki süzülme (saniye). */
const GLIDE = { every: 3.4, rest: 1.7 };
/** Uyanıkken oturduğu yerde bu kadar saniyede bir kanatlarını açıp çırpar. */
const STRETCH = { every: 5, seconds: 2 };

interface Manner {
  /** Soluk hızı (saniyedeki tur) ve başın eğikliği (artı öne eğer). */
  breath: number;
  headTilt: number;
  /** Kanatların açıklığı: 0 dinlenir, 1 tam açık. */
  wings: number;
  eyesClosed: boolean;
  /** Yerinde iki zıplama arasındaki saniye; `null` ise zıplamaz. */
  hopAfter: number | null;
  /** Köyün üstündeki iki tur arasındaki saniye; `null` ise uçmaz. */
  patrolAfter: number | null;
}

const manners: Record<DragonMood, Manner> = {
  happy: { breath: 0.32, headTilt: -0.04, wings: 0.9, eyesClosed: false, hopAfter: 9, patrolAfter: 38 },
  calm: { breath: 0.2, headTilt: 0.02, wings: 0.55, eyesClosed: false, hopAfter: null, patrolAfter: 50 },
  excited: { breath: 0.55, headTilt: -0.1, wings: 1, eyesClosed: false, hopAfter: 4, patrolAfter: 32 },
  concerned: { breath: 0.26, headTilt: 0.14, wings: 0.35, eyesClosed: false, hopAfter: null, patrolAfter: 70 },
  tired: { breath: 0.14, headTilt: 0.22, wings: 0.2, eyesClosed: true, hopAfter: null, patrolAfter: null },
  celebrating: { breath: 0.55, headTilt: -0.12, wings: 1, eyesClosed: false, hopAfter: null, patrolAfter: 20 },
};

/**
 * Köyün ejderhası: Kale'nin kulesinde nöbet tutar, ruh hâline göre soluk alır, arada köyün üstünde
 * bir tur atar. Yatırım yapılınca Ejderha Adası'ndaki inine uğrar.
 */
export class DragonActor {
  readonly group = new Group();
  /** Uçarken yere düşen gölgesi. Ejderhayla birlikte dönmesin diye ayrı durur. */
  readonly shadow: Mesh;
  private readonly parts: Record<string, Object3D>;
  private mood: DragonMood = 'calm';
  private time = 0;
  private rest = 3;
  /** Süren hareketin başından beri geçen saniye. */
  private hop: number | null = null;
  private flight: { path: Flight; seconds: number; to: Spot } | null = null;
  /** Konduğu yer. */
  private at: Spot;
  /** İninde kalacağı süre; kaledeyse `null`. */
  private denSeconds: number | null = null;
  private wantsDen = false;
  private untilPatrol = FIRST_PATROL;
  private patrols = 0;
  private wings = 0.5;
  private tilt = 0;
  /** Kanat çırpmanın gücü: 1 çırpar, 0 süzülür. */
  private effort = 1;

  constructor(
    parts: readonly MeshPart[],
    materials: WorldMaterials,
    private home: Spot,
    private readonly den: Spot,
    private readonly still: boolean
  ) {
    this.at = home;
    const model = createModel(parts, materials);
    this.parts = Object.fromEntries(model.children.map((part) => [part.name, part]));
    this.group.add(model);
    this.group.scale.setScalar(SCALE);
    // Önce yön, sonra burnun eğimi, en son yana yatma
    this.group.rotation.order = 'YXZ';
    this.shadow = new Mesh(shadowDisc(), materials.shadow);
    this.shadow.visible = false;
    this.update(0);
  }

  setMood(mood: DragonMood): void {
    // Her kayıtta köy yeniden hesaplanır; aynı ruh hâli hareketi baştan başlatmaz.
    if (mood !== this.mood) this.rest = 6;
    this.mood = mood;
    if (this.still) this.update(0);
  }

  /** Kale büyüyünce kulesi de yükselir. */
  setHome(home: Spot): void {
    if (this.at === this.home && this.flight === null) this.at = home;
    this.home = home;
    if (this.still) this.update(0);
  }

  /** İnine uçar, yatırımın konduğunu görür ve kaleye döner. */
  visitDen(): void {
    if (!this.still) this.wantsDen = true;
  }

  /** Olumlu bir hareket olunca yerinde sevinir. */
  cheer(): void {
    if (!this.still && this.flight === null) this.hop = 0;
  }

  celebrate(): void {
    if (!this.still && this.flight === null && this.at === this.home) this.takeOff();
  }

  /** Köyün üstünden süzülüp kaleye konar. */
  comeHome(): void {
    if (this.still) return;
    this.takeOff();
    if (this.flight) this.flight.seconds = this.flight.path.seconds * COMING_HOME;
  }

  /** Köyün üstünde bir tur. */
  private takeOff(): void {
    this.fly(PATROLS[this.patrols % PATROLS.length], this.home);
    this.patrols += 1;
  }

  private fly(stops: (typeof PATROLS)[number], to: Spot): void {
    this.hop = null;
    this.flight = { path: new Flight(this.at, stops, to), seconds: 0, to };
  }

  /** Yerdeyken sıradaki uçuşa karar verir. */
  private decide(delta: number, manner: Manner): void {
    if (this.denSeconds !== null) {
      this.denSeconds -= delta;
      if (this.wantsDen) this.denSeconds = DEN_SECONDS;
      this.wantsDen = false;
      if (this.denSeconds <= 0) {
        this.denSeconds = null;
        this.fly(FROM_DEN, this.home);
      }
      return;
    }
    this.rest -= delta;
    this.untilPatrol -= delta;
    if (this.wantsDen) {
      this.wantsDen = false;
      this.fly(TO_DEN, this.den);
    } else if (manner.patrolAfter !== null && this.untilPatrol <= 0) {
      this.untilPatrol = manner.patrolAfter;
      this.takeOff();
    } else if (manner.hopAfter !== null && this.rest <= 0) {
      this.rest = manner.hopAfter;
      this.hop = 0;
    }
  }

  update(delta: number): void {
    this.time += delta;
    const manner = manners[this.mood];
    // Hareketsiz görünümde ruh hâli hemen yansır.
    const ease = this.still ? 1 : 1 - Math.exp(-delta * 3);
    this.wings += (manner.wings - this.wings) * ease;
    this.tilt += (manner.headTilt - this.tilt) * ease;

    if (this.hop === null && this.flight === null && !this.still) this.decide(delta, manner);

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
    let { x, y, z } = this.at;
    let turn = FACING_CAMERA;
    let bank = 0;
    let pitch = 0;
    let airborne = 0;

    if (this.flight !== null) {
      this.flight.seconds += delta;
      const { path, seconds } = this.flight;
      const part = Math.min(1, seconds / path.seconds);
      const pose = path.at(part);
      ({ x, y, z, bank, pitch, airborne } = pose);
      // Konduğu yerde kameraya bakar; kalkarken gideceği yöne, konarken yine kameraya döner.
      turn = FACING_CAMERA + turnBetween(FACING_CAMERA, pose.heading) * airborne;
      spread = 1;
      // Kalkışta, inişte ve yükselirken kanat çırpar; arada süzülür.
      const gliding = airborne === 1 && pitch > -0.12 && seconds % GLIDE.every > GLIDE.every - GLIDE.rest;
      this.effort += ((gliding ? 0.12 : 1) - this.effort) * (1 - Math.exp(-delta * 5));
      flap = Math.sin(seconds * 8.5) * 0.6 * this.effort - (1 - this.effort) * 0.12;
      if (part >= 1) {
        // Uçarken kale büyüdüyse yeni kulesine konar.
        this.at = this.flight.to === this.den ? this.den : this.home;
        this.denSeconds = this.at === this.den ? DEN_SECONDS : null;
        this.flight = null;
        if (this.at === this.den) this.hop = 0;
      }
    } else if (this.hop !== null) {
      this.hop += delta;
      const part = this.hop / 1.3;
      z += Math.abs(Math.sin(part * Math.PI * 2)) * 0.22;
      flap = Math.sin(this.hop * 15) * 0.4;
      spread = 1;
      if (part >= 1) this.hop = null;
    } else if (!this.still && !manner.eyesClosed) {
      const part = (this.time % STRETCH.every) / STRETCH.seconds;
      const open = part < 1 ? Math.sin(part * Math.PI) : 0;
      spread = MathUtils.lerp(spread, 1, open);
      flap += Math.sin(part * Math.PI * 6) * open * 0.4;
    }

    for (const part of [head, open, closed]) part.rotation.x -= airborne * LEAN * 0.75;
    tail.rotation.x = airborne * 0.35;
    const fold = (1 - spread) * 0.85;
    this.parts.wing_l.rotation.set(0, -fold * 0.9, fold * 0.55 - flap);
    this.parts.wing_r.rotation.set(0, fold * 0.9, -fold * 0.55 + flap);
    this.group.position.set(x, z, -y);
    this.group.rotation.set(pitch + airborne * LEAN, turn, bank);
    this.shadow.visible = airborne > 0;
    this.shadow.position.set(x, SHADOW_HEIGHT, -y);
    // Kalkarken belirir, yükseldikçe biraz büyür.
    this.shadow.scale.setScalar(airborne * (0.9 + z * 0.08));
  }
}

/** Ortası koyu, kenarı saydam yuvarlak. */
function shadowDisc(): BufferGeometry {
  const sides = 20;
  const positions = [0, 0, 0];
  const colors = [0, 0, 0, 0.3];
  const index: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2;
    positions.push(Math.cos(angle), 0, Math.sin(angle));
    colors.push(0, 0, 0, 0);
    index.push(0, 1 + ((i + 1) % sides), 1 + i);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}
