import type {
  Budget,
  BuildingLevel,
  BuildingState,
  BuildingType,
  Contribution,
  Goal,
  SpendingBuildingType,
  Timestamp,
  VillageState,
} from '@/shared/types';

import { accountBalances, type AccountRecords } from './accounts';
import {
  CUSHION_MONTHS_FOR_LEVELS,
  GOOD_MONTHS_FOR_LEVELS,
  HABIT_MONTHS_FOR_LEVELS,
  INVESTMENT_KINDS_FOR_LEVELS,
} from './constants';
import { dragonState } from './dragon';
import { dayOf } from './month';
import { goodMonths, spendingSummary } from './spending';
import { averageMonthlyExpense, monthlyFlow, recordedMonths } from './summary';

export interface VillageInput extends AccountRecords {
  budgets: readonly Budget[];
  goals: readonly Goal[];
  contributions: readonly Contribution[];
  /** Daha önce kaydedilmiş köy yoksa `null`. */
  previousVillage: VillageState | null;
  now: Timestamp;
}

type Step = Pick<BuildingState, 'level' | 'next'>;

/** Ölçü eşiklere ulaştıkça 1. seviyeden yukarı çıkar. */
function climb(current: number, targets: readonly number[], firstLevel = 1): Step {
  const passed = targets.filter((target) => current >= target).length;
  return {
    level: (firstLevel + passed) as BuildingLevel,
    next: passed < targets.length ? { current, target: targets[passed] } : null,
  };
}

export const SPENDING_BUILDINGS: readonly SpendingBuildingType[] = [
  'market',
  'restaurant',
  'housing',
  'transport',
  'education',
  'entertainment',
];

/** Motorun ana fonksiyonu: kayıtlardan köyün yeni durumunu hesaplar. */
export function calculateVillage(input: VillageInput): VillageState {
  const { transactions, budgets, investments, goals, contributions, previousVillage, now } = input;
  const today = dayOf(now);
  const month = today.slice(0, 7);
  const flow = monthlyFlow(transactions, month);

  /** Kazanılan seviye geri düşmez: kayıt düzeltilince ya da kötü bir ayda bina küçülmez. */
  const keep = (type: BuildingType, { level, next }: Step, status: BuildingState['status']): BuildingState => {
    const earned = previousVillage?.buildings[type]?.level ?? 1;
    return level >= earned ? { type, level, status, next } : { type, level: earned, status, next: null };
  };

  const spending = (type: SpendingBuildingType): BuildingState => {
    const hasBudget = budgets.some((item) => item.category === type);
    const step: Step = hasBudget
      ? climb(goodMonths(type, transactions, budgets, month), GOOD_MONTHS_FOR_LEVELS, 2)
      : { level: 1, next: null };
    return keep(type, step, spendingSummary(type, transactions, budgets, month).status);
  };

  const balances = accountBalances(input);
  const total = (items: typeof balances) => items.reduce((sum, item) => sum + item.balanceKurus, 0);
  const averageExpense = averageMonthlyExpense(transactions, month);
  const cushion = total(balances.filter(({ account }) => account.kind !== 'investment'));
  // Ekranda da gösterildiği için aşağı yuvarlanır: 2,99 ay "3 ay" görünüp seviye vermemezlik etmesin.
  const cushionMonths =
    averageExpense > 0 ? Math.max(0, Math.floor((cushion * 10) / averageExpense) / 10) : 0;

  const months = recordedMonths(transactions);
  const incomeMonths = months.filter(
    (item) => item <= month && monthlyFlow(transactions, item).incomeKurus > 0
  ).length;
  const positiveMonths = months.filter((item) => {
    const { incomeKurus, expenseKurus } = monthlyFlow(transactions, item);
    return item < month && incomeKurus > expenseKurus;
  }).length;
  const kinds = new Set(investments.map((item) => item.kind)).size;

  const others: Omit<Record<BuildingType, BuildingState>, 'castle'> = {
    bank: keep('bank', climb(cushionMonths, CUSHION_MONTHS_FOR_LEVELS), 'on-track'),
    treasury: keep('treasury', climb(positiveMonths, HABIT_MONTHS_FOR_LEVELS), 'on-track'),
    investment: keep('investment', climb(kinds, INVESTMENT_KINDS_FOR_LEVELS), 'on-track'),
    farm: keep('farm', climb(incomeMonths, HABIT_MONTHS_FOR_LEVELS), 'on-track'),
    market: spending('market'),
    restaurant: spending('restaurant'),
    housing: spending('housing'),
    transport: spending('transport'),
    education: spending('education'),
    entertainment: spending('entertainment'),
  };
  const levels = Object.values(others).map((item) => item.level);
  const average = Math.floor(levels.reduce<number>((sum, item) => sum + item, 0) / levels.length);
  const buildings = {
    castle: keep('castle', { level: average as BuildingLevel, next: null }, 'on-track'),
    ...others,
  };

  return {
    buildings,
    dragon: dragonState({
      goals,
      contributions,
      buildings,
      spendingTypes: SPENDING_BUILDINGS,
      flow,
      cashKurus: total(balances),
      today,
    }),
    updatedAt: now,
  };
}
