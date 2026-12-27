import type { BuildingType, IslandId } from '@/shared/types';

import layout from './layout.json';

export interface Point {
  x: number;
  y: number;
}

/** Yol ya da iskele: [x0, y0, x1, y1]. */
export type Segment = readonly [number, number, number, number];

/** Ana Köy ile ada arasındaki kayık yolu. */
export interface Crossing {
  /** Ana Köy'deki iskelenin ucu. */
  dock: Point;
  /** Kayığın denizde geçtiği noktalar, Ana Köy'den adaya doğru. */
  way: readonly Point[];
  /** Adadaki iskelenin ucu. */
  landing: Point;
}

export interface Isle extends Point {
  id: IslandId;
  radius: number;
  plots: Partial<Record<BuildingType, Point>>;
  roads: readonly Segment[];
  piers: readonly Segment[];
  /** Ana Köy'ün kendisinde yoktur. */
  crossing: Crossing | null;
}

/** `layout.json` içindeki bölge. Arsa, yol ve iskele adanın ortasına göre yazılır. */
interface RegionLayout {
  id: string;
  name: string;
  /** Bulutların altında kalan bölgelerde yoktur. */
  island?: Exclude<IslandId, 'home'>;
  at: readonly [number, number];
  radius: number;
  plots?: Partial<Record<BuildingType, readonly [number, number]>>;
  roads?: readonly Segment[];
  pier?: Segment;
  boat?: { from: keyof typeof layout.piers; way: readonly (readonly [number, number])[] };
}

export const regionLayouts = layout.regions as unknown as readonly RegionLayout[];

const pointOf = ([x, y]: readonly number[]): Point => ({ x, y });
const endOf = ([, , x, y]: readonly number[]): Point => ({ x, y });
const plotsOf = (plots: object, [x, y]: readonly number[]) =>
  Object.fromEntries(
    (Object.entries(plots) as [string, readonly number[]][]).map(([id, plot]) => [
      id,
      { x: plot[0] + x, y: plot[1] + y },
    ])
  );

const home: Isle = {
  id: 'home',
  x: 0,
  y: 0,
  radius: 8,
  plots: plotsOf(layout.plots, [0, 0]),
  roads: layout.roads as unknown as Segment[],
  piers: Object.values(layout.piers) as unknown as Segment[],
  crossing: null,
};

/** Üstünde yaşanan adalar; açık olup olmadıklarına bakmaz. */
export const isles: readonly Isle[] = [
  home,
  ...regionLayouts.flatMap(({ island, at, radius, plots = {}, roads = [], pier, boat }) => {
    if (!island || !pier || !boat) return [];
    const [x, y] = at;
    const placed = ([x0, y0, x1, y1]: Segment): Segment => [x0 + x, y0 + y, x1 + x, y1 + y];
    return [
      {
        id: island,
        x,
        y,
        radius,
        plots: plotsOf(plots, at),
        roads: roads.map(placed),
        piers: [placed(pier)],
        crossing: {
          dock: endOf(layout.piers[boat.from]),
          way: boat.way.map(pointOf),
          landing: endOf(placed(pier)),
        },
      },
    ];
  }),
];

export function isleOf(id: IslandId): Isle {
  return isles.find((isle) => isle.id === id) ?? home;
}
