import { clampView, focusOn, pan, project, startView, unproject, zoomAt, zoomLimits } from './camera';

const phone = { width: 390, height: 700 };
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

test('ekrana çevrilen nokta geri çevrilince aynı kalır', () => {
  const view = startView(phone);
  const back = unproject(project({ x: 2.5, y: -3.1 }, view, phone), view, phone);

  near(back.x, 2.5);
  near(back.y, -3.1);
});

test('+x sağ öne, +y sağ arkaya, yükseklik yukarı gider', () => {
  const view = { x: 0, y: 0, zoom: 40 };
  const center = project({ x: 0, y: 0 }, view, phone);
  const front = project({ x: 1, y: 0 }, view, phone);
  const back = project({ x: 0, y: 1 }, view, phone);
  const high = project({ x: 0, y: 0, z: 1 }, view, phone);

  expect(front.left).toBeGreaterThan(center.left);
  expect(front.top).toBeGreaterThan(center.top);
  expect(back.left).toBeGreaterThan(center.left);
  expect(back.top).toBeLessThan(center.top);
  expect(high.top).toBeLessThan(center.top);
});

test('sürüklenen köy parmakla birlikte kayar', () => {
  const view = { x: 0, y: 0, zoom: 60 };
  const before = project({ x: 1, y: 1 }, view, phone);
  const after = project({ x: 1, y: 1 }, pan(view, 30, -20, phone), phone);

  near(after.left - before.left, 30);
  near(after.top - before.top, -20);
});

test('yakınlaşırken parmakların altındaki yer sabit kalır', () => {
  const view = { x: 0, y: 0, zoom: 50 };
  const focus = { left: 120, top: 300 };
  const before = unproject(focus, view, phone);
  const next = zoomAt(view, 1.3, focus, phone);
  const after = unproject(focus, next, phone);

  near(next.zoom, 65);
  near(after.x, before.x);
  near(after.y, before.y);
});

test('kamera haritanın dışına çıkamaz ve sınırdan fazla yakınlaşamaz', () => {
  const far = clampView({ x: 500, y: -500, zoom: 9999 }, phone);

  expect(Math.abs(far.x)).toBeLessThan(25);
  expect(Math.abs(far.y)).toBeLessThan(25);
  expect(far.zoom).toBe(zoomLimits(phone).max);
  expect(clampView({ x: 0, y: 0, zoom: 1 }, phone).zoom).toBe(zoomLimits(phone).min);
});

test('seçilen yer, kart için ortanın üstünde durur', () => {
  const point = { x: 0, y: -3.6 };
  const { left, top } = project(point, focusOn(point, 60, 100, phone), phone);

  near(left, phone.width / 2);
  near(top, phone.height / 2 - 100);
});
