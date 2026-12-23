import type {
  BuildingLevel,
  BuildingState,
  Goal,
  Investment,
  Kurus,
  MonthString,
  Transaction,
} from '@/shared/types';

import { BANK_LEVEL_PERCENTS } from './constants';
import { isInMonth } from './month';

export interface BankSummary {
  /** Bu ayın para girişi. */
  incomeKurus: Kurus;
  /** Bu ayın para çıkışı. Yatırım alımı dahil değildir. */
  expenseKurus: Kurus;
  /** Net birikimden yatırıma giden para düşülünce kalan. Eksi olabilir. */
  totalMoneyKurus: Kurus;
}

function sumByType(transactions: readonly Transaction[], type: Transaction['type']): Kurus {
  return transactions.reduce((sum, item) => (item.type === type ? sum + item.amountKurus : sum), 0);
}

export function totalInvested(investments: readonly Investment[]): Kurus {
  return investments.reduce((sum, item) => sum + item.costKurus, 0);
}

/** Gelirler eksi giderler. Eksi olabilir. */
export function netSavings(transactions: readonly Transaction[]): Kurus {
  return sumByType(transactions, 'income') - sumByType(transactions, 'expense');
}

export function bankSummary(
  transactions: readonly Transaction[],
  investments: readonly Investment[],
  month: MonthString
): BankSummary {
  const monthly = transactions.filter((item) => isInMonth(item.date, month));
  return {
    incomeKurus: sumByType(monthly, 'income'),
    expenseKurus: sumByType(monthly, 'expense'),
    totalMoneyKurus: netSavings(transactions) - totalInvested(investments),
  };
}

function levelForSavings(savings: Kurus, goals: readonly Goal[]): BuildingLevel {
  const target = goals.reduce((sum, goal) => sum + goal.targetKurus, 0);
  if (target <= 0) return 1;
  // Bölme yerine çarpma: sıfıra bölme ve yuvarlama hatası olmaz.
  return BANK_LEVEL_PERCENTS.find(({ percent }) => savings * 100 >= target * percent)?.level ?? 1;
}

/** Kazanılan seviye, hedefler büyüse ya da silinse bile düşmez. */
export function bankBuilding(
  transactions: readonly Transaction[],
  goals: readonly Goal[],
  previousLevel: BuildingLevel = 1
): BuildingState {
  const savings = netSavings(transactions);
  const level = levelForSavings(savings, goals);
  return {
    type: 'bank',
    level: level > previousLevel ? level : previousLevel,
    condition: savings < 0 ? 'neglected' : 'good',
  };
}
