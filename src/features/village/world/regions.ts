import layout from './layout.json';
import type { Place } from './places';

/** Köyün çevresindeki ada. `open` olana kadar bulutların altında durur. */
export interface RegionPlace extends Place {
  name: string;
  open: boolean;
}

/** Yeni bölge açmanın adımları `../README.md` içindedir. */
export const regionPlaces: readonly RegionPlace[] = layout.regions.map(
  ({ id, name, at: [x, y], radius, open }) => ({
    id: `region-${id}`,
    name,
    open,
    x,
    y,
    half: radius * Math.SQRT1_2,
    height: 2.4,
    tagMinZoom: 0,
  })
);

/** `assets/models/manifest.ts` içindeki anahtar. */
export const regionModelKey = (place: RegionPlace) => place.id.replace('region-', '');
