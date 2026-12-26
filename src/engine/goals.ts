import type { Contribution, DateString, Goal, Kurus } from '@/shared/types';

import { periodOf, periodsBetween } from './period';

export type GoalStage = 0 | 1 | 2 | 3 | 4;

export interface GoalProgress {
  savedKurus: Kurus;
  /** Hedefe kalan. Tamamlandıysa 0. */
  remainingKurus: Kurus;
  /** 0 ile 100 arası, aşağı yuvarlanır: 100 yalnızca hedef tamamlanınca görünür. */
  percent: number;
  /** Köydeki yapının inşaat aşaması: %0, 25, 50, 75, 100. */
  stage: GoalStage;
  done: boolean;
}

export function goalSaved(goalId: string, contributions: readonly Contribution[]): Kurus {
  return contributions.reduce(
    (sum, item) => (item.goalId === goalId ? sum + item.amountKurus : sum),
    0
  );
}

export function goalProgress(goal: Goal, contributions: readonly Contribution[]): GoalProgress {
  const savedKurus = goalSaved(goal.id, contributions);
  const remainingKurus = Math.max(0, goal.targetKurus - savedKurus);
  const done = goal.targetKurus > 0 && remainingKurus === 0;
  const percent =
    goal.targetKurus > 0
      ? Math.min(100, Math.max(0, Math.floor((savedKurus * 100) / goal.targetKurus)))
      : 0;

  return { savedKurus, remainingKurus, percent, stage: Math.floor(percent / 25) as GoalStage, done };
}

/** Bitiş tarihine yetişmek için dönemde ayrılması gereken. Tarih yoksa, geçtiyse ya da hedef dolduysa `null`. */
export function neededPerPeriod(
  { dueDate }: Goal,
  { remainingKurus, done }: GoalProgress,
  today: DateString,
  startDay: number
): Kurus | null {
  if (dueDate === undefined || dueDate < today || done) return null;
  // Bu dönem de sayılır: son dönem buysa kalanın tamamı bu dönem gerekir.
  const periods = periodsBetween(periodOf(today, startDay), periodOf(dueDate, startDay)) + 1;
  return Math.ceil(remainingKurus / periods);
}
