import type { AvatarId } from '@/shared/types';

/** Seçilebilen karakterler. Elle çizilmez, `tools/models/avatars.py` üretir. */
export interface Avatar {
  id: AvatarId;
  name: string;
  /** Yakından yüz, kare. */
  face: number;
  /** Hareketin bütün kareleri, tek resimde. */
  sheet: number;
  /** Hareketin bir turu (ms). */
  duration: number;
}

/** Karelerin resimdeki dizilişi: soldan sağa, yukarıdan aşağıya. */
export const avatarSheet = { frames: 32, columns: 8, rows: 4 } as const;
/** Karenin eninin boyuna oranı. */
export const AVATAR_RATIO = 3 / 4;

export const avatars: readonly Avatar[] = [
  {
    id: 'skater',
    name: 'Buz Patencisi',
    face: require('./skater_face.webp'),
    sheet: require('./skater.webp'),
    duration: 2200,
  },
  {
    id: 'maker',
    name: 'Mucit',
    face: require('./maker_face.webp'),
    sheet: require('./maker.webp'),
    duration: 2600,
  },
  {
    id: 'rambler',
    name: 'Doğa Gezgini',
    face: require('./rambler_face.webp'),
    sheet: require('./rambler.webp'),
    duration: 2200,
  },
  {
    id: 'fan',
    name: 'Coşkulu Taraftar',
    face: require('./fan_face.webp'),
    sheet: require('./fan.webp'),
    duration: 1800,
  },
  {
    id: 'city',
    name: 'Şehir Gezgini',
    face: require('./city_face.webp'),
    sheet: require('./city.webp'),
    duration: 2200,
  },
];
