import type { Budget, Kurus, MonthString, Transaction, TransactionCategory } from '@/shared/types';

import { spendingSummary } from './spending';

export interface SavingsTransfer {
  from: TransactionCategory;
  to: TransactionCategory | 'investment';
  amountKurus: Kurus;
  month: MonthString;
}

/**
 * Tasarrufu aktarır ve yeni bütçe listesini döner; verilen listeyi değiştirmez.
 * Verenin bütçesi azalır, alan kategorinin bütçesi (imar izni) artar.
 * Yatırıma aktarmada yalnızca verenin bütçesi azalır, `Investment` kaydını çağıran oluşturur.
 * Aktarma kurallara uymuyorsa `RangeError` fırlatır.
 */
export function transferSavings(
  budgets: readonly Budget[],
  transactions: readonly Transaction[],
  { from, to, amountKurus, month }: SavingsTransfer
): Budget[] {
  if (!Number.isSafeInteger(amountKurus) || amountKurus <= 0) {
    throw new RangeError('Aktarılan tutar pozitif bir tam sayı olmalı.');
  }
  if (amountKurus > spendingSummary(from, transactions, budgets, month).savedKurus) {
    throw new RangeError('Aktarılan tutar kategorinin tasarrufundan fazla olamaz.');
  }
  if (
    to !== 'investment' &&
    spendingSummary(to, transactions, budgets, month).overBudgetKurus === 0
  ) {
    throw new RangeError('Tasarruf yalnızca bütçesini aşmış bir kategoriye aktarılabilir.');
  }

  const giver = budgets.find((item) => item.category === from && item.month === month);
  const receiver = budgets.find((item) => item.category === to && item.month === month);
  return budgets.map((item) => {
    if (item === giver) return { ...item, limitKurus: item.limitKurus - amountKurus };
    if (item === receiver) return { ...item, limitKurus: item.limitKurus + amountKurus };
    return item;
  });
}
