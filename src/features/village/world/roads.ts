import type { GroundPoint } from './camera';
import layout from './layout.json';

type Point = Pick<GroundPoint, 'x' | 'y'>;
type Segment = readonly number[];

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

export function nearestRoadPoint(point: Point, roads: readonly Segment[] = layout.roads): Point {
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

/** İki noktanın arasındaki en kısa yol, yollardan ayrılmadan. Uçlar da listededir. */
export function findRoute(
  from: Point,
  to: Point,
  roads: readonly Segment[] = layout.roads
): Point[] {
  const start = nearestRoadPoint(from, roads);
  const end = nearestRoadPoint(to, roads);

  // Yolların uçları, birbirine değdiği yerler ve iki kapı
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
  return [from, ...path, to].filter((point, index, all) => index === 0 || distance(point, all[index - 1]) > 1e-6);
}
