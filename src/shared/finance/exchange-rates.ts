import { isDateString } from '@/shared/format/date';
import { storage } from '@/shared/storage';
import type { CurrencyCode, DateString, ExchangeRate, ExchangeRates } from '@/shared/types';

import { currencies } from './categories';

/** Ücretsizdir ve anahtar istemez: https://frankfurter.dev. Değişirse `RATE_SOURCE` da değişmeli. */
const RATE_URL = 'https://api.frankfurter.dev/v1/latest';
const TIMEOUT_MS = 10_000;

/** `fetch`in kullandığımız kadarı. Testler kendi cevabını verir. */
export type Request = (
  url: string,
  options: { signal: AbortSignal }
) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Kaynağın cevabını denetler. Beklenen biçimde değilse ya da kur pozitif bir sayı değilse `null`. */
export function readRate(
  answer: unknown,
  currency: CurrencyCode
): Pick<ExchangeRate, 'tryPerUnit' | 'date'> | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const { amount, base, date, rates } = answer as Record<string, unknown>;
  if (amount !== 1 || base !== currency || !isDateString(date)) return null;
  if (typeof rates !== 'object' || rates === null) return null;
  const tryPerUnit = (rates as Record<string, unknown>).TRY;
  if (typeof tryPerUnit !== 'number' || !Number.isFinite(tryPerUnit) || tryPerUnit <= 0) return null;
  return { tryPerUnit, date };
}

/** İnternet yoksa, cevap gecikirse ya da bozuksa `null`. */
async function requestRate(currency: CurrencyCode, request: Request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await request(`${RATE_URL}?base=${currency}&symbols=TRY`, {
      signal: controller.signal,
    });
    return response.ok ? readRate(await response.json(), currency) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Cihazda saklanan son kurlar. Okunamazsa hiç kur yokmuş gibi davranılır. */
export async function readSavedRates(): Promise<ExchangeRates> {
  try {
    return (await storage.exchangeRates.get()) ?? {};
  } catch {
    return {};
  }
}

/**
 * Bugün henüz alınmamış kurları çeker ve saklar; bugün alınan kur yeniden istenmez.
 * Alınamayan kurun yerinde son saklanan kalır ve sonraki çağrıda yeniden denenir.
 */
export async function refreshRates(
  saved: ExchangeRates,
  today: DateString,
  request: Request = fetch
): Promise<ExchangeRates> {
  const missing = currencies.filter((currency) => saved[currency]?.fetchedOn !== today);
  const answers = await Promise.all(missing.map((currency) => requestRate(currency, request)));
  if (answers.every((answer) => answer === null)) return saved;

  const rates = { ...saved };
  missing.forEach((currency, index) => {
    const answer = answers[index];
    if (answer) rates[currency] = { ...answer, fetchedOn: today };
  });
  // Saklanamazsa kur bu açılışta yine kullanılır, sonraki açılışta yeniden çekilir.
  await storage.exchangeRates.set(rates).catch(() => {});
  return rates;
}
