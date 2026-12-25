import type { Contribution, Goal, Kurus, MonthString, Transaction } from '@/shared/types';

import { accountBalances, type AccountRecords } from './accounts';
import { AVERAGE_EXPENSE_MONTHS } from './constants';
import { goalSaved } from './goals';
import { isInMonth } from './month';

export interface MonthlyFlow {
  incomeKurus: Kurus;
  /** Yatırım alımı, transfer ve hedefe ayrılan para dahil değildir. */
  expenseKurus: Kurus;
}

export function monthlyFlow(transactions: readonly Transaction[], month: MonthString): MonthlyFlow {
  let incomeKurus = 0;
  let expenseKurus = 0;
  for (const item of transactions) {
    if (!isInMonth(item.date, month)) continue;
    if (item.type === 'income') incomeKurus += item.amountKurus;
    else expenseKurus += item.amountKurus;
  }
  return { incomeKurus, expenseKurus };
}

/** Kaydı olan aylar, eskiden yeniye. */
export function recordedMonths(transactions: readonly Transaction[]): MonthString[] {
  return [...new Set(transactions.map((item) => item.date.slice(0, 7)))].sort();
}

/**
 * Son tamamlanmış ayların ortalama gideri. Tamamlanmış ayda gider yoksa bu ayın gideri.
 * Hiç gider yoksa 0.
 */
export function averageMonthlyExpense(
  transactions: readonly Transaction[],
  month: MonthString
): Kurus {
  const completed = recordedMonths(transactions)
    .filter((item) => item < month)
    .map((item) => monthlyFlow(transactions, item).expenseKurus)
    .filter((expense) => expense > 0)
    .slice(-AVERAGE_EXPENSE_MONTHS);
  if (completed.length === 0) return monthlyFlow(transactions, month).expenseKurus;
  return Math.round(completed.reduce((sum, item) => sum + item, 0) / completed.length);
}

export interface MoneySummary extends MonthlyFlow {
  /** Bütün hesapların toplamı. */
  cashKurus: Kurus;
  /** Hedeflere ayrılmış toplam para. Hesaplarda durur. */
  allocatedKurus: Kurus;
  /** Hesaplardaki paradan hedeflere ayrılan çıkınca kalan. Eksi olabilir. */
  freeKurus: Kurus;
  investedKurus: Kurus;
  /** Kullanıcının girdiği bugünkü değer. */
  investmentValueKurus: Kurus;
  /** Satılmamış yatırımın kâr ya da zararı. Para girişi değildir. */
  unrealizedKurus: Kurus;
  netWorthKurus: Kurus;
}

export function moneySummary(
  records: AccountRecords & { goals: readonly Goal[]; contributions: readonly Contribution[] },
  month: MonthString
): MoneySummary {
  const total = (amounts: readonly Kurus[]) => amounts.reduce((sum, item) => sum + item, 0);
  const cashKurus = total(accountBalances(records).map((item) => item.balanceKurus));
  // Silinen hedefe ayrılmış para serbest kalır.
  const allocatedKurus = total(records.goals.map((goal) => goalSaved(goal.id, records.contributions)));
  const investedKurus = total(records.investments.map((item) => item.costKurus));
  const investmentValueKurus = total(records.investments.map((item) => item.currentValueKurus));
  return {
    ...monthlyFlow(records.transactions, month),
    cashKurus,
    allocatedKurus,
    freeKurus: cashKurus - allocatedKurus,
    investedKurus,
    investmentValueKurus,
    unrealizedKurus: investmentValueKurus - investedKurus,
    netWorthKurus: cashKurus + investmentValueKurus,
  };
}
