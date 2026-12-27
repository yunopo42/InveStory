import type {
  Budget,
  BuildingLevel,
  BuildingState,
  BuildingType,
  Contribution,
  DateString,
  Goal,
  IslandPeriod,
  Kurus,
  SavingsTarget,
  SpendingBuildingType,
  TargetBuildingType,
  UpcomingPayment,
  VillageState,
} from '@/shared/types';

import { accountBalances, accountsAsOf, type AccountRecords } from './accounts';
import { LUMP_SUM_CATEGORIES, SPENT_PERCENTS_FOR_DROPS, TARGET_PERCENTS_FOR_LEVELS } from './constants';
import { dragonState } from './dragon';
import { islandOf, openIslands, openSpendingBuildings, SPENDING_BUILDINGS } from './islands';
import { periodOf } from './period';
import { investmentsUntil } from './sales';
import { measuredSpending, spendingSummary, type SpendingSummary } from './spending';
import { periodFlow } from './summary';
import { savedAmounts, targetProgress } from './targets';

export interface VillageInput extends AccountRecords {
  budgets: readonly Budget[];
  goals: readonly Goal[];
  contributions: readonly Contribution[];
  targets: readonly SavingsTarget[];
  payments: readonly UpcomingPayment[];
  islands: readonly IslandPeriod[];
  /** Dönemin başladığı gün, 1-31. */
  startDay: number;
  /** Köyün hangi güne göre hesaplanacağı. Sonraki kayıtlar sayılmaz, geçmiş dönemler böyle bulunur. */
  today: DateString;
}

/** Hedefe yaklaştıkça 1. seviyeden yukarı çıkar. Yüzde yoksa ölçülecek bir hedef de yoktur. */
function climb(percent: number | null): BuildingLevel {
  const passed = TARGET_PERCENTS_FOR_LEVELS.filter((step) => (percent ?? 0) >= step).length;
  return (1 + passed) as BuildingLevel;
}

/** Harcama arttıkça 5. seviyeden aşağı iner. Bütçe yoksa ölçülemez, 1. seviye döner. */
export function spendingLevel(
  type: SpendingBuildingType,
  summary: SpendingSummary
): BuildingLevel {
  const { spent, limit } = measuredSpending(summary);
  if (limit === null || spent > limit) return 1;
  if (spent === 0 || LUMP_SUM_CATEGORIES.includes(type)) return 5;
  // Bölme yerine çarpma: tam sınırda yuvarlama hatası olmaz.
  const drops = SPENT_PERCENTS_FOR_DROPS.filter((step) => spent * 100 >= limit * step);
  return (5 - drops.length) as BuildingLevel;
}

function spentPercent(summary: SpendingSummary): number | null {
  const { spent, limit } = measuredSpending(summary);
  if (limit === null) return null;
  if (spent === 0) return 0;
  return limit === 0 ? 100 : Math.floor((spent * 100) / limit);
}

/** Gelirin dönemin bütçesini, bütçe yoksa giderini karşılama oranı. */
function coveredPercent(incomeKurus: Kurus, neededKurus: Kurus): number {
  if (incomeKurus === 0) return 0;
  return neededKurus <= 0 ? 100 : Math.min(100, Math.floor((incomeKurus * 100) / neededKurus));
}

/** Hesaplar ve kayıtlar, verilen günden sonrası hiç yaşanmamış gibi. Yaklaşan ödemenin ödendiği günü motor kendisi karşılaştırır. */
export function recordsUntil<
  T extends AccountRecords & { contributions: readonly Contribution[] },
>(records: T, today: DateString): T {
  return {
    ...records,
    accounts: accountsAsOf(records, today),
    transactions: records.transactions.filter((item) => item.date <= today),
    transfers: records.transfers.filter((item) => item.date <= today),
    ...investmentsUntil(records.investments, records.sales, today),
    contributions: records.contributions.filter((item) => item.date <= today),
  };
}

/**
 * Motorun ana fonksiyonu: kayıtlardan köyün bir gündeki durumunu hesaplar. Seviye hiçbir yerde
 * saklanmaz; harcama binaları ve çiftlik yeni dönemde bu yüzden kendiliğinden baştan başlar.
 */
export function calculateVillage(input: VillageInput): VillageState {
  const { transactions, budgets, goals, contributions, targets, payments, islands, startDay, today, ...rest } =
    recordsUntil(input, input.today);
  const records: AccountRecords = { transactions, ...rest };
  const period = periodOf(today, startDay);
  const flow = periodFlow(transactions, period, startDay);
  const saved = savedAmounts(records);
  const open = openIslands(islands, today);
  const spendingTypes = openSpendingBuildings(open);
  const spendingRecords = { transactions, budgets, payments, contributions };

  const summaries = SPENDING_BUILDINGS.map(
    (type) => [type, spendingSummary(type, spendingRecords, period, startDay)] as const
  );
  const spending = Object.fromEntries(
    summaries.map(([type, summary]): [string, BuildingState] => [
      type,
      {
        type,
        level: spendingLevel(type, summary),
        status: summary.status,
        percent: spentPercent(summary),
        stars: 0,
      },
    ])
  ) as Record<SpendingBuildingType, BuildingState>;

  const measured = (type: BuildingType, percent: number | null, stars = 0): BuildingState => ({
    type,
    level: climb(percent),
    status: 'on-track',
    percent,
    stars,
  });
  const towardsTarget = (type: TargetBuildingType) => {
    const { percent, stars } = targetProgress(type, targets, saved[type], today);
    return measured(type, percent, stars);
  };
  const bank = towardsTarget('bank');
  const investment = towardsTarget('investment');
  const treasury =
    bank.percent === null && investment.percent === null
      ? null
      : Math.floor(((bank.percent ?? 0) + (investment.percent ?? 0)) / 2);

  const other = spendingSummary('other', spendingRecords, period, startDay);
  // Kapalı adanın bütçesi planın parçası değildir. Önceden ayrılmış para da bu dönemin gelirinden istenmez.
  const planned = [
    other,
    ...summaries.filter(([type]) => spendingTypes.includes(type)).map(([, summary]) => summary),
  ].reduce((sum, summary) => sum + (measuredSpending(summary).limit ?? 0), 0);

  const others: Omit<Record<BuildingType, BuildingState>, 'castle' | 'post'> = {
    bank,
    investment,
    treasury: measured('treasury', treasury),
    farm: measured('farm', coveredPercent(flow.incomeKurus, planned || flow.expenseKurus)),
    ...spending,
  };
  // Bütçesi konmamış bina ölçülmediği, kapalı ada da hayatın parçası olmadığı için ortalamaya girmez.
  const levels = Object.values(others)
    .filter(({ type, status }) => status !== 'no-budget' && open.includes(islandOf(type)))
    .map(({ level }) => level);
  const average = Math.floor(levels.reduce<number>((sum, item) => sum + item, 0) / levels.length);
  const buildings: VillageState['buildings'] = {
    castle: { type: 'castle', level: average as BuildingLevel, status: 'on-track', percent: null, stars: 0 },
    post: { type: 'post', level: 1, status: 'on-track', percent: null, stars: 0 },
    ...others,
  };

  return {
    islands: open,
    buildings,
    dragon: dragonState({
      goals,
      contributions,
      buildings,
      spendingTypes,
      flow,
      cashKurus: accountBalances(records).reduce((sum, item) => sum + item.balanceKurus, 0),
      period,
      startDay,
      today,
    }),
  };
}
