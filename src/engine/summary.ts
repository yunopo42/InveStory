import type {
  Contribution,
  Goal,
  Kurus,
  PeriodKey,
  Transaction,
  UpcomingPayment,
} from '@/shared/types';

import { accountBalances, type AccountRecords } from './accounts';
import { goalSaved } from './goals';
import { isInPeriod } from './period';
import { expenseOf } from './spending';

export interface PeriodFlow {
  incomeKurus: Kurus;
  /**
   * İadeler düşülmüştür; yalnızca iade gelen dönemde eksi olabilir. Yatırım alımı, transfer ve hedefe
   * ayrılan para dahil değildir.
   */
  expenseKurus: Kurus;
}

export function periodFlow(
  transactions: readonly Transaction[],
  period: PeriodKey,
  startDay: number
): PeriodFlow {
  let incomeKurus = 0;
  let expenseKurus = 0;
  for (const item of transactions) {
    if (!isInPeriod(item.date, period, startDay)) continue;
    if (item.type === 'income') incomeKurus += item.amountKurus;
    else expenseKurus += expenseOf(item);
  }
  return { incomeKurus, expenseKurus };
}

export interface MoneySummary extends PeriodFlow {
  /** Bütün hesapların toplamı. */
  cashKurus: Kurus;
  /** Hedeflere ve yaklaşan ödemelere ayrılmış toplam para. Hesaplarda durur. */
  allocatedKurus: Kurus;
  /** Hesaplardaki paradan ayrılmış olan çıkınca kalan. Eksi olabilir. */
  freeKurus: Kurus;
  investedKurus: Kurus;
  /** Kullanıcının girdiği bugünkü değer. */
  investmentValueKurus: Kurus;
  /** Satılmamış yatırımın kâr ya da zararı. Para girişi değildir. */
  unrealizedKurus: Kurus;
  netWorthKurus: Kurus;
}

export function moneySummary(
  records: AccountRecords & {
    goals: readonly Goal[];
    payments: readonly UpcomingPayment[];
    contributions: readonly Contribution[];
  },
  period: PeriodKey,
  startDay: number
): MoneySummary {
  const total = (amounts: readonly Kurus[]) => amounts.reduce((sum, item) => sum + item, 0);
  const cashKurus = total(accountBalances(records).map((item) => item.balanceKurus));
  // Silinen hedefe ayrılmış para serbest kalır. Ödenen ödemeninki de hesaptan zaten çıkmıştır.
  const purposes = [...records.goals, ...records.payments.filter(({ paidOn }) => paidOn === undefined)];
  const allocatedKurus = total(purposes.map(({ id }) => goalSaved(id, records.contributions)));
  const investedKurus = total(records.investments.map((item) => item.costKurus));
  const investmentValueKurus = total(records.investments.map((item) => item.currentValueKurus));
  return {
    ...periodFlow(records.transactions, period, startDay),
    cashKurus,
    allocatedKurus,
    freeKurus: cashKurus - allocatedKurus,
    investedKurus,
    investmentValueKurus,
    unrealizedKurus: investmentValueKurus - investedKurus,
    netWorthKurus: cashKurus + investmentValueKurus,
  };
}
