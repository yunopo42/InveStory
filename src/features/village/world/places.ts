import { goalProgress } from '@/engine';
import type { BuildingType, Contribution, Goal, GoalStructure, IslandId } from '@/shared/types';

import { project, type Size, type ScreenPoint, type View } from './camera';
import { isles, type Point } from './isles';
import layout from './layout.json';

/** Köyde dokunulabilen yer. */
export interface Place {
  id: string;
  x: number;
  y: number;
  /** Arsanın yarı genişliği. */
  half: number;
  /** Dokunma alanı için yaklaşık yükseklik. */
  height: number;
  /** İsim levhası bu yakınlığın altında gizlenir; yoksa `TAG_MIN_ZOOM`. */
  tagMinZoom?: number;
  /** Verilirse isim levhası bu yakınlıktan sonra gizlenir. */
  tagMaxZoom?: number;
}

export interface BuildingPlace extends Place {
  id: BuildingType;
  island: IslandId;
}

export interface GoalPlace extends Place {
  goal: Goal;
  structure: GoalStructure;
  /** `goalModels` içindeki sıra. */
  stage: number;
  percent: number;
}

const HALF: Partial<Record<BuildingType, number>> = { castle: 1.75, farm: 1.25, investment: 1.2 };
const HEIGHT: Partial<Record<BuildingType, number>> = {
  castle: 3.2,
  investment: 2,
  farm: 0.9,
  post: 2.4,
  fuel: 1.8,
  insurance: 1.7,
};

/** Bütün adaların binaları. Kapalı adanınkiler çizilmez. */
export const buildingPlaces: readonly BuildingPlace[] = isles.flatMap(({ id: island, plots }) =>
  (Object.entries(plots) as [BuildingType, Point][]).map(([id, { x, y }]) => ({
    id,
    island,
    x,
    y,
    half: HALF[id] ?? 1.05,
    height: HEIGHT[id] ?? 1.4,
  }))
);

export function buildingPlace(type: BuildingType): BuildingPlace {
  return buildingPlaces.find(({ id }) => id === type) as BuildingPlace;
}

/** Kale kulesinin seviyeye göre yüksekliği; `tools/models/buildings.py` içindeki `TERRACE` ile aynıdır. */
const TERRACE = [0.95, 1.15, 1.4, 1.65, 1.85];

/** Ejderhanın Kale'nin kulesindeki nöbet yeri. */
export function castlePerch(level: number): Point & { z: number } {
  const { x, y } = buildingPlace('castle');
  return { x: x - 0.4, y: y + 0.4, z: TERRACE[level - 1] + 0.04 };
}

/** Ejderhanın mağarasının önündeki kayalık. */
export const den = {
  x: buildingPlace('investment').x + 0.1,
  y: buildingPlace('investment').y + 0.55,
  z: 1.46,
};

/** Köye uzaktan bakınca etiketler üst üste binmesin diye bu yakınlığın altında gizlenir. */
export const TAG_MIN_ZOOM = 27;
/** Etiketin dokunulabilir yarı yüksekliği. */
const TAG_REACH = 20;
/** Karakter binanın önündeyken etiketin aşağı kaydığı piksel. */
export const TAG_ASIDE = 21;

export function showsTag({ tagMinZoom = TAG_MIN_ZOOM, tagMaxZoom = Infinity }: Place, zoom: number): boolean {
  'worklet';
  return zoom >= tagMinZoom && zoom < tagMaxZoom;
}

/** Dokunulan isim etiketi. Etiketler binaların üstünde çizildiği için önce onlara bakılır. */
export function tagUnder<T extends Place>(
  point: ScreenPoint,
  places: readonly T[],
  widths: ReadonlyMap<string, number>,
  view: View,
  size: Size,
  /** Karakterin önünde durduğu bina. */
  occupied: string | null = null
): T | null {
  return (
    places.find((place) => {
      if (!showsTag(place, view.zoom)) return false;
      const { left, top } = project(tagPoint(place), view, size);
      const reach = (widths.get(place.id) ?? 0) / 2;
      const middle = place.id === occupied ? top + TAG_ASIDE : top;
      return Math.abs(point.left - left) <= reach && Math.abs(point.top - middle) <= TAG_REACH;
    }) ?? null
  );
}

/** Etiket, arsanın ön köşesinde durur. */
export function tagPoint({ x, y, half }: Pick<Place, 'x' | 'y' | 'half'>): { x: number; y: number } {
  'worklet';
  return { x: x + half, y: y - half };
}

/** Deniz yüzeyi çimden aşağıdadır. */
export const SEA_LEVEL = -0.42;

/**
 * Hedeflerin inşaat alanları. Her yapı türünün iki alanı vardır; daha çok hedef varsa önce
 * tamamlanmamış olanlar görünür, hepsi Hedefler ekranında durur.
 */
export function placeGoals(
  goals: readonly Goal[],
  contributions: readonly Contribution[]
): GoalPlace[] {
  const progress = goals.map((goal) => ({ goal, ...goalProgress(goal, contributions) }));
  const ordered = [...progress.filter((item) => !item.done), ...progress.filter((item) => item.done)];
  const used: Record<GoalStructure, number> = { ship: 0, tower: 0, statue: 0 };

  return ordered.flatMap(({ goal, stage, percent }) => {
    const structure = goal.structure ?? 'statue';
    const site = layout.goalSites[structure][used[structure]];
    if (!site) return [];
    used[structure] += 1;
    const [x, y] = site;
    return [{ id: goal.id, goal, structure, stage, percent, x, y, half: 1.05, height: 1.8 }];
  });
}

/**
 * Dokunulan noktada görünebilecek yerler, önden arkaya. Kaba bir elemedir; modelin gerçekten
 * oraya denk gelip gelmediğine `VillageWorld.pick` bakar.
 */
export function placesUnder<T extends Place>(
  point: ScreenPoint,
  places: readonly T[],
  view: View,
  size: Size
): T[] {
  return places
    .filter(({ x, y, half, height }) => {
      const center = project({ x, y }, view, size);
      const halfWidth = half * Math.SQRT2 * view.zoom;
      const across = Math.abs(point.left - center.left) / halfWidth;
      if (across > 1) return false;
      // Arsa karosunun ön kenarından binanın tepesine kadar
      const edge = halfWidth * 0.5;
      const roof = project({ x, y, z: height }, view, size).top;
      return point.top <= center.top + (1 - across) * edge && point.top >= roof - edge;
    })
    .sort((a, b) => b.x - b.y - (a.x - a.y));
}
