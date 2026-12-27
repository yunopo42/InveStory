import type { IslandId } from '@/shared/types';

import { isles } from './isles';
import type { WorldMaterials } from './materials';
import { buildingPlaces } from './places';
import { Resident, stationOf } from './resident';
import { afloat, nearestRoadPoint, strollPoint, wayOut } from './roads';

// Burada yalnızca yürüyüş denenir; çizim kitaplığı yerine boş parçalar durur.
jest.mock('three', () => {
  class Part {
    position = { set: () => {}, y: 0 };
    scale = { setScalar: () => {} };
    rotation = { x: 0, y: 0 };
    visible = true;
    add() {}
    remove() {}
    clear() {}
  }
  return { Group: Part, Mesh: Part, RingGeometry: class {} };
});
jest.mock('./models', () => ({ createModel: () => ({ children: [] }) }));

const materials = {} as WorldMaterials;

type Spot = { x: number; y: number };
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const paths = isles.flatMap(({ roads, piers }) => [...roads, ...piers]);
const OPEN: IslandId[] = ['home', 'dragon'];
const home = stationOf('housing')[0];

function settle(still = false) {
  const resident = new Resident(materials, still);
  resident.wear([], [], materials);
  return resident;
}
/** Verilen süre boyunca ilerletir; attığı her adımı denetlemek için yerleri döner. */
function run(resident: Resident, seconds: number, until = () => false): Spot[] {
  const seen: Spot[] = [];
  for (let time = 0; time < seconds && !until(); time += 0.05) {
    resident.update(0.05);
    seen.push(resident.position!);
  }
  return seen;
}
const noJumps = (seen: readonly Spot[]) =>
  seen.slice(1).every((at, index) => gap(at, seen[index]) < 0.6);
const inBuilding = ({ x, y }: Spot) =>
  buildingPlaces.some((place) => Math.max(Math.abs(x - place.x), Math.abs(y - place.y)) < place.half - 0.02);

describe('yola dokununca', () => {
  const [[x0, y0, x1, y1]] = isles[0].roads;
  const target = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };

  test('yolun yanına dokunmak yola çekilir; deniz ve kapalı ada sayılmaz', () => {
    const near = strollPoint({ x: target.x + 0.3, y: target.y + 0.3 }, OPEN)!;
    expect(gap(nearestRoadPoint(near, paths), near)).toBeLessThan(1e-6);
    expect(strollPoint({ x: 40, y: 40 }, OPEN)).toBeNull();
    const car = isles.find(({ id }) => id === 'car')!;
    const [a, b] = car.roads[0];
    expect(strollPoint({ x: a, y: b }, OPEN)).toBeNull();
    expect(strollPoint({ x: a, y: b }, [...OPEN, 'car'])).not.toBeNull();
  });

  test('oraya yürür, orada kalır ve kamerayı peşinden sürüklemez', () => {
    const resident = settle();
    resident.walkTo(target);
    const seen = run(resident, 8);
    expect(gap(resident.position!, target)).toBeLessThan(1e-6);
    expect(noJumps(seen)).toBe(true);
    expect(seen.some(inBuilding)).toBe(false);
    expect(resident.standingAt).toBeNull();
    expect(resident.traveller).toBeNull();
    expect(resident.aim).toBeNull();
    run(resident, 5);
    expect(gap(resident.position!, target)).toBeLessThan(1e-6);
  });

  test('yolun ortasında başka yere gönderilirse ışınlanmadan döner', () => {
    const resident = settle();
    resident.walkTo(target);
    const seen = run(resident, 1);
    resident.walkTo(nearestRoadPoint(home));
    seen.push(...run(resident, 8));
    expect(noJumps(seen)).toBe(true);
    expect(seen.some(inBuilding)).toBe(false);
    expect(gap(resident.position!, nearestRoadPoint(home))).toBeLessThan(1e-6);
  });

  test('gezerken harcama girilirse binaya uğrar, sonra evine döner', () => {
    const resident = settle();
    resident.walkTo(target);
    run(resident, 1);
    resident.visit('market');
    const seen = run(resident, 10, () => resident.standingAt === 'market');
    expect(resident.standingAt).toBe('market');
    expect(noJumps(seen)).toBe(true);
    run(resident, 14);
    expect(resident.standingAt).toBe('housing');
    expect(gap(resident.position!, home)).toBeLessThan(1e-6);
  });

  test('harcama gezisindeyken dokunulursa önce işini bitirir, sonra oraya gider', () => {
    const resident = settle();
    resident.visit('market');
    run(resident, 0.5);
    resident.walkTo(target);
    expect(resident.aim).toEqual(target);
    run(resident, 10, () => resident.standingAt === 'market');
    expect(resident.standingAt).toBe('market');
    run(resident, 14);
    expect(gap(resident.position!, target)).toBeLessThan(1e-6);
  });

  test('denizdeyken geri çağrılırsa önce karaya çıkar', () => {
    const { crossing } = isles.find(({ id }) => id === 'dragon')!;
    const { way, landing, dock } = crossing!;
    const middle = { x: (way[0].x + way[1].x) / 2, y: (way[0].y + way[1].y) / 2 };
    expect(wayOut([middle, ...way.slice(1), landing, { x: 99, y: 99 }], []).at(-1)).toEqual(landing);

    const resident = settle();
    const [bank] = stationOf('bank');
    resident.walkTo(nearestRoadPoint(bank));
    const seen = run(resident, 20, () => afloat(resident.position!) === 1);
    resident.walkTo(target);
    seen.push(...run(resident, 40));
    expect(noJumps(seen)).toBe(true);
    expect(gap(resident.position!, target)).toBeLessThan(1e-6);
    expect(dock).toBeDefined();
  });

  test('hareket azaltılmışsa yürümeden orada belirir', () => {
    const resident = settle(true);
    resident.walkTo(target);
    resident.update(0.05);
    expect(resident.position).toMatchObject(target);
  });
});

test('dokununca durup tepki verir, sonra yoluna devam eder', () => {
  const [[x0, y0]] = isles[0].roads;
  const resident = settle();
  resident.walkTo({ x: x0, y: y0 });
  run(resident, 0.5);
  const before = resident.position!;
  resident.greet();
  run(resident, 1);
  expect(resident.position).toEqual(before);
  run(resident, 10);
  expect(gap(resident.position!, { x: x0, y: y0 })).toBeLessThan(1e-6);
});
