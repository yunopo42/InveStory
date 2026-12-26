import { useState } from 'react';

import {
  categories,
  categoryLabels,
  incomeSourceLabels,
  incomeSources,
} from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { formatDate } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { toAmountInput } from '@/shared/format/money';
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
import { parseSentence, type Doubts } from './parse-sentence';

const typeOptions = [
  { value: 'expense', label: 'Gider' },
  { value: 'income', label: 'Gelir' },
] as const;
const sourceOptions = incomeSources.map((value) => ({ value, label: incomeSourceLabels[value] }));

interface TransactionFormProps {
  type: Transaction['type'];
  /** Düzenlenecek kayıt. Yeni kayıtta verilmez. */
  transaction?: Transaction;
  /** Yeni giderde seçili gelen kategori. */
  category?: TransactionCategory;
  /** Üstte cümle alanı çıkar; yazıldıkça alttaki alanlar dolar. */
  bySentence?: boolean;
  onClose: () => void;
}

export function TransactionForm({
  type: startType,
  transaction,
  category,
  bySentence,
  onClose,
}: TransactionFormProps) {
  const { today, balances, village, save, remove } = useFinance();
  // Kimlik form açılırken belirlenir; Kaydet'e iki kez basılsa da tek kayıt oluşur.
  const [id] = useState(() => transaction?.id ?? newId('tx'));
  const [type, setType] = useState(startType);
  const [values, setValues] = useState(() =>
    transactionValues(transaction, balances[0].account.id, today, bySentence ? 'other' : category)
  );
  const [sentence, setSentence] = useState('');
  const [doubts, setDoubts] = useState<Doubts>({});
  /** Elle düzeltilen alanı cümle bir daha değiştirmez. */
  const [corrected, setCorrected] = useState<readonly string[]>([]);
  const [errors, setErrors] = useState<Errors<TransactionValues>>({});

  const correct = (field: string) => {
    setCorrected((current) => [...current, field]);
    setDoubts((current) => ({ ...current, [field]: undefined }));
  };

  const changeSentence = (text: string) => {
    setSentence(text);
    const draft = parseSentence(text, today);
    const free = (field: string) => !corrected.includes(field);
    if (free('type')) setType(draft.type);
    setValues((current) => ({
      ...current,
      ...(free('amount') && {
        amount: draft.amountKurus === null ? '' : toAmountInput(draft.amountKurus),
      }),
      ...(free('category') && { category: draft.category }),
      ...(free('incomeSource') && { incomeSource: draft.incomeSource }),
      ...(free('date') && { date: formatDate(draft.date) }),
    }));
    setDoubts(Object.fromEntries(Object.entries(draft.doubts).filter(([field]) => free(field))));
    setErrors({});
  };

  const change =
    <K extends keyof TransactionValues>(field: K) =>
    (value: TransactionValues[K]) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
      correct(field);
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
      title={bySentence ? 'Ne oldu?' : transaction ? `${name}i düzenle` : `${name} ekle`}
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
      {bySentence && (
        <>
          <TextField
            autoFocus
            multiline
            label="Ejderhaya anlat"
            placeholder="Dün markette 250 lira harcadım"
            hint="Klavyendeki mikrofonla da söyleyebilirsin. Alttaki alanlar kendiliğinden dolar, kaydetmeden önce kontrol et."
            maxLength={200}
            value={sentence}
            onChangeText={changeSentence}
          />
          <ChipPicker
            label="Tür"
            options={typeOptions}
            selected={type}
            onSelect={(value) => {
              setType(value);
              correct('type');
            }}
            warning={doubts.type}
          />
        </>
      )}
      <AmountField
        main
        label="Tutar (TL)"
        value={values.amount}
        onChangeText={change('amount')}
        error={errors.amount}
        warning={doubts.amount}
      />
      {type === 'expense' ? (
        <ChipPicker
          label="Kategori"
          options={categoryOptions}
          selected={values.category}
          onSelect={change('category')}
          warning={doubts.category}
        />
      ) : (
        <ChipPicker
          label="Nereden geldi"
          options={sourceOptions}
          selected={values.incomeSource}
          onSelect={change('incomeSource')}
          warning={doubts.incomeSource}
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
        warning={doubts.date}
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
