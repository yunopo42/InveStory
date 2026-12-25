import { Canvas, useFrame } from '@react-three/fiber';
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
  /** Köy ekranda değilken çizim durur, pil harcanmaz. */
  active: boolean;
}

export function WorldCanvas({ world, rig, view, active }: WorldCanvasProps) {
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
      <Scene world={world} rig={rig} view={view} />
    </Canvas>
  );
}

function Scene({ world, rig, view }: Omit<WorldCanvasProps, 'active'>) {
  useFrame(({ camera, scene }, delta) => {
    rig.update(Math.min(delta, 0.1));
    world.update(delta);
    const { x, y, zoom } = rig.view;
    scene.background = world.materials.background;
    camera.position.set(x + CAMERA_OFFSET.x, CAMERA_OFFSET.y, -y + CAMERA_OFFSET.z);
    camera.lookAt(x, 0, -y);
    Object.assign(camera as OrthographicCamera, CAMERA_RANGE, { zoom });
    camera.updateProjectionMatrix();
    view.set({ x, y, zoom });
  });

  return <primitive object={world.root} dispose={null} />;
}

