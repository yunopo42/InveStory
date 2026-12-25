import { useState } from 'react';

import {
  categories,
  categoryLabels,
  incomeSourceLabels,
  incomeSources,
} from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { newId } from '@/shared/format/id';
import type { Transaction, TransactionCategory } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';

import { AccountPicker } from './account-picker';
import {
  readTransaction,
  transactionValues,
  type Errors,
  type TransactionValues,
} from './form-values';

const sourceOptions = incomeSources.map((value) => ({ value, label: incomeSourceLabels[value] }));

interface TransactionFormProps {
  type: Transaction['type'];
  /** Düzenlenecek kayıt. Yeni kayıtta verilmez. */
  transaction?: Transaction;
  /** Yeni giderde seçili gelen kategori. */
  category?: TransactionCategory;
  onClose: () => void;
}

export function TransactionForm({ type, transaction, category, onClose }: TransactionFormProps) {
  const { today, balances, village, save, remove } = useFinance();
  // Kimlik form açılırken belirlenir; Kaydet'e iki kez basılsa da tek kayıt oluşur.
  const [id] = useState(() => transaction?.id ?? newId('tx'));
  const [values, setValues] = useState(() =>
    transactionValues(transaction, balances[0].account.id, today, category)
  );
  const [errors, setErrors] = useState<Errors<TransactionValues>>({});

  const change =
    <K extends keyof TransactionValues>(field: K) =>
    (value: TransactionValues[K]) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    };

  const submit = async () => {
    const result = readTransaction(type, values, today);
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    await save('transactions', { id, ...result.record });
    return true;
  };

  const categoryOptions = categories.map((value) => ({
    value,
    label: categoryLabels[value],
    picture: categoryPicture(value, village),
  }));
  const name = type === 'income' ? 'Gelir' : 'Gider';

  return (
    <FormSheet
      title={transaction ? `${name}i düzenle` : `${name} ekle`}
      picture={
        type === 'income' ? buildingPicture('farm', village) : categoryPicture(values.category, village)
      }
      onSubmit={submit}
      onClose={onClose}
      removal={
        transaction && {
          label: `${name}i sil`,
          question: 'Bu kayıt silinsin mi? Bu işlem geri alınamaz.',
          onConfirm: () => remove('transactions', transaction.id),
        }
      }>
      <AmountField
        main
        label="Tutar (TL)"
        value={values.amount}
        onChangeText={change('amount')}
        error={errors.amount}
      />
      {type === 'expense' ? (
        <ChipPicker
          label="Kategori"
          options={categoryOptions}
          selected={values.category}
          onSelect={change('category')}
        />
      ) : (
        <ChipPicker
          label="Nereden geldi"
          options={sourceOptions}
          selected={values.incomeSource}
          onSelect={change('incomeSource')}
        />
      )}
      <AccountPicker
        label={type === 'income' ? 'Girdiği hesap' : 'Ödenen hesap'}
        selected={values.accountId}
        onSelect={change('accountId')}
      />
      <DateField
        label="Tarih"
        value={values.date}
        onChangeText={change('date')}
        error={errors.date}
        today={today}
      />
      <TextField
        label="Not (isteğe bağlı)"
        maxLength={60}
        value={values.note}
        onChangeText={change('note')}
      />
    </FormSheet>
  );
}
