import { Group, type Material } from 'three';

import type { GroundPoint } from './camera';
import type { WorldMaterials } from './materials';
import { createModel, type MeshPart } from './models';
import { doorOf, findRoute } from './roads';

/** Köylünün başının üstünde taşıdığı yük; adlar modeldeki parçalarla aynıdır. */
export type Load = 'gold' | 'goods' | 'wood' | null;

type Walkable = GroundPoint & { half: number };

export interface Errand {
  from: Walkable;
  to: Walkable;
  load: Load;
  /** Yola çıkmadan önce beklenecek saniye. */
  delay?: number;
  onArrive?: () => void;
}

const LOADS = ['gold', 'goods', 'wood'];
const NOT_WORN = [...LOADS, 'coin', 'spark'];
const LOAD_HEIGHT = 0.39;
/** Telefonda da seçilsinler diye binalara göre biraz iridirler. */
const SIZE = 1.25;
const STROLL_SPEED = 0.5;
const ERRAND_SPEED = 1.15;
/** Uzak binaya giden de en geç bu kadar saniyede varır. */
const ERRAND_SECONDS = 6;
const BRIDGE = { x: 2.15, y: -5.35, reach: 0.62, rise: 0.17 };

/** Köprünün kavisi; başka yerde yol düzdür. */
export function roadHeight({ x, y }: GroundPoint): number {
  const along = (y - BRIDGE.y) / BRIDGE.reach;
  if (Math.abs(x - BRIDGE.x) > 0.4 || Math.abs(along) >= 1) return 0;
  return BRIDGE.rise * (1 - along * along);
}

class Villager {
  readonly body: Group;
  private route: GroundPoint[] = [];
  private leg = 0;
  private walked = 0;
  private wait = 0;
  private speed = STROLL_SPEED;
  private stride: number;
  private onArrive: (() => void) | undefined;

  constructor(parts: readonly MeshPart[], materials: WorldMaterials, index: number) {
    const tunic = materials.tunics[index % materials.tunics.length];
    this.body = createModel(parts, materials);
    this.body.scale.setScalar(SIZE);
    this.stride = index * 1.7;
    for (const part of this.body.children) {
      if (part.name === 'body') (part as unknown as { material: Material }).material = tunic;
      if (NOT_WORN.includes(part.name)) part.visible = false;
      if (LOADS.includes(part.name)) part.position.y = LOAD_HEIGHT;
      // Herkes şapka takmaz.
      if (part.name === 'hat') part.visible = index % 3 !== 1;
    }
  }

  get idle(): boolean {
    return this.leg >= this.route.length - 1 && this.wait <= 0;
  }

  walk(route: GroundPoint[], options: { speed: number; wait: number; load: Load; onArrive?: () => void }) {
    this.route = route;
    this.leg = 0;
    this.walked = 0;
    this.speed = options.speed;
    this.wait = options.wait;
    this.onArrive = options.onArrive;
    for (const part of this.body.children) {
      if (LOADS.includes(part.name)) part.visible = part.name === options.load;
    }
    this.place(0);
  }

  update(delta: number): void {
    if (this.wait > 0) {
      this.wait -= delta;
      this.pose(0);
      return;
    }
    if (this.leg >= this.route.length - 1) return;
    this.walked += this.speed * delta;
    let length = this.legLength();
    while (this.walked >= length) {
      this.walked -= length;
      this.leg += 1;
      if (this.leg >= this.route.length - 1) {
        this.walked = 0;
        this.place(0);
        this.pose(0);
        const arrived = this.onArrive;
        this.onArrive = undefined;
        arrived?.();
        return;
      }
      length = this.legLength();
    }
    this.place(this.walked / length);
    this.stride += delta * 9 * (this.speed / STROLL_SPEED) ** 0.6;
    this.pose(Math.sin(this.stride) * 0.6);
  }

  private legLength(): number {
    const from = this.route[this.leg];
    const to = this.route[this.leg + 1];
    return Math.hypot(to.x - from.x, to.y - from.y);
  }

  private place(part: number): void {
    const from = this.route[this.leg];
    const to = this.route[this.leg + 1] ?? from;
    const x = from.x + (to.x - from.x) * part;
    const y = from.y + (to.y - from.y) * part;
    this.body.position.set(x, roadHeight({ x, y }) + 0.01, -y);
    // Model -y yönüne bakar.
    if (to !== from) this.body.rotation.y = Math.atan2(to.x - from.x, from.y - to.y);
  }

  private pose(swing: number): void {
    for (const part of this.body.children) {
      if (part.name === 'leg_l') part.rotation.x = swing;
      if (part.name === 'leg_r') part.rotation.x = -swing;
    }
    this.body.position.y += Math.abs(swing) * 0.02;
  }
}

/** Köyde gezinen ve para hareketlerini taşıyan köylüler. */
export class Villagers {
  readonly group = new Group();
  private readonly strollers: { villager: Villager; at: Walkable }[] = [];
  private readonly carriers = new Set<Villager>();
  private count = 0;

  constructor(
    private readonly parts: readonly MeshPart[],
    private readonly materials: WorldMaterials,
    private readonly stops: readonly Walkable[],
    strollers: number,
    private readonly random: () => number = Math.random
  ) {
    for (let i = 0; i < strollers; i += 1) {
      const at = this.anyStop();
      const villager = this.create();
      villager.walk([doorOf(at), doorOf(at)], { speed: STROLL_SPEED, wait: i * 0.8, load: null });
      this.strollers.push({ villager, at });
    }
  }

  send({ from, to, load, delay = 0, onArrive }: Errand): void {
    const villager = this.create();
    const route = findRoute(doorOf(from), doorOf(to));
    this.carriers.add(villager);
    villager.walk(route, {
      speed: Math.max(ERRAND_SPEED, routeLength(route) / ERRAND_SECONDS),
      wait: delay,
      load,
      onArrive: () => {
        this.carriers.delete(villager);
        this.group.remove(villager.body);
        onArrive?.();
      },
    });
  }

  update(delta: number): void {
    for (const stroller of this.strollers) {
      if (stroller.villager.idle) {
        const next = this.anyStop();
        stroller.villager.walk(findRoute(doorOf(stroller.at), doorOf(next)), {
          speed: STROLL_SPEED * (0.85 + this.random() * 0.3),
          wait: 1.5 + this.random() * 4,
          load: null,
        });
        stroller.at = next;
      }
      stroller.villager.update(delta);
    }
    for (const carrier of [...this.carriers]) carrier.update(delta);
  }

  private create(): Villager {
    const villager = new Villager(this.parts, this.materials, this.count);
    this.count += 1;
    this.group.add(villager.body);
    return villager;
  }

  private anyStop(): Walkable {
    return this.stops[Math.floor(this.random() * this.stops.length)];
  }
}

function routeLength(route: readonly GroundPoint[]): number {
  return route.reduce(
    (sum, point, i) => (i === 0 ? 0 : sum + Math.hypot(point.x - route[i - 1].x, point.y - route[i - 1].y)),
    0
  );
}
