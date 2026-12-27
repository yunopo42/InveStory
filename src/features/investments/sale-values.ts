import type { SoldShare } from '@/engine';
import { formatDate, readPastDate } from '@/shared/format/date';
import { parseTl, readAmount } from '@/shared/format/money';
import type { DateString, Investment, Kurus } from '@/shared/types';

export interface SaleValues {
  part: 'all' | 'some';
  /** Satılan gram, döviz ya da yüzde. */
  quantity: string;
  proceeds: string;
  accountId: string;
  soldOn: string;
}

export type SaleErrors = Partial<Record<keyof SaleValues, string>>;

export interface ReadSale {
  share: SoldShare;
  proceedsKurus: Kurus;
  accountId: string;
  soldOn: DateString;
}

/** Elde ne kadar var: gram ve döviz yüzde biriyle, miktarı bilinmeyen yatırım yüzdeyle bölünür. */
export function holding({ goldCentigrams, currency, currencyAmountCents }: Investment): {
  total: number;
  unit: string;
} {
  if (goldCentigrams) return { total: goldCentigrams, unit: 'gr' };
  if (currency && currencyAmountCents) return { total: currencyAmountCents, unit: currency };
  return { total: 10_000, unit: '%' };
}

/** Satılan pay; yazılan okunamıyor ya da eldekinden fazlaysa `null`. */
export function readShare(investment: Investment, { part, quantity }: SaleValues): SoldShare | null {
  const { total } = holding(investment);
  if (part === 'all') return { sold: total, total };
  const sold = parseTl(quantity);
  return sold && sold <= total ? { sold, total } : null;
}

/** Satılan payın bugünkü değeri; kullanıcı ele geçen tutarı buradan düzeltir. */
export const shareValue = ({ currentValueKurus }: Investment, { sold, total }: SoldShare): Kurus =>
  Math.round(currentValueKurus * (sold / total));

export function readSale(
  investment: Investment,
  values: SaleValues,
  today: DateString
): { ok: true; sale: ReadSale } | { ok: false; errors: SaleErrors } {
  const share = readShare(investment, values);
  const proceeds = readAmount(values.proceeds, { allowZero: true });
  const sold = readPastDate(values.soldOn, today);
  const early = sold.date !== null && sold.date < investment.purchasedAt;
  if (!share || proceeds.kurus === null || sold.date === null || early) {
    return {
      ok: false,
      errors: {
        quantity: share ? undefined : 'Sıfırdan büyük ve elindekinden fazla olmayan bir miktar yaz.',
        proceeds: proceeds.error,
        soldOn: early ? `Alış tarihinden (${formatDate(investment.purchasedAt)}) önce olamaz.` : sold.error,
      },
    };
  }
  return {
    ok: true,
    sale: { share, proceedsKurus: proceeds.kurus, accountId: values.accountId, soldOn: sold.date },
  };
}
