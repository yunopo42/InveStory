import type {
  Budget,
  BudgetStatus,
  Kurus,
  MonthString,
  Transaction,
  TransactionCategory,
} from '@/shared/types';

import { NEAR_LIMIT_PERCENT } from './constants';
import { isInMonth } from './month';

export interface SpendingSummary {
  spentKurus: Kurus;
  /** `null` ise bütçe konmamıştır, ekran "bütçe belirle" uyarısı gösterir. */
  budgetKurus: Kurus | null;
  /** Bütçeden kalan. Bütçe yoksa ya da aşıldıysa 0. */
  savedKurus: Kurus;
  /** Bütçeyi aşan tutar. Bütçe yoksa ya da aşılmadıysa 0. */
  overBudgetKurus: Kurus;
  status: BudgetStatus;
}

function statusFor(spent: Kurus, limit: Kurus | null): BudgetStatus {
  if (limit === null) return 'no-budget';
  if (spent > limit) return 'over-limit';
  // Bölme yerine çarpma: sıfıra bölme ve yuvarlama hatası olmaz.
  return spent > 0 && spent * 100 >= limit * NEAR_LIMIT_PERCENT ? 'near-limit' : 'on-track';
}

/** Bir kategorinin verilen aydaki harcaması ve bütçe durumu. */
export function spendingSummary(
  category: TransactionCategory,
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  month: MonthString
): SpendingSummary {
  const spentKurus = transactions.reduce(
    (sum, item) =>
      item.type === 'expense' && item.category === category && isInMonth(item.date, month)
        ? sum + item.amountKurus
        : sum,
    0
  );
  const budgetKurus =
    budgets.find((item) => item.category === category && item.month === month)?.limitKurus ?? null;
  const remaining = budgetKurus === null ? 0 : budgetKurus - spentKurus;
  return {
    spentKurus,
    budgetKurus,
    savedKurus: Math.max(0, remaining),
    overBudgetKurus: Math.max(0, -remaining),
    status: statusFor(spentKurus, budgetKurus),
  };
}

/** Kategorinin bütçe konmuş ve bütçe içinde bitmiş ay sayısı. İçinde bulunulan ay sayılmaz. */
export function goodMonths(
  category: TransactionCategory,
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  month: MonthString
): number {
  const months = new Set(
    budgets.filter((item) => item.category === category && item.month < month).map((item) => item.month)
  );
  return [...months].filter(
    (item) => spendingSummary(category, transactions, budgets, item).overBudgetKurus === 0
  ).length;
}
