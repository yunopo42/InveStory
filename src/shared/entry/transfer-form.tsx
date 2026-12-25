import { useState } from 'react';

import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatDate } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { toAmountInput } from '@/shared/format/money';
import type { Transfer } from '@/shared/types';
import { AmountField, DateField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { AccountPicker } from './account-picker';
import { readTransfer, type Errors, type TransferValues } from './form-values';

interface TransferFormProps {
  transfer?: Transfer;
  onClose: () => void;
}

export function TransferForm({ transfer, onClose }: TransferFormProps) {
  const { today, balances, village, save, remove } = useFinance();
  const [id] = useState(() => transfer?.id ?? newId('tr'));
  const [values, setValues] = useState<TransferValues>(() => ({
    amount: transfer ? toAmountInput(transfer.amountKurus) : '',
    fromAccountId: transfer?.fromAccountId ?? balances[0].account.id,
    toAccountId: transfer?.toAccountId ?? balances[1]?.account.id ?? '',
    date: formatDate(transfer?.date ?? today),
  }));
  const [errors, setErrors] = useState<Errors<TransferValues>>({});

  const change = (field: keyof TransferValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors({});
  };

  const submit = async () => {
    const result = readTransfer(values, today);
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    await save('transfers', { id, ...result.record });
    return true;
  };

  return (
    <FormSheet
      title={transfer ? 'Transferi düzenle' : 'Hesaplar arası transfer'}
      picture={buildingPicture('bank', village)}
      onSubmit={submit}
      onClose={onClose}
      removal={
        transfer && {
          label: 'Transferi sil',
          question: 'Bu transfer silinsin mi? Bu işlem geri alınamaz.',
          onConfirm: () => remove('transfers', transfer.id),
        }
      }>
      <ThemedText type="small" themeColor="textSecondary">
        Transfer kendi hesapların arasındadır, gelir ya da gider sayılmaz.
      </ThemedText>
      <AmountField
        main
        label="Tutar (TL)"
        value={values.amount}
        onChangeText={change('amount')}
        error={errors.amount}
      />
      <AccountPicker
        label="Çıkan hesap"
        selected={values.fromAccountId}
        onSelect={change('fromAccountId')}
      />
      <AccountPicker
        label="Giren hesap"
        selected={values.toAccountId}
        onSelect={change('toAccountId')}
        error={errors.toAccountId}
      />
      <DateField
        label="Tarih"
        value={values.date}
        onChangeText={change('date')}
        error={errors.date}
        today={today}
      />
    </FormSheet>
  );
}
