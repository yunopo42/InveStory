import { formatDate, parseDate } from '@/shared/format/date';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type { DateString, Goal, GoalStructure } from '@/shared/types';

export interface GoalValues {
  title: string;
  target: string;
  /** Boş bırakılabilir. */
  dueDate: string;
  structure: GoalStructure;
}

export type GoalErrors = Partial<Record<keyof GoalValues, string>>;

export function goalValues(goal?: Goal): GoalValues {
  return {
    title: goal?.title ?? '',
    target: goal ? toAmountInput(goal.targetKurus) : '',
    dueDate: goal?.dueDate ? formatDate(goal.dueDate) : '',
    structure: goal?.structure ?? 'ship',
  };
}

/** `previous`: düzenlenen hedef. Tarihi değişmediyse geçmişte kalmış olabilir. */
export function readGoal(
  values: GoalValues,
  today: DateString,
  previous?: Goal
): { ok: true; goal: Omit<Goal, 'id'> } | { ok: false; errors: GoalErrors } {
  const title = values.title.trim();
  const target = readAmount(values.target);
  const typedDate = values.dueDate.trim();
  const dueDate = typedDate === '' ? undefined : parseDate(typedDate);

  const errors: GoalErrors = {};
  if (title === '') errors.title = 'Hedefine bir ad ver.';
  if (target.error !== undefined) errors.target = target.error;
  if (dueDate === null) errors.dueDate = 'Tarihi gün.ay.yıl olarak yaz, örneğin 01.07.2027.';
  else if (dueDate !== undefined && dueDate < today && dueDate !== previous?.dueDate) {
    errors.dueDate = 'Bitiş tarihi geçmişte olamaz.';
  }

  if (target.kurus === null || dueDate === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    goal: {
      title,
      targetKurus: target.kurus,
      ...(dueDate !== undefined && { dueDate }),
      structure: values.structure,
    },
  };
}
