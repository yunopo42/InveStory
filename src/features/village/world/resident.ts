import { Group, Mesh, RingGeometry, type Object3D } from 'three';

import type { BuildingType } from '@/shared/types';

import type { GroundPoint } from './camera';
import type { WorldMaterials } from './materials';
import { createModel, type MeshPart } from './models';
import { buildingPlace } from './places';
import { findVisit, frontOf } from './roads';
import { roadHeight } from './villagers';
import { routeLength, Walk } from './walk';

/** Karakterin vardığı yerde yaptığı. */
type Act = 'shop' | 'eat' | 'watch' | 'read' | 'mount' | 'greet' | 'fill' | 'deliver';
type Held = 'basket' | 'book' | 'bowl' | 'sack' | 'ticket' | 'horse';

interface Stop {
  at: BuildingType;
  act: Act;
}

const ACTS: Partial<Record<BuildingType, Act>> = {
  market: 'shop',
  restaurant: 'eat',
  entertainment: 'watch',
  education: 'read',
  transport: 'mount',
};
const ACT_SECONDS: Record<Act, number> = {
  shop: 2.6,
  eat: 5,
  watch: 5,
  read: 5,
  mount: 1.2,
  greet: 2.4,
  fill: 1.6,
  deliver: 1.4,
};
/** Vardığı yerde elinde duran. */
const HOLDS: Partial<Record<Act, Held>> = { eat: 'bowl', read: 'book', watch: 'ticket' };
/** Oradan ayrılırken yanına aldığı. */
const TAKES: Partial<Record<Act, Held>> = { shop: 'basket', mount: 'horse', fill: 'sack' };

/** Kalabalığın içinde seçilsin diye köylülerden biraz iridir. */
const SIZE = 1.5;
const WALK_SPEED = 1.25;
const RIDE_SPEED = 2.6;
/** Uzak binaya da en geç bu kadar saniyede varır. */
const WALK_SECONDS = 6;
/** Kısa sürede çok kayıt girilirse yalnızca son bu kadarı oynanır. */
const MAX_TRIPS = 3;
const FACING_CAMERA = Math.PI / 4;
/** Evin önünde iki el sallama arasındaki ve el sallarken geçen saniye. */
const WAVE = { every: 9, lasts: 1.8 };
/** Ata binince gövdenin yükseldiği yer. */
const SADDLE = 0.165;

/** Elde taşınanların yeri: [yukarı, öne]. */
const HELD_AT: Record<Held, readonly [number, number]> = {
  basket: [0.115, 0.135],
  book: [0.165, 0.14],
  bowl: [0.165, 0.13],
  sack: [0.44, 0],
  ticket: [0.15, 0.13],
  horse: [0, 0],
};

/** Kalenin önünü evin çatısı örter; karakter orada sağdaki yolda durur. */
const SPOTS: Partial<Record<BuildingType, GroundPoint>> = { castle: { x: 2, y: -1 } };

/** Binanın önünde durduğu yer ve oradan yola çıkışı. */
export const stationOf = (type: BuildingType) => frontOf(buildingPlace(type), SPOTS[type]);

const home = stationOf('housing');

/** Kullanıcının seçtiği karakter: evinde yaşar, gider girilince o binaya uğrayıp döner. */
export class Resident {
  readonly group = new Group();
  private readonly person = new Group();
  private parts: Record<string, Object3D> = {};
  private held: Partial<Record<Held, Object3D>> = {};
  private trips: Stop[][] = [];
  private stops: Stop[] = [];
  private walk: Walk | null = null;
  private act: { act: Act; seconds: number } | null = null;
  private carrying: Held | null = null;
  private at: GroundPoint = home[0];
  /** En son durduğu ya da gitmekte olduğu yer. */
  private station: readonly GroundPoint[] = home;
  private building: BuildingType = 'housing';
  private heading = FACING_CAMERA;
  private time = 0;
  private stride = 0;

  constructor(
    materials: WorldMaterials,
    private readonly still: boolean
  ) {
    const ring = new Mesh(new RingGeometry(0.17, 0.205, 28), materials.marker);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.022;
    this.group.scale.setScalar(SIZE);
    this.group.add(ring, this.person);
    this.group.visible = false;
  }

  /** Seçilen karakterin modelini giydirir. */
  wear(person: readonly MeshPart[], held: readonly MeshPart[], materials: WorldMaterials): void {
    this.person.clear();
    const model = createModel(person, materials);
    this.parts = Object.fromEntries(model.children.map((part) => [part.name, part]));
    this.person.add(model);
    for (const item of Object.values(this.held)) this.group.remove(item);
    const items = createModel(held, materials);
    this.held = Object.fromEntries(items.children.map((part) => [part.name, part]));
    this.group.add(...items.children);
    this.group.visible = true;
    this.update(0);
  }

  /** Bir binaya giderken, oradayken ve dönerken bulunduğu yer; evindeyse `null`. */
  get traveller(): GroundPoint | null {
    return this.group.visible && (this.walk || this.act) ? this.at : null;
  }

  /** Önünde durduğu bina; yoldaysa `null`. */
  get standingAt(): BuildingType | null {
    return this.group.visible && !this.walk ? this.building : null;
  }

  leave(): void {
    this.group.visible = false;
    this.trips = [];
    this.stops = [];
    this.walk = null;
    this.act = null;
    this.carrying = null;
    this.at = home[0];
    this.station = home;
    this.building = 'housing';
  }

  /** Gider girilince o binaya uğrar. */
  visit(building: BuildingType): void {
    // Kira ve fatura için bir yere gitmez, evinin önünde el sallar.
    this.go([{ at: building, act: ACTS[building] ?? 'greet' }]);
  }

  /** Gelir gelince çiftlikten keseyi alıp bankaya götürür. */
  collect(): void {
    this.go([
      { at: 'farm', act: 'fill' },
      { at: 'bank', act: 'deliver' },
    ]);
  }

  private go(trip: Stop[]): void {
    this.trips = [...this.trips, trip].slice(-MAX_TRIPS);
  }

  update(delta: number): void {
    this.time += delta;
    if (!this.group.visible) return;
    if (this.act) this.perform(this.act, delta);
    else if (this.walk && !this.walk.done) this.step(this.walk, delta);
    else this.decide();
    this.place();
    this.pose();
  }

  private step(walk: Walk, delta: number): void {
    walk.advance(delta);
    this.at = walk.position;
    this.heading = walk.heading ?? this.heading;
    this.stride += delta * walk.speed * 7.5;
    if (!walk.done) return;
    this.walk = null;
    const stop = this.stops.shift();
    if (stop) this.begin(stop.act);
    else {
      // Evine döndü.
      this.carrying = null;
      this.heading = FACING_CAMERA;
    }
  }

  private begin(act: Act): void {
    this.act = { act, seconds: 0 };
    this.carrying = act === 'deliver' ? this.carrying : null;
    this.heading = FACING_CAMERA;
  }

  private perform(current: { act: Act; seconds: number }, delta: number): void {
    current.seconds += delta;
    if (current.seconds < ACT_SECONDS[current.act]) return;
    this.act = null;
    this.carrying = TAKES[current.act] ?? null;
  }

  /** Sıradaki durağa, yoksa evine yollanır. */
  private decide(): void {
    if (this.stops.length === 0) this.stops = this.trips.shift() ?? [];
    const next = this.stops[0];
    const target = next ? stationOf(next.at) : home;
    const from = this.station;
    this.station = target;
    this.building = next?.at ?? 'housing';
    if (this.still || Math.hypot(target[0].x - from[0].x, target[0].y - from[0].y) < 0.01) {
      // Hareket azaltılmışsa yürümeden orada belirir.
      this.at = target[0];
      if (!next) this.carrying = null;
      else {
        this.stops.shift();
        this.begin(next.act);
      }
      return;
    }
    const route = findVisit(from, target);
    const slowest = this.carrying === 'horse' ? RIDE_SPEED : WALK_SPEED;
    this.walk = new Walk(route, Math.max(slowest, routeLength(route) / WALK_SECONDS));
  }

  private place(): void {
    this.group.position.set(this.at.x, roadHeight(this.at) + 0.01, -this.at.y);
    this.group.rotation.y = this.heading;
  }

  private pose(): void {
    const { head, arm_l: left, arm_r: right, leg_l: leftLeg, leg_r: rightLeg } = this.parts;
    if (!head) return;
    const { act, carrying } = this;
    const walking = this.walk !== null;
    const riding = carrying === 'horse';
    const swing = walking && !riding ? Math.sin(this.stride) * 0.6 : 0;
    const breath = this.still ? 0 : Math.sin(this.time * 1.9);

    leftLeg.rotation.set(riding ? -0.7 : swing, 0, riding ? -0.55 : 0);
    rightLeg.rotation.set(riding ? -0.7 : -swing, 0, riding ? 0.55 : 0);
    left.rotation.set(-swing * 0.8, 0, -0.06 - breath * 0.02);
    right.rotation.set(swing * 0.8, 0, 0.06 + breath * 0.02);
    head.rotation.set(0, 0, 0);
    this.person.position.y = Math.abs(swing) * 0.02 + breath * 0.0015;

    const item = act ? (HOLDS[act.act] ?? (act.act === 'deliver' ? carrying : null)) : carrying;
    for (const [name, part] of Object.entries(this.held)) part.visible = name === item;
    const model = item ? this.held[item] : undefined;
    if (item && model) model.position.set(0, HELD_AT[item][0], HELD_AT[item][1]);

    if (riding) {
      const trot = walking ? Math.abs(Math.sin(this.stride * 0.7)) * 0.03 : 0;
      this.person.position.y = SADDLE + trot;
      if (model) model.position.y = trot * 0.6;
      left.rotation.x = -0.8;
      right.rotation.x = -0.8;
    } else if (item === 'sack') {
      left.rotation.set(-2.85, 0, 0.12);
      right.rotation.set(-2.85, 0, -0.12);
    } else if (item) {
      left.rotation.set(-0.95, 0, 0.12);
      right.rotation.set(-0.95, 0, -0.12);
    }

    if (act) this.actOut(act, breath);
    else if (!walking && !this.still) {
      head.rotation.y = Math.sin(this.time * 0.5) * 0.3;
      if (this.time % WAVE.every < WAVE.lasts) this.waveWith(right);
    }
  }

  /** Vardığı yerdeki hareketi. */
  private actOut({ act, seconds }: { act: Act; seconds: number }, breath: number): void {
    const { head, arm_l: left, arm_r: right } = this.parts;
    if (this.still) return;
    switch (act) {
      case 'eat': {
        // Kaşık bir iner bir çıkar.
        const bite = (1 - Math.cos(seconds * 4.4)) / 2;
        right.rotation.set(-0.95 - bite * 1.25, 0, -0.25 - bite * 0.35);
        head.rotation.x = 0.16 - bite * 0.12;
        break;
      }
      case 'read':
        head.rotation.set(0.24, Math.sin(seconds * 1.6) * 0.16, 0);
        break;
      case 'watch':
        // Biletini gösterir, sonra gösteriye tezahürat yapar.
        if (seconds < 1.1) break;
        if (this.held.ticket) this.held.ticket.visible = false;
        left.rotation.set(-2.6, 0, -0.25 - Math.sin(seconds * 11) * 0.25);
        right.rotation.set(-2.6, 0, 0.25 + Math.sin(seconds * 11) * 0.25);
        this.person.position.y = Math.abs(Math.sin(seconds * 5.5)) * 0.07;
        break;
      case 'shop':
      case 'fill':
        // Tezgâha uzanır.
        left.rotation.x = -1.1 + Math.sin(seconds * 5) * 0.35;
        right.rotation.x = -1.1 - Math.sin(seconds * 5) * 0.35;
        head.rotation.x = 0.12 + breath * 0.03;
        break;
      case 'greet':
        this.waveWith(right);
        break;
      case 'mount':
      case 'deliver':
        break;
    }
  }

  private waveWith(arm: Object3D): void {
    arm.rotation.set(-0.15, 0, 2.5 + Math.sin(this.time * 10) * 0.32);
  }
}
