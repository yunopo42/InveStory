import { DynamicDrawUsage, Group, InstancedMesh, MathUtils, Object3D } from 'three';

import type { IslandId } from '@/shared/types';

import { HOME, placeClouds, RIM, SHAPES } from './cloud-plan';
import type { WorldMaterials } from './materials';
import type { MeshPart } from './models';
import { MODEL_SCALE } from './read-model';
import { isClosed, regionPlaces } from './regions';

const PART_SECONDS = 2.6;
/** Dağılan bulutun gittiği uzaklık. */
const PART_DISTANCE = 7;

/** Bulutları çizer, hafifçe salındırır ve bir bölgenin üstünden dağıtır. */
export class CloudSea {
  readonly group = new Group();
  private readonly clouds = placeClouds();
  private readonly meshes: InstancedMesh[];
  /** Bölgenin üstündeki örtü: 1 kapalı, 0 açık. */
  private readonly covers = new Map<string, { now: number; target: number }>();
  private readonly dummy = new Object3D();
  private time = 0;

  constructor(
    parts: readonly MeshPart[],
    materials: WorldMaterials,
    open: readonly IslandId[],
    private readonly still: boolean
  ) {
    this.covers.set(RIM, { now: 1, target: 1 });
    this.covers.set(HOME, { now: 0, target: 0 });
    for (const place of regionPlaces) {
      const cover = isClosed(place, open) ? 1 : 0;
      this.covers.set(place.id, { now: cover, target: cover });
    }
    this.meshes = SHAPES.map((name, shape) => {
      const { geometry } = parts.find((part) => part.name === name) as MeshPart;
      const count = this.clouds.filter((cloud) => cloud.shape === shape).length;
      const mesh = new InstancedMesh(geometry, materials.cloud, count);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    this.place();
  }

  /** Bölgeyi bir anda örter; ardından `part` ile bulutlar dağılır. */
  cover(id: string): void {
    if (this.still) return;
    this.covers.set(id, { now: 1, target: 1 });
    this.place();
  }

  part(id: string): void {
    const cover = this.covers.get(id);
    if (cover) cover.target = 0;
  }

  /** Açılan adanın bulutları dağılır, kapananınkiler geri toplanır. */
  setOpen(open: readonly IslandId[]): void {
    for (const place of regionPlaces) {
      const cover = this.covers.get(place.id);
      if (!cover) continue;
      cover.target = isClosed(place, open) ? 1 : 0;
      if (this.still) cover.now = cover.target;
    }
    if (this.still) this.place();
  }

  /** Bölge bütünüyle örtüldü mü? */
  hides(id: string): boolean {
    return this.covers.get(id)?.now === 1;
  }

  update(delta: number): void {
    if (this.still) return;
    this.time += delta;
    const step = delta / PART_SECONDS;
    for (const cover of this.covers.values()) {
      const { now, target } = cover;
      cover.now = now > target ? Math.max(target, now - step) : Math.min(target, now + step);
    }
    this.place();
  }

  private place(): void {
    const next = this.meshes.map(() => 0);
    for (const cloud of this.clouds) {
      const cover = this.covers.get(cloud.cover)?.now ?? 0;
      if (cover <= 0) continue;
      const gone = 1 - MathUtils.smootherstep(cover, 0, 1);
      const sway = Math.sin(this.time * 0.22 + cloud.phase);
      const x = cloud.x + sway * 0.22 + cloud.away.x * gone * PART_DISTANCE;
      const y = cloud.y - sway * 0.22 + cloud.away.y * gone * PART_DISTANCE;
      const breath = 1 + Math.sin(this.time * 0.5 + cloud.phase) * 0.025;
      this.dummy.position.set(x, cloud.height + Math.sin(this.time * 0.35 + cloud.phase) * 0.06, -y);
      this.dummy.scale.setScalar(MODEL_SCALE * cloud.size * breath * (1 - gone * 0.75));
      this.dummy.updateMatrix();
      this.meshes[cloud.shape].setMatrixAt(next[cloud.shape], this.dummy.matrix);
      next[cloud.shape] += 1;
    }
    this.meshes.forEach((mesh, shape) => {
      mesh.count = next[shape];
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}
