import { useState } from 'react';

import { savedAmounts, targetProgress } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatTl, toAmountInput } from '@/shared/format/money';
import type { TargetBuildingType } from '@/shared/types';
import { AmountField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { readTarget, withTarget } from './plan-values';
import { targetLabels } from './target-text';

/** Bankanın ya da Ejderha Mağarası'nın hedefini koyar, değiştirir, tamamlanınca yenisini ister. */
export function TargetForm({ building, onClose }: { building: TargetBuildingType; onClose: () => void }) {
  const { records, village, today, replace } = useFinance();
  const amountKurus = records ? savedAmounts(records)[building] : 0;
  const targets = records?.targets ?? [];
  const { target, reached } = targetProgress(building, targets, amountKurus, today);
  const [value, setValue] = useState(target && !reached ? toAmountInput(target.targetKurus) : '');
  const [error, setError] = useState<string | undefined>();
  const { title, field, amount } = targetLabels[building];

  const submit = async () => {
    const result = readTarget(value, amountKurus);
    if (result.kurus === null) {
      setError(result.error);
      return false;
    }
    await replace({ targets: withTarget(targets, building, result.kurus, amountKurus, today) });
    return true;
  };

  return (
    <FormSheet title={title} picture={buildingPicture(building, village)} onSubmit={submit} onClose={onClose}>
      <ThemedText type="small" themeColor="textSecondary">
        {`${amount} şu an ${formatTl(amountKurus)} var. ${
          reached
            ? 'Önceki hedefin yıldız olarak kalır, yeni hedef buradan başlar.'
            : 'Hedefe yaklaştıkça bina büyür, dönem değişince sıfırlanmaz.'
        }`}
      </ThemedText>
      <AmountField
        main
        label={field}
        value={value}
        onChangeText={(next) => {
          setValue(next);
          setError(undefined);
        }}
        error={error}
      />
    </FormSheet>
  );
}
