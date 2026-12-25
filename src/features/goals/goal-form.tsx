import { useState } from 'react';

import { goalPictures } from '@/assets/images/places/manifest';
import { structureNames } from '@/shared/finance/building-info';
import { useFinance } from '@/shared/finance/finance-provider';
import { newId } from '@/shared/format/id';
import type { Goal } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';

import { goalValues, readGoal, type GoalErrors, type GoalValues } from './goal-values';

/** Seçenekler, yapının tamamlanmış hâlini gösterir. */
const structureOptions = (['ship', 'tower', 'statue'] as const).map((value) => ({
  value,
  label: structureNames[value],
  picture: goalPictures[value][4],
}));

export function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { today, records, save, remove } = useFinance();
  const [id] = useState(() => goal?.id ?? newId('goal'));
  const [values, setValues] = useState(() => goalValues(goal));
  const [errors, setErrors] = useState<GoalErrors>({});

  const change = (next: Partial<GoalValues>) => {
    setValues((current) => ({ ...current, ...next }));
    setErrors({});
  };

  const submit = async () => {
    const result = readGoal(values, today, goal);
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    await save('goals', { id, ...result.goal });
    return true;
  };

  const removeGoal = async () => {
    // Önce hedef silinir: yarıda kesilirse kalan ayırma kayıtları zaten sayılmaz.
    await remove('goals', id);
    const contributions = records?.contributions.filter((item) => item.goalId === id) ?? [];
    for (const item of contributions) await remove('contributions', item.id);
  };

  return (
    <FormSheet
      title={goal ? 'Hedefi düzenle' : 'Hedef ekle'}
      picture={goalPictures[values.structure][4]}
      onSubmit={submit}
      onClose={onClose}
      removal={
        goal && {
          label: 'Hedefi sil',
          question: `"${goal.title}" silinsin mi? Ayırdığın para hesabında kalır ve serbest olur. Bu işlem geri alınamaz.`,
          onConfirm: removeGoal,
        }
      }>
      <TextField
        label="Hedefin"
        placeholder="Örneğin Avrupa gezisi"
        maxLength={40}
        value={values.title}
        onChangeText={(title) => change({ title })}
        error={errors.title}
      />
      <AmountField
        label="Gereken tutar (TL)"
        placeholder="Örneğin 50.000"
        value={values.target}
        onChangeText={(target) => change({ target })}
        error={errors.target}
      />
      <DateField
        label="Ne zamana kadar (isteğe bağlı)"
        value={values.dueDate}
        onChangeText={(dueDate) => change({ dueDate })}
        error={errors.dueDate}
      />
      <ChipPicker
        label="Köyde ne inşa edilsin"
        options={structureOptions}
        selected={values.structure}
        onSelect={(structure) => change({ structure })}
      />
    </FormSheet>
  );
}
