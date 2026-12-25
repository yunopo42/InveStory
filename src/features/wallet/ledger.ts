import { isInMonth } from '@/engine';
import type {
  DateString,
  Kurus,
  MonthString,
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

/** Ayın işlemleri, en yeni gün üstte. Aynı günde son eklenen üstte durur. */
export function monthLedger(
  transactions: readonly Transaction[],
  transfers: readonly Transfer[],
  month: MonthString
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
  ].filter((item) => isInMonth(item.date, month));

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
  /** Ayın bütün giderindeki payı, 0-100. */
  percent: number;
}

/** Ayın harcaması olan kategorileri, çoktan aza. */
export function spendingByCategory(
  transactions: readonly Transaction[],
  month: MonthString
): CategorySpending[] {
  const totals = new Map<TransactionCategory, Kurus>();
  let all = 0;
  for (const { type, category, amountKurus, date } of transactions) {
    if (type !== 'expense' || !isInMonth(date, month)) continue;
    totals.set(category, (totals.get(category) ?? 0) + amountKurus);
    all += amountKurus;
  }
  return [...totals]
    .map(([category, spentKurus]) => ({
      category,
      spentKurus,
      percent: Math.round((spentKurus * 100) / all),
    }))
    .sort((a, b) => b.spentKurus - a.spentKurus);
}
