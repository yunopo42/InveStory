import { defaultPreferences } from '@/shared/preferences/default-preferences';
import { isDateString } from '@/shared/format/date';
import type { AvatarId, Mailbox, Preferences } from '@/shared/types';

import { Broken, emptySnapshot, readSnapshot, VERSION, VILLAGE_NAME_LIMIT } from './backup';
import type { VillageDocument } from './types';

export const emptyDocument: VillageDocument = { preferences: defaultPreferences, snapshot: emptySnapshot };

/** Hesapta saklanan hâli. Yedek dosyasından farkı: tercihler ve posta adresi de içindedir. */
export function writeDocument({ preferences, snapshot }: VillageDocument): Record<string, unknown> {
  return { version: VERSION, preferences, ...snapshot };
}

export type DocumentResult =
  | { document: VillageDocument; error?: undefined }
  /** `newer`: köy, uygulamanın daha yeni bir sürümüyle yazılmış. */
  | { document: null; error: 'newer' | 'broken' };

/** Hesaptan gelen köyü baştan sona denetler; bozuksa cihazdaki kayıtlara hiç dokunulmaz. */
export function readDocument(data: unknown): DocumentResult {
  if (typeof data !== 'object' || data === null) return { document: null, error: 'broken' };
  const { version, preferences } = data as Record<string, unknown>;
  if (typeof version !== 'number') return { document: null, error: 'broken' };
  if (version > VERSION) return { document: null, error: 'newer' };
  try {
    return {
      document: {
        preferences: readPreferences(preferences),
        snapshot: readSnapshot(data as Record<string, unknown>),
      },
    };
  } catch (error) {
    if (!(error instanceof Broken)) throw error;
    return { document: null, error: 'broken' };
  }
}

/** Okunamayan tercih varsayılana döner; tercih yüzünden bütün köy reddedilmez. */
function readPreferences(value: unknown): Preferences {
  const saved = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const { villageName, periodStartDay, seenPeriodStart, avatar } = saved;
  const startDay = periodStartDay as number;
  return {
    villageName: typeof villageName === 'string' ? villageName.slice(0, VILLAGE_NAME_LIMIT) : '',
    tourDone: saved.tourDone === true,
    periodStartDay: Number.isInteger(startDay) && startDay >= 1 && startDay <= 31 ? startDay : 1,
    planDone: saved.planDone === true,
    seenPeriodStart: typeof seenPeriodStart === 'string' && isDateString(seenPeriodStart) ? seenPeriodStart : null,
    avatar: typeof avatar === 'string' ? (avatar as AvatarId) : null,
    carIslandHinted: saved.carIslandHinted === true,
    mailbox: readMailbox(saved.mailbox),
  };
}

function readMailbox(value: unknown): Mailbox | null {
  if (typeof value !== 'object' || value === null) return null;
  const { address, token } = value as Record<string, unknown>;
  return typeof address === 'string' && typeof token === 'string' ? { address, token } : null;
}

/** Alanların sırası farklı olsa da aynı içerik aynı metni verir. */
function content(value: unknown): string {
  return JSON.stringify(value, (_, item: unknown) =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item
  );
}

export const isSame = (a: unknown, b: unknown): boolean => content(a) === content(b);

/** Taşınmaya değer bir köy: en az bir kaydı ya da tamamlanmış kurulumu var. */
export function hasVillage({ preferences, snapshot }: VillageDocument): boolean {
  return preferences.planDone || Object.values(snapshot).some((list) => list.length > 0);
}
