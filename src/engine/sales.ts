import type { DateString, Investment, InvestmentSale, Kurus } from '@/shared/types';

/** Satılan parçanın yatırımdaki payı: `sold` / `total`. */
export interface SoldShare {
  sold: number;
  total: number;
}

type SaleDetails = Pick<InvestmentSale, 'id' | 'proceedsKurus' | 'accountId' | 'soldOn'>;

/**
 * Yatırımı ya da bir parçasını satar. Ödenen tutar ve miktar satılan payla bölünür; ikisinin toplamı
 * her zaman eskisi kadardır. Tamamı satılınca `left` `null` olur.
 */
export function sellInvestment(
  investment: Investment,
  { sold, total }: SoldShare,
  details: SaleDetails
): { sale: InvestmentSale; left: Investment | null } {
  const all = sold >= total;
  const part = (whole: number) => (all ? whole : Math.min(whole, Math.round(whole * (sold / total))));
  const { id, name, kind, currency, currencyAmountCents, goldCentigrams, accountId, purchasedAt } = investment;
  const sale: InvestmentSale = {
    ...details,
    investmentId: id,
    name,
    kind,
    costKurus: part(investment.costKurus),
    ...(currency && { currency }),
    ...(currencyAmountCents && { currencyAmountCents: part(currencyAmountCents) }),
    ...(goldCentigrams && { goldCentigrams: part(goldCentigrams) }),
    ...(accountId && { paidFromAccountId: accountId }),
    purchasedAt,
  };
  if (all) return { sale, left: null };
  return {
    sale,
    left: {
      ...investment,
      costKurus: investment.costKurus - sale.costKurus,
      currentValueKurus: investment.currentValueKurus - part(investment.currentValueKurus),
      ...(currencyAmountCents && { currencyAmountCents: currencyAmountCents - (sale.currencyAmountCents ?? 0) }),
      ...(goldCentigrams && { goldCentigrams: goldCentigrams - (sale.goldCentigrams ?? 0) }),
    },
  };
}

/** Satılan parça, satılmadan önceki hâliyle. O günkü piyasa değeri bilinmez, ödenen tutar yazılır. */
export function unsold(sale: InvestmentSale): Investment {
  const { investmentId, name, kind, costKurus, currency, currencyAmountCents, goldCentigrams } = sale;
  return {
    id: investmentId,
    name,
    kind,
    costKurus,
    currentValueKurus: costKurus,
    ...(currency && { currency }),
    ...(currencyAmountCents && { currencyAmountCents }),
    ...(goldCentigrams && { goldCentigrams }),
    ...(sale.paidFromAccountId && { accountId: sale.paidFromAccountId }),
    purchasedAt: sale.purchasedAt,
  };
}

/** Satışı geri alır: parça, duruyorsa kendi yatırımına eklenir, yoksa yatırım yeniden oluşur. */
export function undoSale(investments: readonly Investment[], sale: InvestmentSale): Investment[] {
  const back = unsold(sale);
  const rest = investments.find(({ id }) => id === sale.investmentId);
  if (!rest) return [...investments, back];
  // Kalan parçanın türü sonradan değiştirildiyse miktarlar toplanamaz; parça ayrı bir yatırım olur.
  const isSameThing =
    rest.kind === back.kind &&
    rest.currency === back.currency &&
    Boolean(rest.goldCentigrams) === Boolean(back.goldCentigrams);
  if (!isSameThing) return [...investments, { ...back, id: `inv-${sale.id}` }];
  const sum = (a?: number, b?: number) => (a ?? 0) + (b ?? 0);
  const merged: Investment = {
    ...rest,
    costKurus: rest.costKurus + back.costKurus,
    currentValueKurus: rest.currentValueKurus + back.currentValueKurus,
    ...(rest.currencyAmountCents && {
      currencyAmountCents: sum(rest.currencyAmountCents, back.currencyAmountCents),
    }),
    ...(rest.goldCentigrams && { goldCentigrams: sum(rest.goldCentigrams, back.goldCentigrams) }),
  };
  return investments.map((item) => (item === rest ? merged : item));
}

/** Ele geçen paranın, o parçaya ödenenden farkı. Zararda eksidir. Gelir ya da gider sayılmaz. */
export const saleProfit = ({ proceedsKurus, costKurus }: InvestmentSale): Kurus => proceedsKurus - costKurus;

/** Bir gündeki yatırımlar ve satışlar: o gün henüz satılmamış parça yatırım olarak görünür. */
export function investmentsUntil(
  investments: readonly Investment[],
  sales: readonly InvestmentSale[],
  day: DateString
): { investments: Investment[]; sales: InvestmentSale[] } {
  const later = sales.filter(({ soldOn }) => soldOn > day);
  return {
    investments: later
      .reduce<Investment[]>((list, sale) => undoSale(list, sale), [...investments])
      .filter(({ purchasedAt }) => purchasedAt <= day),
    sales: sales.filter(({ soldOn }) => soldOn <= day),
  };
}
