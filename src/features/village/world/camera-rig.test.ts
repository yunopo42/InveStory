import { project } from './camera';
import { CameraRig } from './camera-rig';

const phone = { width: 390, height: 844 };
const far = { x: 7.2, y: -1.4 };

function rigOnPhone(still = false): CameraRig {
  const rig = new CameraRig(still);
  rig.resize(phone);
  return rig;
}

function run(rig: CameraRig, point: { x: number; y: number } | null, seconds: number) {
  for (let i = 0; i < seconds * 60; i += 1) {
    rig.follow(point, 1 / 60);
    rig.update(1 / 60);
  }
}

test('ekrandaki karakter için kamera kıpırdamaz', () => {
  const rig = rigOnPhone();
  const before = rig.view;
  run(rig, { x: 0, y: -1 }, 1);
  expect(rig.view).toEqual(before);
});

test('karakter ekrandan çıkınca harita onunla kayar, dönünce eski yerine gelir', () => {
  const rig = rigOnPhone();
  const before = rig.view;
  expect(project(far, before, phone).left).toBeGreaterThan(phone.width * 0.95);
  run(rig, far, 4);
  expect(project(far, rig.view, phone).left).toBeLessThan(phone.width * 0.85);
  run(rig, null, 4);
  expect(rig.view.x).toBeCloseTo(before.x, 1);
  expect(rig.view.y).toBeCloseTo(before.y, 1);
});

test('kullanıcı haritayı sürükleyince izleme bırakılır ve geri dönülmez', () => {
  const rig = rigOnPhone();
  run(rig, far, 1);
  rig.drag(120, 0);
  const moved = rig.view;
  run(rig, far, 1);
  run(rig, null, 1);
  expect(rig.view).toEqual(moved);
  // Sonraki yolculukta yeniden izler.
  run(rig, far, 3);
  expect(rig.view).not.toEqual(moved);
});

test('hareket azaltılmışsa kamera karakteri izlemez', () => {
  const rig = rigOnPhone(true);
  const before = rig.view;
  run(rig, far, 1);
  expect(rig.view).toEqual(before);
});
