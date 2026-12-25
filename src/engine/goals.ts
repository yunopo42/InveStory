import type { Contribution, DateString, Goal, Kurus } from '@/shared/types';

import { monthsBetween } from './month';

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
  /** Bitiş tarihine yetişmek için ayda ayrılması gereken. Tarih yoksa ya da geçtiyse `null`. */
  monthlyKurus: Kurus | null;
}

export function goalSaved(goalId: string, contributions: readonly Contribution[]): Kurus {
  return contributions.reduce(
    (sum, item) => (item.goalId === goalId ? sum + item.amountKurus : sum),
    0
  );
}

export function goalProgress(
  goal: Goal,
  contributions: readonly Contribution[],
  today: DateString
): GoalProgress {
  const savedKurus = goalSaved(goal.id, contributions);
  const remainingKurus = Math.max(0, goal.targetKurus - savedKurus);
  const done = goal.targetKurus > 0 && remainingKurus === 0;
  const percent =
    goal.targetKurus > 0
      ? Math.min(100, Math.max(0, Math.floor((savedKurus * 100) / goal.targetKurus)))
      : 0;

  let monthlyKurus: Kurus | null = null;
  if (goal.dueDate !== undefined && goal.dueDate >= today && !done) {
    // Bu ay da sayılır: son ay bu aysa kalanın tamamı bu ay gerekir.
    const months = monthsBetween(today.slice(0, 7), goal.dueDate.slice(0, 7)) + 1;
    monthlyKurus = Math.ceil(remainingKurus / months);
  }
  return {
    savedKurus,
    remainingKurus,
    percent,
    stage: Math.floor(percent / 25) as GoalStage,
    done,
    monthlyKurus,
  };
}
