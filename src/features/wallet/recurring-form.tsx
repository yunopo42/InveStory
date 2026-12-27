import { useState } from 'react';

import { DEFAULT_ACCOUNT_ID, nextRecurringDate } from '@/engine';
import { AccountPicker } from '@/shared/entry/account-picker';
import { categoryLabels, incomeSourceLabels, incomeSources } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { formatDay } from '@/shared/format/date';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type { Recurring } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';

const sourceOptions = incomeSources.map((value) => ({ value, label: incomeSourceLabels[value] }));

/** "1" - "31"; başka her şeyde `null`. */
const readDay = (input: string) => {
  const day = /^\d{1,2}$/.test(input.trim()) ? Number(input) : 0;
  return day >= 1 && day <= 31 ? day : null;
};

export function RecurringForm({ recurring, onClose }: { recurring: Recurring; onClose: () => void }) {
  const { village, categories, replace, remove } = useFinance();
  const isIncome = recurring.type === 'income';
  const [amount, setAmount] = useState(toAmountInput(recurring.amountKurus));
  const [category, setCategory] = useState(recurring.category);
  const [source, setSource] = useState(recurring.incomeSource ?? 'other');
  const [accountId, setAccountId] = useState(recurring.accountId ?? DEFAULT_ACCOUNT_ID);
  const [dayText, setDayText] = useState(String(recurring.day));
  const [note, setNote] = useState(recurring.note ?? '');
  const [errors, setErrors] = useState<{ amount?: string; day?: string }>({});
  const day = readDay(dayText);

  const submit = async () => {
    const { kurus, error } = readAmount(amount);
    if (kurus === null || day === null) {
      setErrors({ amount: error, day: day === null ? '1 ile 31 arasında bir gün yaz.' : undefined });
      return false;
    }
    const { id, type } = recurring;
    await replace((last) => ({
      recurring: last.recurring.map((item) =>
        item.id === id
          ? {
              id,
              type,
              amountKurus: kurus,
              category,
              ...(isIncome && { incomeSource: source }),
              accountId,
              ...(note.trim() !== '' && { note: note.trim() }),
              day,
              // Form açıkken eklenen ay yeniden eklenmesin.
              lastMonth: item.lastMonth,
            }
          : item
      ),
    }));
    return true;
  };

  const selectable = categories.includes(category) ? categories : [category, ...categories];

  return (
    <FormSheet
      title={isIncome ? 'Her ay gelen gelir' : 'Her ay ödenen gider'}
      picture={isIncome ? buildingPicture('farm', village) : categoryPicture(category, village)}
      onSubmit={submit}
      onClose={onClose}
      removal={{
        label: 'Tekrarı durdur',
        question: 'Bundan sonra eklenmesin mi? Şimdiye kadar eklenen kayıtlar durur.',
        onConfirm: () => remove('recurring', recurring.id),
      }}>
      <AmountField
        main
        label="Tutar (TL)"
        value={amount}
        onChangeText={(value) => {
          setAmount(value);
          setErrors({});
        }}
        error={errors.amount}
        hint="Sonraki aylar için geçerlidir, eklenmiş kayıtlar değişmez."
      />
      <TextField
        label="Ayın kaçında"
        keyboardType="number-pad"
        maxLength={2}
        value={dayText}
        onChangeText={(value) => {
          setDayText(value);
          setErrors({});
        }}
        error={errors.day}
        hint={
          day === null
            ? undefined
            : `Sıradaki ${formatDay(nextRecurringDate({ ...recurring, day }))}. Ay kısaysa son günü eklenir.`
        }
      />
      {isIncome ? (
        <ChipPicker label="Nereden geldi" options={sourceOptions} selected={source} onSelect={setSource} />
      ) : (
        <ChipPicker
          label="Kategori"
          options={selectable.map((value) => ({
            value,
            label: categoryLabels[value],
            picture: categoryPicture(value, village),
          }))}
          selected={category}
          onSelect={setCategory}
        />
      )}
      <AccountPicker
        label={isIncome ? 'Girdiği hesap' : 'Ödenen hesap'}
        selected={accountId}
        onSelect={setAccountId}
      />
      <TextField label="Not (isteğe bağlı)" maxLength={60} value={note} onChangeText={setNote} />
    </FormSheet>
  );
}
