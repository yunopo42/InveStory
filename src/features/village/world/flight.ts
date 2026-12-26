import type { GroundPoint } from './camera';

export type Spot = Required<GroundPoint>;

/** Yuvadan sonra sırayla geçilen noktalar: [x, y, yükseklik]. Hepsi yuvada biter. */
const PATROLS = [
  // Köyün çevresinde geniş tur
  [[-0.6, 5.6, 3.3], [4.6, 4.4, 3.5], [7.4, -0.4, 3.4], [4.4, -5.4, 3.2], [-0.4, -7.2, 3.1], [-5, -4.2, 3.3], [-6.4, 0.6, 2.9]],
  // Kalenin çevresinde alçak tur
  [[-0.4, 4.4, 3.4], [3.2, 2.8, 3.7], [3.4, -2.2, 3.7], [-0.6, -3.8, 3.4], [-3.8, -1.4, 3.3]],
  // Denizden dolanıp kalenin üstünden dönüş
  [[-7.6, 5.4, 2.6], [-9.4, 0.4, 2.2], [-6.6, -5, 3], [-0.6, -3.4, 4.3], [2.6, 1, 4.9], [0.4, 4.6, 3.8]],
] as const;

export const PATROL_COUNT = PATROLS.length;
/** Saniyede uçulan yol. */
const CRUISE_SPEED = 2.5;
/** Yolun kalkış ve iniş için ayrılan payı; buralarda yavaşlar. */
const EASE = 0.16;
/** Dönüşte yana yatmanın sınırı (radyan). */
const MAX_BANK = 0.5;
const MAX_PITCH = 0.45;
/** Eğrinin iki nokta arasında bölündüğü parça sayısı. */
const STEPS = 24;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface FlightPose extends Spot {
  /** Uçtuğu yön; model bu açıda o yöne bakar. */
  heading: number;
  bank: number;
  pitch: number;
  /** 0 yuvada, 1 tam uçuşta. */
  airborne: number;
}

type Point = readonly [number, number, number];

/** Yuvadan başlayıp yuvada biten bir uçuş. */
export class Flight {
  readonly seconds: number;
  /** Kapalı eğrinin sık aralıklı noktaları ve her birine kadarki yol. */
  private readonly points: readonly Point[];
  private readonly reached: readonly number[];

  constructor(home: Spot, index: number) {
    const stops: Point[] = [[home.x, home.y, home.z], ...PATROLS[index % PATROLS.length]];
    this.points = closedCurve(stops);
    let length = 0;
    this.reached = this.points.map((point, i) => (length += i === 0 ? 0 : distance(point, this.points[i - 1])));
    this.seconds = length / CRUISE_SPEED / (1 - EASE);
  }

  /** `part`: uçuşun 0-1 arası geçen kısmı. */
  at(part: number): FlightPose {
    const time = clamp(part, 0, 1);
    const along = travelled(time);
    const [x, y, z] = this.pointAt(along);
    const [dx, dy, climb] = this.wayAt(along);
    const heading = Math.atan2(dx, -dy);
    const [nextX, nextY] = this.wayAt(along + 0.02);
    const turn = turnBetween(heading, Math.atan2(nextX, -nextY));
    const near = clamp(Math.min(time, 1 - time) / (EASE / 2), 0, 1);
    const airborne = near * near * (3 - 2 * near);
    return {
      x,
      y,
      z,
      heading,
      bank: clamp(-turn * 2.4, -MAX_BANK, MAX_BANK) * airborne,
      pitch: clamp(-climb * 0.7, -MAX_PITCH, MAX_PITCH) * airborne,
      airborne,
    };
  }

  private pointAt(along: number): Point {
    const total = this.reached[this.reached.length - 1];
    const target = (along - Math.floor(along === 1 ? 0 : along)) * total;
    const next = Math.max(1, this.reached.findIndex((length) => length >= target));
    const [from, to] = [this.points[next - 1], this.points[next]];
    const k = (target - this.reached[next - 1]) / (this.reached[next] - this.reached[next - 1]);
    return [0, 1, 2].map((axis) => from[axis] + (to[axis] - from[axis]) * k) as unknown as Point;
  }

  /** Uçtuğu yön, boyu 1. */
  private wayAt(along: number): Point {
    const from = this.pointAt(along - 0.004);
    const to = this.pointAt(along + 0.004);
    const length = distance(from, to);
    return [0, 1, 2].map((axis) => (to[axis] - from[axis]) / length) as unknown as Point;
  }
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Verilen noktalardan geçip başa dönen yumuşak eğri (Catmull-Rom). İlk ve son nokta aynıdır. */
function closedCurve(stops: readonly Point[]): Point[] {
  const stop = (i: number) => stops[(i + stops.length) % stops.length];
  const curve = stops.flatMap((_, i) => {
    const [a, b, c, d] = [stop(i - 1), stop(i), stop(i + 1), stop(i + 2)];
    return Array.from({ length: STEPS }, (__, step) => {
      const t = step / STEPS;
      return [0, 1, 2].map(
        (axis) =>
          b[axis] +
          0.5 * t * (c[axis] - a[axis] +
            t * (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis] +
              t * (3 * (b[axis] - c[axis]) + d[axis] - a[axis])))
      ) as unknown as Point;
    });
  });
  return [...curve, stops[0]];
}

/** Bir açıdan ötekine kısa yoldan dönüş. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from + Math.PI) % (Math.PI * 2);
  return (turn < 0 ? turn + Math.PI * 2 : turn) - Math.PI;
}

/** Zamanın yola karşılığı: yavaş kalkar, sabit hızla uçar, yavaş iner. */
function travelled(part: number): number {
  const cruise = 1 / (1 - EASE);
  if (part < EASE) return (cruise * part * part) / (2 * EASE);
  if (part > 1 - EASE) return 1 - (cruise * (1 - part) ** 2) / (2 * EASE);
  return cruise * (part - EASE / 2);
}
