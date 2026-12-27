import { Group, Mesh } from 'three';

import type { GroundPoint } from './camera';
import type { WorldMaterials } from './materials';
import type { MeshPart } from './models';
import { MODEL_SCALE } from './read-model';
import { BOAT_HEIGHT } from './roads';
import { Walk } from './walk';

const SIZE = 1.15;

/** Adalar arasındaki kürekli kayık. */
export class Boat {
  readonly group = new Group();
  private readonly cargo: Mesh;
  private voyage: { walk: Walk; onArrive: () => void } | null = null;
  private time = 0;

  constructor(parts: readonly MeshPart[], materials: WorldMaterials) {
    const mesh = (name: string) => {
      const { geometry } = parts.find((part) => part.name === name) as MeshPart;
      const result = new Mesh(geometry, materials.membrane);
      result.scale.setScalar(MODEL_SCALE);
      this.group.add(result);
      return result;
    };
    mesh('skiff');
    this.cargo = mesh('cargo');
    this.load(false);
    this.group.scale.setScalar(SIZE);
  }

  load(loaded: boolean): void {
    this.cargo.visible = loaded;
  }

  /** İskelenin ucunda bekler. */
  moor({ x, y }: GroundPoint): void {
    this.group.position.set(x, BOAT_HEIGHT, -y);
  }

  /** İçindeki karakterle birlikte gider. */
  carry(at: GroundPoint, heading: number): void {
    this.moor(at);
    this.group.rotation.y = heading;
  }

  sail(way: GroundPoint[], speed: number, onArrive: () => void): void {
    const walk = new Walk(way, speed);
    this.voyage = { walk, onArrive };
    this.carry(walk.position, walk.heading ?? 0);
  }

  update(delta: number): void {
    this.time += delta;
    this.group.rotation.z = Math.sin(this.time * 1.6) * 0.03;
    if (!this.voyage) return;
    const { walk, onArrive } = this.voyage;
    walk.advance(delta);
    this.carry(walk.position, walk.heading ?? this.group.rotation.y);
    if (!walk.done) return;
    this.voyage = null;
    onArrive();
  }
}
