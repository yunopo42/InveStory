import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import type { OrthographicCamera } from 'three';

import type { IslandId } from '@/shared/types';

import type { GroundPoint, View } from './camera';
import type { CameraRig } from './camera-rig';
import { CAMERA_OFFSET, CAMERA_RANGE, type VillageWorld } from './village-world';

interface WorldCanvasProps {
  world: VillageWorld;
  rig: CameraRig;
  /** İsim etiketleri kamerayı buradan izler. */
  view: SharedValue<View>;
  /** Karakterin önünde durduğu bina; etiketi ona yer açar. */
  occupied: SharedValue<string | null>;
  /** Karakterin başının üstü; konuşma balonu onu izler. */
  resident: SharedValue<Required<GroundPoint> | null>;
  /** Kameranın baktığı ada değişince. */
  onIsland: (island: IslandId) => void;
  /** Köy ekranda değilken çizim durur, pil harcanmaz. */
  active: boolean;
}

export function WorldCanvas({ world, rig, view, occupied, resident, onIsland, active }: WorldCanvasProps) {
  return (
    <Canvas
      orthographic
      // Işık ve renkler modellere işlendi; three'nin renk dönüşümleri onları bozar.
      legacy
      linear
      flat
      dpr={[1, 2]}
      frameloop={active ? 'always' : 'never'}
      camera={CAMERA_RANGE}>
      <Scene world={world} rig={rig} view={view} occupied={occupied} resident={resident} onIsland={onIsland} />
    </Canvas>
  );
}

function Scene({ world, rig, view, occupied, resident, onIsland }: Omit<WorldCanvasProps, 'active'>) {
  const lastOccupied = useRef<string | null>(null);
  const lastIsland = useRef<IslandId>('home');
  const lastTop = useRef<Required<GroundPoint> | null>(null);
  useFrame(({ camera, scene }, delta) => {
    world.update(delta);
    rig.follow(world.traveller, Math.min(delta, 0.1));
    rig.update(Math.min(delta, 0.1));
    const { x, y, zoom } = rig.view;
    scene.background = world.materials.background;
    camera.position.set(x + CAMERA_OFFSET.x, CAMERA_OFFSET.y, -y + CAMERA_OFFSET.z);
    camera.lookAt(x, 0, -y);
    Object.assign(camera as OrthographicCamera, CAMERA_RANGE, { zoom });
    camera.updateProjectionMatrix();
    view.set({ x, y, zoom });
    if (world.occupied !== lastOccupied.current) {
      lastOccupied.current = world.occupied;
      occupied.set(world.occupied);
    }
    const top = world.residentTop;
    const last = lastTop.current;
    if (top?.x !== last?.x || top?.y !== last?.y || top?.z !== last?.z) {
      lastTop.current = top;
      resident.set(top);
    }
    if (rig.island !== lastIsland.current) {
      lastIsland.current = rig.island;
      onIsland(rig.island);
    }
  });

  return <primitive object={world.root} dispose={null} />;
}

