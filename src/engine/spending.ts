import type {
  Budget,
  BudgetStatus,
  Kurus,
  PeriodKey,
  Transaction,
  TransactionCategory,
} from '@/shared/types';

import { NEAR_LIMIT_PERCENT } from './constants';
import { isInPeriod } from './period';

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

/** Kategorinin dönemdeki bütçesi. O dönem için yazılmadıysa en son yazılan sürer. */
export function budgetFor(
  category: TransactionCategory,
  budgets: readonly Budget[],
  period: PeriodKey
): Budget | null {
  let latest: Budget | null = null;
  for (const item of budgets) {
    if (item.category !== category || item.month > period) continue;
    if (latest === null || item.month >= latest.month) latest = item;
  }
  return latest?.ended ? null : latest;
}

/**
 * Kategorinin sınırını verilen dönemden başlayarak değiştirir; `null` ise kaldırır. Önceki dönemlerin
 * bütçesi olduğu gibi kalır.
 */
export function withBudget(
  budgets: readonly Budget[],
  category: TransactionCategory,
  period: PeriodKey,
  limitKurus: Kurus | null
): Budget[] {
  const others = budgets.filter((item) => item.category !== category || item.month !== period);
  const inherited = budgetFor(category, others, period)?.limitKurus ?? null;
  if (inherited === limitKurus) return others;
  const id = `bud-${period}-${category}`;
  const entry = { id, category, month: period, limitKurus: limitKurus ?? inherited ?? 0 };
  return [...others, limitKurus === null ? { ...entry, ended: true } : entry];
}

function statusFor(category: TransactionCategory, spent: Kurus, limit: Kurus | null): BudgetStatus {
  if (limit === null) return 'no-budget';
  if (spent > limit) return 'over-limit';
  // Kira dönemin başında bütçenin çoğunu alır; bu bir uyarı değildir.
  if (category === 'housing') return 'on-track';
  // Bölme yerine çarpma: sıfıra bölme ve yuvarlama hatası olmaz.
  return spent > 0 && spent * 100 >= limit * NEAR_LIMIT_PERCENT ? 'near-limit' : 'on-track';
}

/** Bir kategorinin verilen dönemdeki harcaması ve bütçe durumu. */
export function spendingSummary(
  category: TransactionCategory,
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  period: PeriodKey,
  startDay: number
): SpendingSummary {
  const spentKurus = transactions.reduce(
    (sum, item) =>
      item.type === 'expense' && item.category === category && isInPeriod(item.date, period, startDay)
        ? sum + item.amountKurus
        : sum,
    0
  );
  const budgetKurus = budgetFor(category, budgets, period)?.limitKurus ?? null;
  const remaining = budgetKurus === null ? 0 : budgetKurus - spentKurus;
  return {
    spentKurus,
    budgetKurus,
    savedKurus: Math.max(0, remaining),
    overBudgetKurus: Math.max(0, -remaining),
    status: statusFor(category, spentKurus, budgetKurus),
  };
}
