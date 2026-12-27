import type {
  Budget,
  BudgetStatus,
  Kurus,
  PeriodKey,
  Transaction,
  TransactionCategory,
} from '@/shared/types';

import { LUMP_SUM_CATEGORIES, NEAR_LIMIT_PERCENT } from './constants';
import { preparedFor, type PreparedRecords } from './payments';
import { isInPeriod } from './period';

export interface SpendingRecords extends PreparedRecords {
  transactions: readonly Transaction[];
  budgets: readonly Budget[];
}

export interface SpendingSummary {
  /** İadeler düşülmüş harcama. İade harcamadan fazlaysa 0. */
  spentKurus: Kurus;
  /** `null` ise bütçe konmamıştır, ekran "bütçe belirle" uyarısı gösterir. */
  budgetKurus: Kurus | null;
  /** Bütçenin, bu dönem ödenen yaklaşan ödeme için önceden ayrılmış kısmı. Yoksa 0. */
  preparedKurus: Kurus;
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

/** Kaydın gidere etkisi: gider artı, iade eksi, gelir 0. */
export function expenseOf({ type, refund, amountKurus }: Transaction): Kurus {
  if (type === 'income') return 0;
  return refund ? -amountKurus : amountKurus;
}

/** Kategorinin dönemdeki harcaması, iadeler düşülmüş. Geçen dönemin iadesi harcamayı eksiye indirmez. */
export function spentIn(
  category: TransactionCategory,
  transactions: readonly Transaction[],
  period: PeriodKey,
  startDay: number
): Kurus {
  const spent = transactions.reduce(
    (sum, item) =>
      item.category === category && isInPeriod(item.date, period, startDay) ? sum + expenseOf(item) : sum,
    0
  );
  return Math.max(0, spent);
}

/**
 * Binanın ölçüldüğü harcama ve bütçe: önceden ayrılmış para ikisinden de çıkar. 12.000 TL'lik hazırlıklı
 * kasko, 500 TL'lik bütçenin yanında hiç yokmuş gibi ölçülür.
 */
export function measuredSpending({
  spentKurus,
  budgetKurus,
  preparedKurus,
}: SpendingSummary): { spent: Kurus; limit: Kurus | null } {
  return {
    spent: Math.max(0, spentKurus - preparedKurus),
    limit: budgetKurus === null ? null : budgetKurus - preparedKurus,
  };
}

function statusFor(category: TransactionCategory, spent: Kurus, limit: Kurus | null): BudgetStatus {
  if (limit === null) return 'no-budget';
  if (spent > limit) return 'over-limit';
  // Kira dönemin başında bütçenin çoğunu alır; bu bir uyarı değildir.
  if (LUMP_SUM_CATEGORIES.includes(category)) return 'on-track';
  // Bölme yerine çarpma: sıfıra bölme ve yuvarlama hatası olmaz.
  return spent > 0 && spent * 100 >= limit * NEAR_LIMIT_PERCENT ? 'near-limit' : 'on-track';
}

/** Bir kategorinin verilen dönemdeki harcaması ve bütçe durumu. */
export function spendingSummary(
  category: TransactionCategory,
  records: SpendingRecords,
  period: PeriodKey,
  startDay: number
): SpendingSummary {
  const spentKurus = spentIn(category, records.transactions, period, startDay);
  const preparedKurus = preparedFor(category, records, period, startDay);
  const limitKurus = budgetFor(category, records.budgets, period)?.limitKurus ?? null;
  // Bütçesi olmayan binada hazırlıklı ödeme, o dönemin bütçesinin tamamıdır.
  const budgetKurus =
    limitKurus === null && preparedKurus === 0 ? null : (limitKurus ?? 0) + preparedKurus;
  const remaining = budgetKurus === null ? 0 : budgetKurus - spentKurus;
  const summary: SpendingSummary = {
    spentKurus,
    budgetKurus,
    preparedKurus,
    savedKurus: Math.max(0, remaining),
    overBudgetKurus: Math.max(0, -remaining),
    status: 'no-budget',
  };
  const { spent, limit } = measuredSpending(summary);
  return { ...summary, status: statusFor(category, spent, limit) };
}
