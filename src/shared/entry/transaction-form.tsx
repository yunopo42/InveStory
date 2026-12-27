import { useState } from 'react';

import { addPeriods, categoryOnOpenIsland, dueDates } from '@/engine';
import { categoryLabels, incomeSourceLabels, incomeSources } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { formatDate, formatDay, parseDate } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { toAmountInput } from '@/shared/format/money';
import type { Kurus, Recurring, Transaction, TransactionCategory } from '@/shared/types';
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
const refundOptions = [
  { value: 'no', label: 'Harcadım' },
  { value: 'yes', label: 'İade aldım' },
] as const;
const repeatOptions = [
  { value: 'once', label: 'Bir kez' },
  { value: 'monthly', label: 'Her ay' },
] as const;
const scopeOptions = [
  { value: 'once', label: 'Yalnızca bu ay' },
  { value: 'monthly', label: 'Sonraki aylar da' },
] as const;
const sourceOptions = incomeSources.map((value) => ({ value, label: incomeSourceLabels[value] }));

/** Tekrarlayan kaydın ilk günü ileride olabilir. */
const LAST_DAY = '9999-12-31';

interface TransactionFormProps {
  type: Transaction['type'];
  /** Düzenlenecek kayıt. Yeni kayıtta verilmez. */
  transaction?: Transaction;
  /** Yeni giderde seçili gelen kategori. */
  category?: TransactionCategory;
  /** Dökümü bilinmeyen kart harcaması; ekstre gelince küçülür. */
  cardGap?: { accountId: string; amountKurus: Kurus };
  /** Üstte cümle alanı çıkar; yazıldıkça alttaki alanlar dolar. */
  bySentence?: boolean;
  onClose: () => void;
}

export function TransactionForm({
  type: startType,
  transaction,
  category,
  cardGap,
  bySentence,
  onClose,
}: TransactionFormProps) {
  const { today, records, balances, village, islands, categories, save, remove } = useFinance();
  // Kimlik form açılırken belirlenir; Kaydet'e iki kez basılsa da tek kayıt oluşur.
  const [id] = useState(() => transaction?.id ?? newId('tx'));
  const [type, setType] = useState(startType);
  const [values, setValues] = useState(() => ({
    ...transactionValues(transaction, balances[0].account.id, today, bySentence || cardGap ? 'other' : category),
    ...(cardGap && {
      accountId: cardGap.accountId,
      amount: toAmountInput(cardGap.amountKurus),
      note: 'Kart harcamaları',
    }),
  }));
  const [newRecurringId] = useState(() => newId('rec'));
  /** Bu kaydı ekleyen düzen; durdurulduysa yoktur. */
  const regular = records?.recurring.find((item) => item.id === transaction?.recurringId);
  const [repeat, setRepeat] = useState<'once' | 'monthly'>('once');
  const canRepeat = !values.refund && !transaction?.installment && !transaction?.placeholder && !cardGap;
  const repeats = canRepeat && repeat === 'monthly';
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
    const category = categoryOnOpenIsland(draft.category, islands);
    // Adası kapalı harcamanın ne olduğu notta kalır: "Ulaşım", notu "Yakıt".
    const note = category === draft.category ? '' : categoryLabels[draft.category];
    const free = (field: string) => !corrected.includes(field);
    if (free('type')) setType(draft.type);
    setValues((current) => ({
      ...current,
      ...(free('amount') && {
        amount: draft.amountKurus === null ? '' : toAmountInput(draft.amountKurus),
      }),
      ...(free('category') && { category }),
      ...(free('note') && { note: draft.type === 'expense' ? note : '' }),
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
    const recurringId = regular?.id ?? (repeats ? newRecurringId : undefined);
    // İlk günü ileride olan tekrar, kayıt eklemeden o günü bekler.
    const result = readTransaction(type, values, repeats && !transaction ? LAST_DAY : today, {
      ...transaction,
      ...(cardGap && { placeholder: true }),
      recurringId,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    const { record } = result;
    const waits = record.date > today;
    if (!waits) await save('transactions', { id, ...record });
    if (repeats && recurringId) {
      const { amountKurus, category, incomeSource, accountId, note, date } = record;
      const month = date.slice(0, 7);
      const recurring: Recurring = {
        id: recurringId,
        type,
        amountKurus,
        category,
        ...(incomeSource && { incomeSource }),
        ...(accountId && { accountId }),
        ...(note && { note }),
        day: regular?.day ?? Number(date.slice(8)),
        lastMonth: regular?.lastMonth ?? (waits ? addPeriods(month, -1) : month),
      };
      await save('recurring', recurring);
    }
    return true;
  };

  const repeatHint = () => {
    if (!repeats) return undefined;
    if (regular) return 'Bundan sonra bu tutar ve seçimlerle eklenir. Geçmiş kayıtlar değişmez.';
    const day = parseDate(values.date);
    if (!day) return 'Her ay aynı gün kendiliğinden eklenir.';
    if (day > today) return `İlki ${formatDay(day)} günü, sonra her ay kendiliğinden eklenir.`;
    const missed = dueDates({ lastMonth: day.slice(0, 7), day: Number(day.slice(8)) }, today).length;
    return missed > 0
      ? `Aradaki ${missed} ay da şimdi eklenir, sonra her ay kendiliğinden gelir.`
      : `Her ayın ${Number(day.slice(8))}. günü kendiliğinden eklenir. Cüzdan'dan durdurabilirsin.`;
  };

  const isBeforeOpening = ({ accountId, date }: TransactionValues) => {
    const opened = balances.find(({ account }) => account.id === accountId)?.account.openingDate;
    const day = parseDate(date);
    return opened !== undefined && day !== null && day < opened;
  };

  // Adası sonradan kapanan kayıt düzenlenirken kendi kategorisini korur.
  const selectable = categories.includes(values.category) ? categories : [values.category, ...categories];
  const categoryOptions = selectable.map((value) => ({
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
        hint={
          isBeforeOpening(values)
            ? 'Bu gün, hesabına yazdığın paranın gününden önce. Kayıt o döneme işlenir, bakiyen değişmez.'
            : undefined
        }
        today={today}
      />
      {canRepeat && (
        <ChipPicker
          label={regular ? 'Değişiklik' : 'Tekrar'}
          options={regular ? scopeOptions : repeatOptions}
          selected={repeat}
          onSelect={setRepeat}
          hint={repeatHint()}
        />
      )}
      {type === 'expense' && !cardGap && !repeats && (
        <ChipPicker
          label="Para"
          options={refundOptions}
          selected={values.refund ? 'yes' : 'no'}
          onSelect={(value) => change('refund')(value === 'yes')}
          hint={values.refund ? 'İade, seçtiğin kategorinin harcamasından düşer; gelir sayılmaz.' : undefined}
        />
      )}
      <TextField
        label="Not (isteğe bağlı)"
        maxLength={60}
        value={values.note}
        onChangeText={change('note')}
      />
    </FormSheet>
  );
}
