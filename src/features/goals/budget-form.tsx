import { useState } from 'react';

import { addPeriods, budgetFor, spendingSummary, withBudget } from '@/engine';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatTl, readAmount, toAmountInput } from '@/shared/format/money';
import type { Kurus, TransactionCategory } from '@/shared/types';
import { AmountField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

interface BudgetFormProps {
  category: TransactionCategory;
  onClose: () => void;
}

/** Bir kategorinin bu dönemden başlayarak geçerli sınırı. Önceki dönemlerin bütçesi değişmez. */
export function BudgetForm({ category, onClose }: BudgetFormProps) {
  const { records, period, startDay, village, replace } = useFinance();
  const budgets = records?.budgets ?? [];
  const budget = budgetFor(category, budgets, period);
  const [limit, setLimit] = useState(budget ? toAmountInput(budget.limitKurus) : '');
  const [error, setError] = useState<string | undefined>();

  const spentIn = (value: string) =>
    formatTl(spendingSummary(category, records?.transactions ?? [], [], value, startDay).spentKurus);
  const write = (limitKurus: Kurus | null) =>
    replace({ budgets: withBudget(budgets, category, period, limitKurus) });

  const submit = async () => {
    const amount = readAmount(limit);
    if (amount.kurus === null) {
      setError(amount.error);
      return false;
    }
    await write(amount.kurus);
    return true;
  };

  return (
    <FormSheet
      title={`${categoryLabels[category]} bütçesi`}
      picture={categoryPicture(category, village)}
      onSubmit={submit}
      onClose={onClose}
      removal={
        budget
          ? {
              label: 'Bütçeyi kaldır',
              question: 'Bu dönemden başlayarak bütçe kaldırılsın mı? Harcama kayıtların silinmez.',
              onConfirm: () => write(null),
            }
          : undefined
      }>
      <ThemedText type="small" themeColor="textSecondary">
        {`Bu dönem ${spentIn(period)} harcadın. Geçen dönem ${spentIn(addPeriods(period, -1))} harcamıştın.`}
      </ThemedText>
      <AmountField
        main
        label="Dönemlik sınır (TL)"
        value={limit}
        onChangeText={(value) => {
          setLimit(value);
          setError(undefined);
        }}
        error={error}
      />
    </FormSheet>
  );
}
