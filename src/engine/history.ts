import type { DateString, Kurus, PeriodKey, TargetBuildingType, VillageState } from '@/shared/types';

import { dayBefore, periodEnd, periodOf, periodStart } from './period';
import { openSpendingBuildings } from './islands';
import { spendingSummary } from './spending';
import { periodFlow, type PeriodFlow } from './summary';
import { savedAmounts } from './targets';
import { calculateVillage, recordsUntil, type VillageInput } from './village';

export interface PeriodReport extends PeriodFlow {
  period: PeriodKey;
  start: DateString;
  end: DateString;
  /** Köyün dönem sonundaki, dönem sürüyorsa bugünkü hâli. */
  village: VillageState;
  /** Dönem sonunda bankada ve yatırımda duran para. */
  saved: Record<TargetBuildingType, Kurus>;
  /** Dönem içindeki değişim. Eksi olabilir. */
  change: Record<TargetBuildingType, Kurus>;
  /** Açık adalarda bütçesi olan bina sayısı ve bunlardan bütçesi aşılmayanlar. */
  budgets: { total: number; kept: number };
}

/** Bir dönemin özeti. Saklanmış bir rapor değildir, kayıtlardan yeniden hesaplanır. */
export function periodReport(input: VillageInput, period: PeriodKey): PeriodReport {
  const { startDay } = input;
  const start = periodStart(period, startDay);
  const end = periodEnd(period, startDay);
  const today = end < input.today ? end : input.today;

  const saved = savedAmounts(recordsUntil(input, today));
  const before = savedAmounts(recordsUntil(input, dayBefore(start)));
  const village = calculateVillage({ ...input, today });
  const budgets = openSpendingBuildings(village.islands)
    .map((type) => spendingSummary(type, input, period, startDay))
    .filter(({ budgetKurus }) => budgetKurus !== null);

  return {
    ...periodFlow(input.transactions, period, startDay),
    period,
    start,
    end,
    village,
    saved,
    change: { bank: saved.bank - before.bank, investment: saved.investment - before.investment },
    budgets: {
      total: budgets.length,
      kept: budgets.filter(({ overBudgetKurus }) => overBudgetKurus === 0).length,
    },
  };
}

/** Kaydı olan dönemler, yeniden eskiye. İçinde bulunulan dönem dahil değildir. */
export function pastPeriods(input: VillageInput): PeriodKey[] {
  const { transactions, transfers, contributions, investments, sales, startDay, today } = input;
  const dates = [
    ...[...transactions, ...transfers, ...contributions].map(({ date }) => date),
    // Uygulamadan önce alınmış yatırımın tarihi, takip edilen bir dönem sayılmaz.
    ...investments.filter(({ accountId }) => accountId !== undefined).map((item) => item.purchasedAt),
    ...sales.map(({ soldOn }) => soldOn),
  ];
  const current = periodOf(today, startDay);
  return [...new Set(dates.map((date) => periodOf(date, startDay)))]
    .filter((period) => period < current)
    .sort()
    .reverse();
}
