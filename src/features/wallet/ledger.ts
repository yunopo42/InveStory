import { expenseOf, isInPeriod } from '@/engine';
import type {
  DateString,
  Kurus,
  PeriodKey,
  Transaction,
  TransactionCategory,
  Transfer,
} from '@/shared/types';

export type LedgerItem =
  | { kind: 'transaction'; id: string; date: DateString; transaction: Transaction }
  | { kind: 'transfer'; id: string; date: DateString; transfer: Transfer };

export interface LedgerDay {
  date: DateString;
  items: LedgerItem[];
}

/** Dönemin işlemleri, en yeni gün üstte. Aynı günde son eklenen üstte durur. */
export function periodLedger(
  transactions: readonly Transaction[],
  transfers: readonly Transfer[],
  period: PeriodKey,
  startDay: number
): LedgerDay[] {
  const items: LedgerItem[] = [
    ...transfers.map((transfer): LedgerItem => ({
      kind: 'transfer',
      id: transfer.id,
      date: transfer.date,
      transfer,
    })),
    ...transactions.map((transaction): LedgerItem => ({
      kind: 'transaction',
      id: transaction.id,
      date: transaction.date,
      transaction,
    })),
  ].filter((item) => isInPeriod(item.date, period, startDay));

  const days = new Map<DateString, LedgerItem[]>();
  for (const item of items.reverse()) {
    days.set(item.date, [...(days.get(item.date) ?? []), item]);
  }
  return [...days]
    .map(([date, dayItems]) => ({ date, items: dayItems }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface CategorySpending {
  category: TransactionCategory;
  spentKurus: Kurus;
  /** Dönemin bütün giderindeki payı, 0-100. */
  percent: number;
}

/** Dönemin harcaması olan kategorileri, çoktan aza. */
export function spendingByCategory(
  transactions: readonly Transaction[],
  period: PeriodKey,
  startDay: number
): CategorySpending[] {
  const totals = new Map<TransactionCategory, Kurus>();
  for (const item of transactions) {
    if (item.type !== 'expense' || !isInPeriod(item.date, period, startDay)) continue;
    totals.set(item.category, (totals.get(item.category) ?? 0) + expenseOf(item));
  }
  // İadesi harcamasından fazla olan kategori listede görünmez.
  const spent = [...totals].filter(([, amount]) => amount > 0);
  const all = spent.reduce((sum, [, amount]) => sum + amount, 0);
  return spent
    .map(([category, spentKurus]) => ({
      category,
      spentKurus,
      percent: Math.round((spentKurus * 100) / all),
    }))
    .sort((a, b) => b.spentKurus - a.spentKurus);
}
