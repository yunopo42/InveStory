import { buildingPlace, buildingPlaces } from './places';
import { findVisit, frontOf } from './roads';
import { routeLength, Walk } from './walk';

test('yolu köşelerden geçerek bitirir', () => {
  const walk = new Walk([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 3 }], 1);
  expect(walk.position).toEqual({ x: 0, y: 0 });
  walk.advance(1);
  expect(walk.position).toEqual({ x: 1, y: 0 });
  expect(walk.heading).toBeCloseTo(Math.PI / 2);
  walk.advance(2);
  expect(walk.position.x).toBeCloseTo(2);
  expect(walk.position.y).toBeCloseTo(1);
  expect(Math.abs(walk.heading ?? 0)).toBeCloseTo(Math.PI);
  walk.advance(10);
  expect(walk.done).toBe(true);
  expect(walk.position).toEqual({ x: 2, y: 3 });
});

test('aynı noktaya yürümek hemen biter ve yönü bozmaz', () => {
  const walk = new Walk([{ x: 1, y: 1 }, { x: 1, y: 1 }], 1);
  walk.advance(0);
  expect(walk.done).toBe(true);
  expect(walk.position).toEqual({ x: 1, y: 1 });
  expect(walk.heading).toBeNull();
});

test('yolun uzunluğu parçalarının toplamıdır', () => {
  expect(routeLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 5 }])).toBe(6);
});

const inside = ({ x, y }: { x: number; y: number }, margin: number) =>
  buildingPlaces.find((place) => Math.max(Math.abs(x - place.x), Math.abs(y - place.y)) < place.half - margin);

test.each(buildingPlaces.map((place) => [place.id, place] as const))(
  '%s: karakter binanın kameraya bakan tarafında durur ve oraya hiçbir binadan geçmeden gider',
  (_, place) => {
    const [spot] = frontOf(place);
    // Kamera +x ve -y tarafından bakar.
    expect(spot.x - place.x - (spot.y - place.y)).toBeGreaterThan(place.half);
    expect(inside(spot, 0)).toBeUndefined();

    const route = findVisit(frontOf(buildingPlace('housing')), frontOf(place));
    expect(route[route.length - 1]).toEqual(spot);
    const walk = new Walk(route, 1);
    while (!walk.done) {
      expect(inside(walk.position, 0.02)).toBeUndefined();
      walk.advance(0.1);
    }
  }
);
