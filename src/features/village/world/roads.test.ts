import layout from './layout.json';
import { buildingPlace, buildingPlaces } from './places';
import { doorOf, findRoute, nearestRoadPoint } from './roads';

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

test('bütün binalar birbirine yolla bağlı', () => {
  for (const from of buildingPlaces) {
    for (const to of buildingPlaces) {
      if (from === to) continue;
      const start = doorOf(from);
      const end = doorOf(to);
      const route = findRoute(start, end);
      expect(route[0]).toEqual(start);
      expect(route.at(-1)).toEqual(end);
      // Kapıdan sonraki her nokta yolun üstünde kalır.
      for (const point of route.slice(1, -1)) {
        expect(distance(nearestRoadPoint(point), point)).toBeLessThan(1e-6);
      }
    }
  }
});

test('hedeflerin inşaat alanlarına da yol gider', () => {
  for (const [x, y] of Object.values(layout.goalSites).flat()) {
    const route = findRoute(doorOf(buildingPlace('treasury')), doorOf({ x, y, half: 1.05 }));
    expect(route.length).toBeGreaterThan(1);
  }
});

test('en kısa yolu seçer', () => {
  const square = [
    [0, 0, 4, 0],
    [4, 0, 4, 4],
    [0, 0, 0, 1],
    [0, 1, 1, 1],
    [1, 1, 1, 4],
    [1, 4, 4, 4],
  ];
  const route = findRoute({ x: 0, y: 0 }, { x: 1, y: 2 }, square);

  expect(route).toEqual([
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 1, y: 2 },
  ]);
});
