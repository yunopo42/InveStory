import { isDateString } from '@/shared/format/date';
import { storage } from '@/shared/storage';
import type { GoldPrice, Timestamp } from '@/shared/types';

import { requestJson, type Request } from './request-json';

/** Ücretsizdir ve anahtar istemez. Değişirse `market-value.ts` içindeki kaynak adı da değişmeli. */
const PRICE_URL = 'https://finans.truncgil.com/v4/today.json';
const REFRESH_AFTER_MS = 60 * 60 * 1000;

/** `2026-12-25 23:22:01` → `2026-12-25 23:22`. Saat dilimi çevrilmez: kaynak Türkiye saati verir. */
function readMoment(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2}) ((?:[01]\d|2[0-3]):[0-5]\d):[0-5]\d$/.exec(value);
  return match && isDateString(match[1]) ? `${match[1]} ${match[2]}` : null;
}

/** Kaynağın cevabını denetler. Fiyat pozitif bir sayı değilse ya da zamanı okunamıyorsa `null`. */
export function readGoldPrice(answer: unknown): Pick<GoldPrice, 'tryPerGram' | 'pricedAt'> | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const { Update_Date: updated, GRA: gram } = answer as Record<string, unknown>;
  const pricedAt = readMoment(updated);
  if (pricedAt === null || typeof gram !== 'object' || gram === null) return null;
  const tryPerGram = (gram as Record<string, unknown>).Buying;
  if (typeof tryPerGram !== 'number' || !Number.isFinite(tryPerGram) || tryPerGram <= 0) return null;
  return { tryPerGram, pricedAt };
}

/** Cihazda saklanan son fiyat. Okunamazsa hiç fiyat yokmuş gibi davranılır. */
export async function readSavedGoldPrice(): Promise<GoldPrice | null> {
  try {
    return await storage.goldPrice.get();
  } catch {
    return null;
  }
}

/** Son bir saat içinde alınan fiyat yeniden istenmez. Yeni fiyat alınamazsa saklanan kalır. */
export async function refreshGoldPrice(
  saved: GoldPrice | null,
  now: Timestamp,
  request: Request = fetch
): Promise<GoldPrice | null> {
  const age = saved ? Date.parse(now) - Date.parse(saved.fetchedAt) : NaN;
  if (age >= 0 && age < REFRESH_AFTER_MS) return saved;

  // Sunucu cevabın yıllarca saklanmasına izin veriyor; adres her seferinde değişmezse fiyat eskir.
  const url = `${PRICE_URL}?t=${Date.parse(now)}`;
  const answer = readGoldPrice(await requestJson(url, request, { cache: 'no-store' }));
  if (!answer) return saved;

  const price = { ...answer, fetchedAt: now };
  // Saklanamazsa fiyat bu açılışta yine kullanılır, sonraki açılışta yeniden çekilir.
  await storage.goldPrice.set(price).catch(() => {});
  return price;
}
