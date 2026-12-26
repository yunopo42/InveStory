import { useState } from 'react';

import { goalProgress, neededPerPeriod } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { goalPicture } from '@/shared/finance/pictures';
import { newId } from '@/shared/format/id';
import { formatTl } from '@/shared/format/money';
import type { Goal } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { readContribution, type ContributionValues, type Errors } from './form-values';

interface ContributionFormProps {
  /** En az bir hedef olmalı. */
  goals: readonly Goal[];
  goalId?: string;
  onClose: () => void;
}

const directionOptions = [
  { value: 'add', label: 'Para ayır' },
  { value: 'take', label: 'Geri al' },
] as const;

export function ContributionForm({ goals, goalId, onClose }: ContributionFormProps) {
  const { today, startDay, records, summary, save } = useFinance();
  const [id] = useState(() => newId('con'));
  const [values, setValues] = useState<ContributionValues>({
    direction: 'add',
    amount: '',
    goalId: goalId ?? goals[0].id,
  });
  const [errors, setErrors] = useState<Errors<ContributionValues>>({});

  const goal = goals.find((item) => item.id === values.goalId) ?? goals[0];
  const progress = goalProgress(goal, records?.contributions ?? []);
  const perPeriodKurus = neededPerPeriod(goal, progress, today, startDay);

  const change = (next: Partial<ContributionValues>) => {
    setValues((current) => ({ ...current, ...next }));
    setErrors({});
  };

  const submit = async () => {
    const result = readContribution(values, progress.savedKurus, today);
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    await save('contributions', { id, ...result.record });
    return true;
  };

  return (
    <FormSheet
      title="Para ayır"
      picture={goalPicture(goal, records?.contributions ?? [])}
      onSubmit={submit}
      onClose={onClose}>
      <ThemedText type="small" themeColor="textSecondary">
        {`Ayırdığın para harcanmış sayılmaz, hesabında durur. Ayrılmamış paran: ${formatTl(summary?.freeKurus ?? 0)}.`}
      </ThemedText>
      {goals.length > 1 && (
        <ChipPicker
          label="Hedef"
          options={goals.map((item) => ({ value: item.id, label: item.title }))}
          selected={goal.id}
          onSelect={(value) => change({ goalId: value })}
        />
      )}
      {progress.savedKurus > 0 && (
        <ChipPicker
          label="İşlem"
          options={directionOptions}
          selected={values.direction}
          onSelect={(direction) => change({ direction })}
        />
      )}
      <AmountField
        main
        label="Tutar (TL)"
        value={values.amount}
        onChangeText={(amount) => change({ amount })}
        error={errors.amount}
        hint={
          perPeriodKurus === null
            ? `${goal.title}: ${formatTl(progress.savedKurus)} birikti, ${formatTl(progress.remainingKurus)} kaldı.`
            : `${goal.title}: zamanında yetişmek için her dönem ${formatTl(perPeriodKurus)} gerekiyor.`
        }
      />
    </FormSheet>
  );
}
