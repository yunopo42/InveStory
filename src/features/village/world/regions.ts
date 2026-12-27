import type { IslandId } from '@/shared/types';

import { isles, regionLayouts } from './isles';
import { TAG_MIN_ZOOM, type Place } from './places';

/** Köyün çevresindeki ada. Açılana kadar bulutların altında durur. */
export interface RegionPlace extends Place {
  name: string;
  /** Üstünde bina kurulan ada; bulutların altında kalan bölgede `null`. */
  island: Exclude<IslandId, 'home'> | null;
}

/** Yeni bölge açmanın adımları `../README.md` içindedir. */
export const regionPlaces: readonly RegionPlace[] = regionLayouts.map(
  ({ id, name, island, at: [x, y], radius }) => ({
    id: `region-${id}`,
    name,
    island: island ?? null,
    x,
    y,
    half: radius * Math.SQRT1_2,
    height: 2.4,
    tagMinZoom: 0,
  })
);

/** `assets/models/manifest.ts` içindeki anahtar. */
export const regionModelKey = (place: RegionPlace) => place.id.replace('region-', '');

/** Uzaktan bakınca açık adanın adı. Yaklaşınca yerini binaların adları alır. */
export interface IslandPlace extends Place {
  island: IslandId;
}

export const islandPlaces: readonly IslandPlace[] = isles.map(({ id, x, y, radius }) => ({
  id: `island-${id}`,
  island: id,
  x,
  y,
  half: radius * 0.6,
  height: 0,
  tagMinZoom: 0,
  tagMaxZoom: TAG_MIN_ZOOM,
}));

export const isClosed = ({ island }: RegionPlace, open: readonly IslandId[]) =>
  island === null || !open.includes(island);
