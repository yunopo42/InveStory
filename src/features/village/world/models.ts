import { BufferAttribute, BufferGeometry, Group, Mesh, Object3D } from 'three';

import type { WorldMaterials } from './materials';
import { readFile } from './read-file';
import { MODEL_SCALE, readModel, type ModelPart } from './read-model';

/** Ekran kartına gönderilmeye hazır parça. */
export interface MeshPart extends Pick<ModelPart, 'name' | 'position'> {
  geometry: BufferGeometry;
}

const loaded = new Map<number, Promise<MeshPart[]>>();

/** Aynı model bir kez okunur. Okunamazsa sonraki istek yeniden dener. */
export function loadModel(moduleId: number): Promise<MeshPart[]> {
  let model = loaded.get(moduleId);
  if (!model) {
    model = readFile(moduleId).then((file) => readModel(file).map(toMeshPart));
    model.catch(() => loaded.delete(moduleId));
    loaded.set(moduleId, model);
  }
  return model;
}

function toMeshPart({ name, position, positions, colors, indices }: ModelPart): MeshPart {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 4));
  geometry.setAttribute('color', new BufferAttribute(colors, 4, true));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return { name, position, geometry };
}

/** Gölgeler yolun ve çimin üstünde kalsın. */
const SHADOW_HEIGHT = 0.02;

/** Modelin sahneye konacak bir kopyası. Geometri paylaşılır. */
export function createModel(parts: readonly MeshPart[], materials: WorldMaterials): Group {
  const group = new Group();
  for (const { name, geometry, position } of parts) {
    if (name === 'smoke') {
      // Çizilmez, yalnızca bacanın ağzını gösterir.
      const point = new Object3D();
      point.name = name;
      point.position.set(...position);
      group.add(point);
      continue;
    }
    const mesh = new Mesh(geometry, materials.forPart(name));
    mesh.name = name;
    mesh.position.set(...position);
    if (name === 'shadow') mesh.position.y = SHADOW_HEIGHT;
    mesh.scale.setScalar(MODEL_SCALE);
    group.add(mesh);
  }
  return group;
}
