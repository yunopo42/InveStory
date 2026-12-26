import type {
  BuildingState,
  BuildingType,
  Contribution,
  DateString,
  DragonState,
  Goal,
  Kurus,
  PeriodKey,
  SpendingBuildingType,
} from '@/shared/types';

import { CELEBRATION_DAYS, EXCITEMENT_DAYS } from './constants';
import { goalProgress } from './goals';
import { isInPeriod, isWithinDays } from './period';
import type { PeriodFlow } from './summary';

export interface DragonInput {
  goals: readonly Goal[];
  contributions: readonly Contribution[];
  buildings: Record<BuildingType, BuildingState>;
  spendingTypes: readonly SpendingBuildingType[];
  flow: PeriodFlow;
  cashKurus: Kurus;
  period: PeriodKey;
  startDay: number;
  today: DateString;
}

/**
 * Ejderhanın ruh hâli. Harcamanın kendisine tepki vermez: yalnızca kullanıcının koyduğu
 * sınırın aşılmasına, hesapların eksiye düşmesine ve hedeflerdeki ilerlemeye bakar.
 */
export function dragonState({
  goals,
  contributions,
  buildings,
  spendingTypes,
  flow,
  cashKurus,
  period,
  startDay,
  today,
}: DragonInput): DragonState {
  const deposits = contributions
    .filter((item) => item.amountKurus > 0 && goals.some(({ id }) => id === item.goalId))
    .sort((a, b) => b.date.localeCompare(a.date));

  const completed = goals.find(
    (goal) =>
      goalProgress(goal, contributions).done &&
      deposits.some((item) => item.goalId === goal.id && isWithinDays(item.date, today, CELEBRATION_DAYS))
  );
  if (completed) return { mood: 'celebrating', goalId: completed.id };

  if (cashKurus < 0) return { mood: 'tired' };

  const over = spendingTypes.find((type) => buildings[type].status === 'over-limit');
  if (over) return { mood: 'concerned', category: over };

  const recent = deposits.find((item) => isWithinDays(item.date, today, EXCITEMENT_DAYS));
  if (recent) return { mood: 'excited', goalId: recent.goalId };

  const savedThisPeriod = deposits.some((item) => isInPeriod(item.date, period, startDay));
  if (savedThisPeriod || flow.incomeKurus > flow.expenseKurus) return { mood: 'happy' };

  return { mood: 'calm' };
}
