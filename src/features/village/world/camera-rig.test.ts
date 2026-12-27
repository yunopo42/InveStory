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

test('yana hızlı kaydırmak sıradaki adaya geçirir, yavaş sürüklemek haritayı gezdirir', () => {
  const rig = rigOnPhone();
  rig.setOpen(['home', 'dragon', 'car']);
  expect(rig.island).toBe('home');

  rig.drag(-60, 0);
  rig.release(-300, 0);
  expect(rig.island).toBe('home');

  rig.goTo('home');
  rig.drag(-60, 0);
  rig.release(-1600, 100);
  expect(rig.island).toBe('dragon');
  run(rig, null, 5);
  expect(rig.island).toBe('dragon');

  rig.drag(-80, 0);
  rig.release(-1600, 0);
  expect(rig.island).toBe('car');
  run(rig, null, 5);
  rig.drag(80, 0);
  rig.release(1600, 0);
  expect(rig.island).toBe('dragon');
});

test('ilk ve son adada hızlı kaydırınca başa sarmaz', () => {
  const rig = rigOnPhone();
  rig.setOpen(['home', 'dragon']);
  rig.drag(60, 0);
  rig.release(1600, 0);
  expect(rig.island).toBe('home');
});

test('başka adadaki olayı gösterip geri döner, dokunulursa orada kalır', () => {
  const rig = rigOnPhone();
  rig.setOpen(['home', 'dragon']);
  const before = rig.view;
  rig.show('dragon', 3);
  run(rig, null, 2);
  expect(rig.island).toBe('dragon');
  run(rig, null, 5);
  expect(rig.view.x).toBeCloseTo(before.x, 1);

  rig.show('dragon', 3);
  run(rig, null, 2);
  rig.drag(4, 0);
  rig.release(0, 0);
  run(rig, null, 5);
  expect(rig.island).toBe('dragon');
});

test('ekranın çok uzağındaki karakterin peşine düşmez', () => {
  const rig = rigOnPhone();
  const before = rig.view;
  run(rig, { x: 18, y: -5 }, 2);
  expect(rig.view).toEqual(before);
});

test('hareket azaltılmışsa kamera karakteri izlemez', () => {
  const rig = rigOnPhone(true);
  const before = rig.view;
  run(rig, far, 1);
  expect(rig.view).toEqual(before);
});
