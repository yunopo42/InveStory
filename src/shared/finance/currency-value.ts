import { formatDate } from '@/shared/format/date';
import { toAmountInput } from '@/shared/format/money';
import type {
  CurrencyCode,
  DateString,
  ExchangeRate,
  ExchangeRates,
  Investment,
  Kurus,
} from '@/shared/types';

/** Miktarın TL karşılığı. İkisi de yüzde bir birim olduğu için cent × kur doğrudan kuruş verir. */
export function currencyValue(amountCents: number, { tryPerUnit }: ExchangeRate): Kurus {
  // Çarpımın ikilik tabandan gelen 0,49999999 gibi artığı, yuvarlamayı şaşırtmasın diye silinir.
  return Math.round(Number((amountCents * tryPerUnit).toPrecision(15)));
}

/** Yatırımın değerini belirleyen kur. Elle girilen değerlerde ve kur hiç alınmamışsa yoktur. */
export function rateOf(
  { kind, currency, currencyAmountCents }: Investment,
  rates: ExchangeRates
): ExchangeRate | undefined {
  return kind === 'currency' && currency && currencyAmountCents ? rates[currency] : undefined;
}

/** Kuru olan dövizlerin bugünkü değerini hesaplar. Diğer yatırımlar kayıttaki gibi kalır. */
export function withCurrentRates(
  investments: readonly Investment[],
  rates: ExchangeRates
): Investment[] {
  return investments.map((item) => {
    const rate = rateOf(item, rates);
    if (!rate || !item.currencyAmountCents) return item;
    return { ...item, currentValueKurus: currencyValue(item.currencyAmountCents, rate) };
  });
}

/** Kurları çeken `exchange-rates.ts` ile aynı kaynak. */
const RATE_SOURCE = 'Frankfurter';

/** Kurun kaynağı ve günü: "Frankfurter, 24.12.2026 kuru". */
export function rateSourceText(...dates: DateString[]): string {
  const days = [...new Set(dates)].sort().map(formatDate);
  return `${RATE_SOURCE}, ${days.join(' ve ')} kuru`;
}

/** `10050` ve `USD` → "100,50 USD" */
export function formatCurrencyAmount(amountCents: number, currency: CurrencyCode): string {
  return `${toAmountInput(amountCents)} ${currency}`;
}
