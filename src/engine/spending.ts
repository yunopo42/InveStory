import type {
  Budget,
  BuildingLevel,
  BuildingState,
  Kurus,
  MonthString,
  Transaction,
  TransactionCategory,
} from '@/shared/types';

import { KURUS_PER_FLOOR, MAX_LEVEL } from './constants';
import { isInMonth } from './month';

export type SpendingBuildingType = Exclude<TransactionCategory, 'other'>;

export interface SpendingSummary {
  spentKurus: Kurus;
  /** `null` ise bütçe konmamıştır, ekran "bütçe belirle" uyarısı gösterir. */
  budgetKurus: Kurus | null;
  /** Bütçeden kalan. Bütçe yoksa ya da aşıldıysa 0. */
  savedKurus: Kurus;
  /** Bütçeyi aşan tutar. Bütçe yoksa ya da aşılmadıysa 0. */
  overBudgetKurus: Kurus;
  /** Çizilen en fazla kattan sonrası, "+2 kat" etiketi için. */
  extraFloors: number;
}

function floorsFor(spent: Kurus): number {
  return Math.max(1, Math.ceil(spent / KURUS_PER_FLOOR));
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
    extraFloors: Math.max(0, floorsFor(spentKurus) - MAX_LEVEL),
  };
}

/** Yalnızca verilen aya bakar, bu yüzden her ay 1. kattan başlar. */
export function spendingBuilding(
  type: SpendingBuildingType,
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  month: MonthString
): BuildingState {
  const { spentKurus, overBudgetKurus } = spendingSummary(type, transactions, budgets, month);
  return {
    type,
    level: Math.min(floorsFor(spentKurus), MAX_LEVEL) as BuildingLevel,
    condition: overBudgetKurus > 0 ? 'neglected' : 'good',
  };
}
