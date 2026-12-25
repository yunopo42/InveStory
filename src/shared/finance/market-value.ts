import { formatDate } from '@/shared/format/date';
import { toAmountInput } from '@/shared/format/money';
import type {
  CurrencyCode,
  DateString,
  ExchangeRate,
  ExchangeRates,
  GoldPrice,
  Investment,
  Kurus,
  MarketPrices,
} from '@/shared/types';

/** Fiyatları çeken `exchange-rates.ts` ve `gold-price.ts` ile aynı kaynaklar. */
const RATE_SOURCE = 'Frankfurter';
const GOLD_SOURCE = 'Truncgil Finans';

/**
 * Miktarın TL karşılığı. `hundredths`: döviz ya da gramın yüzde biri. Kuruş da liranın yüzde biri
 * olduğu için miktar × birim fiyat doğrudan kuruş verir.
 */
export function marketValue(hundredths: number, tryPerUnit: number): Kurus {
  // Çarpımın ikilik tabandan gelen 0,49999999 gibi artığı, yuvarlamayı şaşırtmasın diye silinir.
  return Math.round(Number((hundredths * tryPerUnit).toPrecision(15)));
}

/** Dövizin değerini belirleyen kur. Elle girilen değerlerde ve kur hiç alınmamışsa yoktur. */
export function rateOf(
  { kind, currency, currencyAmountCents }: Investment,
  rates: ExchangeRates
): ExchangeRate | undefined {
  return kind === 'currency' && currency && currencyAmountCents ? rates[currency] : undefined;
}

/** Piyasa fiyatıyla bulunan değer. Değeri elle girilen ya da fiyatı alınamamış yatırımda `null`. */
function currentValue(investment: Investment, { rates, gold }: MarketPrices): Kurus | null {
  const { kind, currencyAmountCents, goldCentigrams } = investment;
  if (kind === 'gold') {
    return goldCentigrams && gold ? marketValue(goldCentigrams, gold.tryPerGram) : null;
  }
  const rate = rateOf(investment, rates);
  return rate && currencyAmountCents ? marketValue(currencyAmountCents, rate.tryPerUnit) : null;
}

/** Fiyatı bilinen döviz ve gram altının bugünkü değerini hesaplar. Diğerleri kayıttaki gibi kalır. */
export function withMarketPrices(
  investments: readonly Investment[],
  prices: MarketPrices
): Investment[] {
  return investments.map((item) => {
    const currentValueKurus = currentValue(item, prices);
    return currentValueKurus === null ? item : { ...item, currentValueKurus };
  });
}

/** Kurun kaynağı ve günü: "Frankfurter, 24.12.2026 kuru". */
export function rateSourceText(...dates: DateString[]): string {
  const days = [...new Set(dates)].sort().map(formatDate);
  return `${RATE_SOURCE}, ${days.join(' ve ')} kuru`;
}

/** Altın fiyatının kaynağı ve zamanı: "Truncgil Finans, 25.12.2026 23:22 fiyatı". */
export function goldSourceText({ pricedAt }: GoldPrice): string {
  const [date, time] = pricedAt.split(' ');
  return `${GOLD_SOURCE}, ${formatDate(date)} ${time} fiyatı`;
}

/** `10050` ve `USD` → "100,50 USD" */
export function formatCurrencyAmount(amountCents: number, currency: CurrencyCode): string {
  return `${toAmountInput(amountCents)} ${currency}`;
}

/** `250` → "2,50 gr" */
export function formatGrams(centigrams: number): string {
  return `${toAmountInput(centigrams)} gr`;
}
