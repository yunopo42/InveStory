import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  Vector3,
} from 'three';

import type { WorldMaterials } from './materials';
import type { MeshPart } from './models';
import { buildingPlace, SEA_LEVEL } from './places';
import { MODEL_SCALE } from './read-model';

/** Değirmenin kanatları bu seviyeden sonra vardır (`tools/models/buildings.py`, farm). */
const MILL_LEVEL = 4;
const MILL_AT = { x: 1.1, y: 0.8, z: 0.86 };

const GLINTS = 60;
const PUFFS_PER_CHIMNEY = 5;
const PUFF_LIMIT = 70;
const PUFF_LIFE = 3.4;

/** Yelkenlilerin dolaştığı açık sular, ekran yönlerinde: adalara ve kayık yollarına değmez. */
const SAILING = [
  { right: -12, depth: -3, wide: 2.4, long: 7.5 },
  { right: 13.6, depth: -1.5, wide: 2.4, long: 5.5 },
  { right: -0.6, depth: -20, wide: 2.8, long: 4.2 },
] as const;

/** Ekran yönündeki noktayı (sağ, derinlik) zemin noktasına çevirir. */
const ground = (right: number, depth: number) => ({
  x: (right - depth) * Math.SQRT1_2,
  y: (right + depth) * Math.SQRT1_2,
});

/** Köyün para ile ilgisi olmayan hareketi: martılar, yelkenliler, duman, değirmen, bulut gölgesi, deniz pırıltısı. */
export class Surroundings {
  readonly group = new Group();
  private readonly gulls: { body: Group; left: Mesh; right: Mesh; phase: number; flock: number }[] = [];
  private readonly boats: Group[] = [];
  private readonly shadows: Mesh[] = [];
  private readonly mill = new Group();
  private readonly puffs: InstancedMesh;
  private readonly glints: InstancedMesh;
  private readonly glintSpots: { x: number; y: number; phase: number }[] = [];
  private readonly chimneys = new Map<string, Vector3>();
  private readonly dummy = new Object3D();
  private time = 0;

  constructor(parts: readonly MeshPart[], private readonly materials: WorldMaterials) {
    const mesh = (name: string) => {
      const part = parts.find((item) => item.name === name) as MeshPart;
      const result = new Mesh(part.geometry, materials.forPart(name));
      result.scale.setScalar(MODEL_SCALE);
      return result;
    };

    for (let i = 0; i < 7; i += 1) {
      const body = new Group();
      const left = mesh('gull_wing_l');
      const right = mesh('gull_wing_r');
      body.add(mesh('gull'), left, right);
      body.scale.setScalar(1.15);
      this.gulls.push({ body, left, right, phase: i * 1.7, flock: i < 4 ? 0 : 1 });
      this.group.add(body);
    }
    for (let i = 0; i < SAILING.length; i += 1) {
      const boat = new Group();
      boat.add(mesh('boat'));
      boat.scale.setScalar(1.7);
      this.boats.push(boat);
      this.group.add(boat);
    }
    const wheel = mesh('mill');
    this.mill.add(wheel);
    this.mill.rotation.y = Math.PI / 4;
    this.mill.visible = false;
    const farm = buildingPlace('farm');
    this.mill.position.set(farm.x + MILL_AT.x, MILL_AT.z, -(farm.y + MILL_AT.y));
    this.group.add(this.mill);

    const blob = createSoftDisc();
    for (let i = 0; i < 3; i += 1) {
      const shadow = new Mesh(blob, materials.shadow);
      shadow.scale.set(3.4 + i * 0.5, 1, 2.3);
      this.shadows.push(shadow);
      this.group.add(shadow);
    }

    const { geometry } = parts.find(({ name }) => name === 'puff') as MeshPart;
    this.puffs = new InstancedMesh(geometry, materials.cloud, PUFF_LIMIT);
    this.glints = new InstancedMesh(createGlint(), materials.spark, GLINTS);
    for (const item of [this.puffs, this.glints]) {
      item.instanceMatrix.setUsage(DynamicDrawUsage);
      item.frustumCulled = false;
      item.count = 0;
      this.group.add(item);
    }
    for (let i = 0; i < GLINTS; i += 1) {
      // Altın açı, pırıltıları köyün çevresine eşit dağıtır.
      const angle = i * 2.39996;
      const reach = 1.28 + ((i * 7) % 10) * 0.06;
      this.glintSpots.push({ ...ground(Math.cos(angle) * 8 * reach, Math.sin(angle) * 10.5 * reach - 1), phase: i * 1.93 });
    }
    this.update(0);
  }

  setFarmLevel(level: number): void {
    this.mill.visible = level >= MILL_LEVEL;
  }

  /** Bacası olan binanın dumanı; bina değişince yeri de değişir. */
  setChimney(id: string, model: Object3D): void {
    const top = model.getObjectByName('smoke');
    if (!top) {
      this.clearChimney(id);
      return;
    }
    this.chimneys.set(id, model.position.clone().add(top.position));
  }

  clearChimney(id: string): void {
    this.chimneys.delete(id);
  }

  update(delta: number): void {
    this.time += delta;
    const { time } = this;
    this.mill.children[0].rotation.z = -time * 0.9;

    for (const { body, left, right, phase, flock } of this.gulls) {
      const angle = time * (flock ? 0.16 : -0.13) + phase * 0.12 + flock * 2.6;
      const spread = Math.sin(phase * 3.1) * 0.7;
      const at = ground(Math.cos(angle) * (5.6 + spread), Math.sin(angle) * (9 + spread) - 1);
      const next = ground(Math.cos(angle + 0.02 * (flock ? 1 : -1)) * (5.6 + spread), Math.sin(angle + 0.02 * (flock ? 1 : -1)) * (9 + spread) - 1);
      body.position.set(at.x, 3.5 + Math.sin(time * 0.6 + phase) * 0.35 + flock * 0.7, -at.y);
      body.rotation.y = Math.atan2(next.x - at.x, -(next.y - at.y));
      // Biraz kanat çırpar, biraz süzülür.
      const beat = Math.max(0, Math.sin(time * 0.5 + phase));
      const flap = Math.sin(time * 9 + phase) * 0.55 * beat + 0.12;
      left.rotation.z = -flap;
      right.rotation.z = flap;
    }

    this.boats.forEach((boat, i) => {
      const { right, depth, wide, long } = SAILING[i];
      const onWay = (angle: number) => ground(right + Math.cos(angle) * wide, depth + Math.sin(angle) * long);
      const angle = time * 0.06 + i * 2.2;
      const at = onWay(angle);
      const next = onWay(angle + 0.01);
      boat.position.set(at.x, SEA_LEVEL + 0.04 + Math.sin(time * 1.4 + i) * 0.02, -at.y);
      boat.rotation.set(Math.sin(time * 1.1 + i) * 0.04, Math.atan2(next.x - at.x, -(next.y - at.y)), 0);
    });

    this.shadows.forEach((shadow, i) => {
      const right = (((time * 0.22 + i * 8.5) % 26) + 26) % 26;
      const at = ground(right - 13, [2.5, -4.5, 6.5][i]);
      shadow.position.set(at.x, 0.045 + i * 0.002, -at.y);
      shadow.rotation.y = Math.PI / 4;
    });

    this.glintSpots.forEach(({ x, y, phase }, i) => {
      const shine = Math.max(0, Math.sin(time * 0.9 + phase)) ** 10;
      this.dummy.position.set(x, SEA_LEVEL + 0.03, -y);
      this.dummy.rotation.set(0, Math.PI / 4, 0);
      this.dummy.scale.set(shine, 1, shine);
      this.dummy.updateMatrix();
      this.glints.setMatrixAt(i, this.dummy.matrix);
    });
    this.glints.count = GLINTS;
    this.glints.instanceMatrix.needsUpdate = true;

    let count = 0;
    this.dummy.rotation.set(0, 0, 0);
    let order = 0;
    for (const top of this.chimneys.values()) {
      order += 1;
      for (let i = 0; i < PUFFS_PER_CHIMNEY && count < PUFF_LIMIT; i += 1) {
        const age = (time / PUFF_LIFE + i / PUFFS_PER_CHIMNEY + order * 0.37) % 1;
        this.dummy.position.set(top.x + age * 0.22, top.y + age * 0.95, top.z - age * age * 0.25);
        this.dummy.scale.setScalar(MODEL_SCALE * (0.35 + age * 1.1) * Math.min(1, age * 6, (1 - age) * 2.5));
        this.dummy.updateMatrix();
        this.puffs.setMatrixAt(count, this.dummy.matrix);
        count += 1;
      }
    }
    this.puffs.count = count;
    this.puffs.instanceMatrix.needsUpdate = true;
  }
}

/** Kenarına doğru kaybolan koyu daire. */
function createSoftDisc(): BufferGeometry {
  const sides = 28;
  const rings = [[0, 0.17], [0.55, 0.13], [1, 0]];
  const points: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  rings.forEach(([reach, alpha], ring) => {
    for (let i = 0; i < sides; i += 1) {
      const angle = (i / sides) * Math.PI * 2;
      points.push(Math.cos(angle) * reach, 0, Math.sin(angle) * reach);
      colors.push(0.05, 0.12, 0.25, alpha);
      if (ring === 0) continue;
      const a = (ring - 1) * sides + i;
      const b = (ring - 1) * sides + ((i + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  });
  return flat(points, colors, index);
}

/** Denizdeki ince ışık çizgisi. */
function createGlint(): BufferGeometry {
  return flat(
    [-0.22, 0, 0, 0, 0, 0.018, 0.22, 0, 0, 0, 0, -0.018],
    Array.from({ length: 16 }, () => 1),
    [0, 1, 2, 0, 2, 3]
  );
}

function flat(points: number[], colors: number[], index: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
  geometry.setIndex(index);
  return geometry;
}
