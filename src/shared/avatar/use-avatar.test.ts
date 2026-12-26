import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AVATAR_RATIO, avatars, avatarSheet } from '@/assets/images/avatars/manifest';

import { findAvatar } from './use-avatar';

jest.mock('@/shared/preferences/preferences-provider', () => ({ usePreferences: jest.fn() }));

const folder = join(__dirname, '../../../assets/images/avatars');

/** Saydam WebP'nin başlığındaki en ve boy. */
function sizeOf(file: string): { width: number; height: number } {
  const bytes = readFileSync(join(folder, file));
  expect(bytes.toString('latin1', 12, 16)).toBe('VP8X');
  return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
}

it('kayıtlı karakteri bulur', () => {
  expect(findAvatar('city')?.name).toBe('Şehir Gezgini');
});

it('seçim yoksa ya da karakter artık yoksa boş döner', () => {
  expect(findAvatar(null)).toBeNull();
  expect(findAvatar(undefined)).toBeNull();
  expect(findAvatar('eski-karakter')).toBeNull();
});

it.each(avatars.map(({ id }) => id))('%s: kareler resme tam bölünür', (id) => {
  const { width, height } = sizeOf(`${id}.webp`);
  const { frames, columns, rows } = avatarSheet;
  expect(columns * rows).toBe(frames);
  expect(width / columns / (height / rows)).toBe(AVATAR_RATIO);
  expect(Number.isInteger(width / columns)).toBe(true);
});
