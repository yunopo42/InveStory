import { isles, type Segment } from './isles';
import layout from './layout.json';
import { buildingPlace, buildingPlaces } from './places';
import { afloat, doorOf, findRoute, legsOf, nearestRoadPoint, roadHeight, routeOn } from './roads';

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

const paths = isles.flatMap(({ roads, piers }) => [...roads, ...piers]);

test('bütün binalar birbirine yolla ya da kayıkla bağlı', () => {
  for (const from of buildingPlaces) {
    for (const to of buildingPlaces) {
      if (from === to) continue;
      const start = doorOf(from);
      const end = doorOf(to);
      const route = findRoute(start, end);
      expect(route[0]).toEqual(start);
      expect(route.at(-1)).toEqual(end);
      // Kapıdan sonraki her nokta yolun, iskelenin ya da kayık yolunun üstünde kalır.
      const walked = route.slice(1, -1);
      const middles = walked.slice(1).map(({ x, y }, i) => ({ x: (x + walked[i].x) / 2, y: (y + walked[i].y) / 2 }));
      for (const point of [...walked, ...middles]) {
        const onLand = distance(nearestRoadPoint(point, paths), point) < 1e-6;
        expect(onLand || afloat(point) > 0).toBe(true);
      }
      const crossings = legsOf(route).filter(({ sea }) => sea).length;
      if (from.island === to.island) expect(crossings).toBe(0);
      else expect(crossings).toBeGreaterThan(0);
    }
  }
});

test('kayık yolu bütün adalardan uzak geçer', () => {
  for (const { crossing } of isles) {
    if (!crossing) continue;
    const { way } = crossing;
    way.slice(1).forEach((to, i) => {
      const from = way[i];
      for (let part = 0; part <= 1; part += 0.1) {
        const at = { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
        expect(afloat(at)).toBe(1);
        for (const place of buildingPlaces) {
          const gap = Math.max(Math.abs(at.x - place.x), Math.abs(at.y - place.y));
          expect(gap).toBeGreaterThan(place.half + 1);
        }
      }
    });
  }
});

test('iskeleden kayığa inerken yükseklik azar azar düşer', () => {
  const { crossing } = isles.find(({ id }) => id === 'dragon')!;
  const { dock, way } = crossing!;
  const between = { x: (dock.x + way[0].x) / 2, y: (dock.y + way[0].y) / 2 };

  expect(afloat(dock)).toBe(0);
  expect(afloat(between)).toBeCloseTo(0.5);
  expect(roadHeight(dock)).toBeCloseTo(0);
  expect(roadHeight(way[0])).toBeLessThan(roadHeight(between));
});

test('hedeflerin inşaat alanlarına da yol gider', () => {
  for (const [x, y] of Object.values(layout.goalSites).flat()) {
    const route = findRoute(doorOf(buildingPlace('treasury')), doorOf({ x, y, half: 1.05 }));
    expect(route.length).toBeGreaterThan(1);
  }
});

test('en kısa yolu seçer', () => {
  const square: Segment[] = [
    [0, 0, 4, 0],
    [4, 0, 4, 4],
    [0, 0, 0, 1],
    [0, 1, 1, 1],
    [1, 1, 1, 4],
    [1, 4, 4, 4],
  ];
  const route = routeOn(square, { x: 0, y: 0 }, { x: 1, y: 2 });

  expect(route).toEqual([
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 1, y: 2 },
  ]);
});
