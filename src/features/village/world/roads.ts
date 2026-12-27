import type { IslandId } from '@/shared/types';

import type { GroundPoint } from './camera';
import { isles, type Isle, type Point, type Segment } from './isles';
import { SEA_LEVEL } from './places';

/** Karakterin arsaya uzaklığı ve arsanın yanından geçerken bıraktığı pay. */
const FRONT_GAP = 0.08;
const SIDE_GAP = 0.25;

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function nearestOn([x0, y0, x1, y1]: Segment, point: Point): Point {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = ((point.x - x0) * dx + (point.y - y0) * dy) / (dx * dx + dy * dy);
  const k = Math.min(1, Math.max(0, t));
  return { x: x0 + dx * k, y: y0 + dy * k };
}

/** Bütün adaların yolları. İskeleler yol sayılmaz, kapılar onlara bakmaz. */
const ROADS = isles.flatMap(({ roads }) => roads);

export function nearestRoadPoint(point: Point, roads: readonly Segment[] = ROADS): Point {
  return roads
    .map((road) => nearestOn(road, point))
    .reduce((best, next) => (distance(next, point) < distance(best, point) ? next : best));
}

/** Arsanın yola en yakın kenarı: köylüler buradan girip çıkar. */
export function doorOf({ x, y, half }: Point & { half: number }): Point {
  const road = nearestRoadPoint({ x, y });
  const inside = (value: number, center: number) => Math.min(center + half, Math.max(center - half, value));
  return { x: inside(road.x, x), y: inside(road.y, y) };
}

/**
 * Karakterin bir arsanın önünde durduğu yerden yola çıkışı; ilk nokta durduğu yerdir.
 * Kameraya bakan kenarda, köşeye yakın durur ki ne kendi binası ne öndeki bina onu örtsün.
 */
export function frontOf({ x, y, half }: Point & { half: number }, spot?: Point): Point[] {
  const at = spot ?? { x: x + half * 0.62, y: y - half - FRONT_GAP };
  const road = nearestRoadPoint(at);
  const crosses = Array.from({ length: 11 }, (_, i) => i / 10).some(
    (k) => Math.abs(at.x + (road.x - at.x) * k - x) < half && Math.abs(at.y + (road.y - at.y) * k - y) < half
  );
  return crosses ? [at, { x: x + half + SIDE_GAP, y: at.y }] : [at];
}

/** Bir arsanın önünden ötekinin önüne yürüyüş. */
export function findVisit(from: readonly Point[], to: readonly Point[]): Point[] {
  const middle = findRoute(from[from.length - 1], to[to.length - 1]);
  return [...from.slice(0, -1), ...middle, ...to.slice(0, -1).reverse()];
}

const networkOf = ({ roads, piers }: Isle) => [...roads, ...piers];

/** Yollar ve iskeleler: karakterin karada basabildiği her yer. */
const PATHS = isles.flatMap(networkOf);

const isOnPath = (point: Point) => afloat(point) === 0 && distance(nearestRoadPoint(point, PATHS), point) < 1e-6;

/**
 * Yarıda kesilen yürüyüşün, yeni bir yola çıkılabilecek ilk noktaya kadar kalan kısmı. Kayıktaysa önce
 * karaya çıkar; binanın önüne varmak üzereyse oraya varıp `exit` ile geri çıkar.
 */
export function wayOut(ahead: readonly Point[], exit: readonly Point[]): Point[] {
  const index = ahead.findIndex(isOnPath);
  return index < 0 ? [...ahead, ...exit] : ahead.slice(0, index + 1);
}

/** Dokunulan yer yola en çok bu kadar uzaksa yola dokunulmuş sayılır. */
const STROLL_REACH = 0.9;

/** Dokunulan yere en yakın yol noktası. Yoldan uzaksa ya da ada kapalıysa `null`. */
export function strollPoint(point: Point, open: readonly IslandId[]): Point | null {
  const paths = isles.filter(({ id }) => open.includes(id)).flatMap(networkOf);
  const near = nearestRoadPoint(point, paths);
  return distance(near, point) <= STROLL_REACH ? near : null;
}

/** Noktanın bulunduğu ada: yolu en yakın olan. */
function isleAt(point: Point): Isle {
  const gap = ({ roads }: Isle) => distance(nearestRoadPoint(point, roads), point);
  return isles.reduce((best, next) => (gap(next) < gap(best) ? next : best));
}


/**
 * İki noktanın arasındaki yol. Aynı adadaysalar yollardan ayrılmaz; değilseler iskeleye iner,
 * kayıkla geçer. İki ada arasında kayık Ana Köy'ün iskelesinden dolanır. Uçlar da listededir.
 */
export function findRoute(from: Point, to: Point): Point[] {
  const start = isleAt(from);
  const end = isleAt(to);
  if (start === end) return routeOn(networkOf(start), from, to);

  const legs: Point[] = [];
  let at = from;
  let isle = start;
  if (start.crossing) {
    const { landing, way, dock } = start.crossing;
    legs.push(...routeOn(networkOf(start), from, landing), ...[...way].reverse());
    // Öteki ada da aynı iskeleden gidiliyorsa kayıktan inmez.
    const [first] = way;
    if (end.crossing && distance(first, end.crossing.way[0]) < 0.5) {
      return dedupe([...legs, ...end.crossing.way, ...routeOn(networkOf(end), end.crossing.landing, to)]);
    }
    at = dock;
    isle = isles[0];
  }
  if (!end.crossing) return dedupe([...legs, ...routeOn(networkOf(isle), at, to)]);
  const { dock, way, landing } = end.crossing;
  return dedupe([
    ...legs,
    ...routeOn(networkOf(isle), at, dock),
    ...way,
    ...routeOn(networkOf(end), landing, to),
  ]);
}

const dedupe = (points: readonly Point[]) =>
  points.filter((point, index) => index === 0 || distance(point, points[index - 1]) > 1e-6);

/** Verilen yollardaki en kısa yol. */
export function routeOn(roads: readonly Segment[], from: Point, to: Point): Point[] {
  const start = nearestRoadPoint(from, roads);
  const end = nearestRoadPoint(to, roads);

  // Yolların uçları, kesiştiği yerler ve iki kapı
  const points: Point[] = [];
  const add = (point: Point): number => {
    const known = points.findIndex((item) => same(item.x, point.x) && same(item.y, point.y));
    return known >= 0 ? known : points.push(point) - 1;
  };
  const startIndex = add(start);
  const endIndex = add(end);
  for (const [x0, y0, x1, y1] of roads) {
    add({ x: x0, y: y0 });
    add({ x: x1, y: y1 });
    // Yollar iki yönde uzanır; uçları değmeden kesişenlerin ortak noktası
    if (y0 !== y1) continue;
    for (const [x, from, , to] of roads.filter((road) => road[0] === road[2])) {
      const across = (x - x0) * (x - x1) <= 0 && (y0 - from) * (y0 - to) <= 0;
      if (across) add({ x, y: y0 });
    }
  }
  const links = new Map<number, Set<number>>(points.map((_, index) => [index, new Set()]));
  for (const road of roads) {
    const origin = { x: road[0], y: road[1] };
    const onRoad = points
      .map((point, index) => ({ point, index }))
      .filter(({ point }) => distance(nearestOn(road, point), point) < 1e-6)
      .sort((a, b) => distance(a.point, origin) - distance(b.point, origin));
    onRoad.slice(1).forEach(({ index }, i) => {
      links.get(index)?.add(onRoad[i].index);
      links.get(onRoad[i].index)?.add(index);
    });
  }

  const cost = points.map((_, index) => (index === startIndex ? 0 : Infinity));
  const previous = new Map<number, number>();
  const open = new Set(points.keys());
  while (open.size > 0) {
    const current = [...open].reduce((best, next) => (cost[next] < cost[best] ? next : best));
    if (current === endIndex || cost[current] === Infinity) break;
    open.delete(current);
    for (const next of links.get(current) ?? []) {
      const total = cost[current] + distance(points[current], points[next]);
      if (total < cost[next]) {
        cost[next] = total;
        previous.set(next, current);
      }
    }
  }

  const path: Point[] = [];
  for (let i: number | undefined = endIndex; i !== undefined; i = previous.get(i)) path.unshift(points[i]);
  return dedupe([from, ...path, to]);
}

/** Kayık yollarının parçaları. İlk ve son parça iskeleden kayığa inilen yerdir. */
const WATER = isles.flatMap(({ crossing }) => {
  if (!crossing) return [];
  const { dock, way, landing } = crossing;
  const segment = (a: Point, b: Point): Segment => [a.x, a.y, b.x, b.y];
  return [
    { line: segment(dock, way[0]), boarding: true },
    ...way.slice(1).map((point, i) => ({ line: segment(way[i], point), boarding: false })),
    { line: segment(landing, way[way.length - 1]), boarding: true },
  ];
});

/** Nokta kayık yolundaysa 1, iskeleden kayığa inerken 0 ile 1 arası, karadaysa 0. */
export function afloat(point: Point): number {
  let value = 0;
  for (const { line, boarding } of WATER) {
    const near = nearestOn(line, point);
    if (distance(near, point) > 0.01) continue;
    if (!boarding) return 1;
    const [x0, y0, x1, y1] = line;
    value = Math.max(value, distance(point, { x: x0, y: y0 }) / Math.hypot(x1 - x0, y1 - y0));
  }
  return value;
}

/** Yolu karada yürünen ve kayıkla geçilen parçalara ayırır. */
export function legsOf(route: readonly Point[]): { sea: boolean; points: Point[] }[] {
  const legs: { sea: boolean; points: Point[] }[] = [];
  route.slice(1).forEach((point, i) => {
    const from = route[i];
    const sea = afloat({ x: (from.x + point.x) / 2, y: (from.y + point.y) / 2 }) > 0;
    const last = legs.at(-1);
    if (last && last.sea === sea) last.points.push(point);
    else legs.push({ sea, points: [from, point] });
  });
  return legs;
}

const BRIDGE = { x: 2.15, y: -5.35, reach: 0.62, rise: 0.17 };
/** Kayığın denizdeki yüksekliği ve içinde durulan yer. */
export const BOAT_HEIGHT = SEA_LEVEL + 0.05;
const BOAT_DECK = BOAT_HEIGHT + 0.18;

/** Üstünde durulan zeminin yüksekliği: köprünün kavisi, kayığın içi; başka yerde yol düzdür. */
export function roadHeight(point: Pick<GroundPoint, 'x' | 'y'>): number {
  const along = (point.y - BRIDGE.y) / BRIDGE.reach;
  if (Math.abs(point.x - BRIDGE.x) <= 0.4 && Math.abs(along) < 1) return BRIDGE.rise * (1 - along * along);
  return BOAT_DECK * afloat(point);
}
