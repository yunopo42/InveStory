import { isDateString } from '@/shared/format/date';
import { storage } from '@/shared/storage';
import type { CurrencyCode, DateString, ExchangeRate, ExchangeRates } from '@/shared/types';

import { currencies } from './categories';
import { requestJson, type Request } from './request-json';

/**
 * Ücretsizdir ve anahtar istemez: https://frankfurter.dev
 * Değişirse `market-value.ts` içindeki kaynak adı da değişmeli.
 */
const RATE_URL = 'https://api.frankfurter.dev/v1/latest';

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
  const answer = await requestJson(`${RATE_URL}?base=${currency}&symbols=TRY`, request);
  return readRate(answer, currency);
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
