import type {
  BuildingState,
  BuildingType,
  Contribution,
  DateString,
  DragonState,
  Goal,
  Kurus,
  SpendingBuildingType,
} from '@/shared/types';

import { CELEBRATION_DAYS, EXCITEMENT_DAYS } from './constants';
import { goalProgress } from './goals';
import { isInMonth, isWithinDays } from './month';
import type { MonthlyFlow } from './summary';

export interface DragonInput {
  goals: readonly Goal[];
  contributions: readonly Contribution[];
  buildings: Record<BuildingType, BuildingState>;
  spendingTypes: readonly SpendingBuildingType[];
  flow: MonthlyFlow;
  cashKurus: Kurus;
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
  today,
}: DragonInput): DragonState {
  const deposits = contributions
    .filter((item) => item.amountKurus > 0 && goals.some(({ id }) => id === item.goalId))
    .sort((a, b) => b.date.localeCompare(a.date));

  const completed = goals.find(
    (goal) =>
      goalProgress(goal, contributions, today).done &&
      deposits.some((item) => item.goalId === goal.id && isWithinDays(item.date, today, CELEBRATION_DAYS))
  );
  if (completed) return { mood: 'celebrating', goalId: completed.id };

  if (cashKurus < 0) return { mood: 'tired' };

  const over = spendingTypes.find((type) => buildings[type].status === 'over-limit');
  if (over) return { mood: 'concerned', category: over };

  const recent = deposits.find((item) => isWithinDays(item.date, today, EXCITEMENT_DAYS));
  if (recent) return { mood: 'excited', goalId: recent.goalId };

  const month = today.slice(0, 7);
  const savedThisMonth = deposits.some((item) => isInMonth(item.date, month));
  if (savedThisMonth || flow.incomeKurus > flow.expenseKurus) return { mood: 'happy' };

  return { mood: 'calm' };
}
