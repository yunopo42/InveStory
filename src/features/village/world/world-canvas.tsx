import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import type { OrthographicCamera } from 'three';

import type { View } from './camera';
import type { CameraRig } from './camera-rig';
import { CAMERA_OFFSET, CAMERA_RANGE, type VillageWorld } from './village-world';

interface WorldCanvasProps {
  world: VillageWorld;
  rig: CameraRig;
  /** İsim etiketleri kamerayı buradan izler. */
  view: SharedValue<View>;
  /** Karakterin önünde durduğu bina; etiketi ona yer açar. */
  occupied: SharedValue<string | null>;
  /** Köy ekranda değilken çizim durur, pil harcanmaz. */
  active: boolean;
}

export function WorldCanvas({ world, rig, view, occupied, active }: WorldCanvasProps) {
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
      <Scene world={world} rig={rig} view={view} occupied={occupied} />
    </Canvas>
  );
}

function Scene({ world, rig, view, occupied }: Omit<WorldCanvasProps, 'active'>) {
  const lastOccupied = useRef<string | null>(null);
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
  });

  return <primitive object={world.root} dispose={null} />;
}

