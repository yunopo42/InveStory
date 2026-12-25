import { useState } from 'react';

import { addMonths, spendingSummary } from '@/engine';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatMonth } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { formatTl, readAmount, toAmountInput } from '@/shared/format/money';
import type { TransactionCategory } from '@/shared/types';
import { AmountField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

interface BudgetFormProps {
  category: TransactionCategory;
  onClose: () => void;
}

/** Bir kategorinin bu ayki sınırı. Aynı ay ve kategori için tek bütçe olur. */
export function BudgetForm({ category, onClose }: BudgetFormProps) {
  const { records, month, village, save, remove } = useFinance();
  const budget = records?.budgets.find((item) => item.category === category && item.month === month);
  const [id] = useState(() => budget?.id ?? newId('bud'));
  const [limit, setLimit] = useState(budget ? toAmountInput(budget.limitKurus) : '');
  const [error, setError] = useState<string | undefined>();

  const spentIn = (value: string) =>
    spendingSummary(category, records?.transactions ?? [], [], value).spentKurus;
  const lastMonth = addMonths(month, -1);

  const submit = async () => {
    const amount = readAmount(limit);
    if (amount.kurus === null) {
      setError(amount.error);
      return false;
    }
    await save('budgets', { id, category, month, limitKurus: amount.kurus });
    return true;
  };

  return (
    <FormSheet
      title={`${categoryLabels[category]} bütçesi`}
      picture={categoryPicture(category, village)}
      onSubmit={submit}
      onClose={onClose}
      removal={
        budget && {
          label: 'Bütçeyi kaldır',
          question: 'Bu ayın bütçesi kaldırılsın mı? Harcama kayıtların silinmez.',
          onConfirm: () => remove('budgets', budget.id),
        }
      }>
      <ThemedText type="small" themeColor="textSecondary">
        {`${formatMonth(month)} ayında ${formatTl(spentIn(month))} harcadın. Geçen ay ${formatTl(spentIn(lastMonth))} harcamıştın.`}
      </ThemedText>
      <AmountField
        main
        label="Aylık sınır (TL)"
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
