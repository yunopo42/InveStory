import type { Budget, Kurus, PeriodKey, TransactionCategory } from '@/shared/types';

import { budgetFor, spendingSummary, withBudget, type SpendingRecords } from './spending';

export interface SavingsTransfer {
  from: TransactionCategory;
  to: TransactionCategory | 'investment';
  amountKurus: Kurus;
  period: PeriodKey;
}

/**
 * Tasarrufu aktarır ve yeni bütçe listesini döner; verilen listeyi değiştirmez.
 * Verenin bütçesi azalır, alan kategorinin bütçesi (imar izni) artar.
 * Yatırıma aktarmada yalnızca verenin bütçesi azalır, `Investment` kaydını çağıran oluşturur.
 * Aktarma kurallara uymuyorsa `RangeError` fırlatır.
 */
export function transferSavings(
  records: SpendingRecords,
  { from, to, amountKurus, period }: SavingsTransfer,
  startDay: number
): Budget[] {
  if (!Number.isSafeInteger(amountKurus) || amountKurus <= 0) {
    throw new RangeError('Aktarılan tutar pozitif bir tam sayı olmalı.');
  }
  if (amountKurus > spendingSummary(from, records, period, startDay).savedKurus) {
    throw new RangeError('Aktarılan tutar kategorinin tasarrufundan fazla olamaz.');
  }
  if (
    to !== 'investment' &&
    spendingSummary(to, records, period, startDay).overBudgetKurus === 0
  ) {
    throw new RangeError('Tasarruf yalnızca bütçesini aşmış bir kategoriye aktarılabilir.');
  }

  const change = (list: readonly Budget[], category: TransactionCategory, by: Kurus): Budget[] => {
    const current = budgetFor(category, list, period);
    return current ? withBudget(list, category, period, current.limitKurus + by) : [...list];
  };
  const given = change(records.budgets, from, -amountKurus);
  return to === 'investment' ? given : change(given, to, amountKurus);
}
