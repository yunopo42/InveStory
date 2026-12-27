import { useState } from 'react';

import { categoryOnOpenIsland, goalProgress } from '@/engine';
import { AccountPicker } from '@/shared/entry/account-picker';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatDate, readPastDate } from '@/shared/format/date';
import { formatTl, readAmount, toAmountInput } from '@/shared/format/money';
import type { UpcomingPayment } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { nextYear, recordedExpense } from './payment-values';

const repeatOptions = [
  { value: 'no', label: 'Hayır' },
  { value: 'yes', label: 'Evet, ekle' },
] as const;

/** Yaklaşan ödeme ödendi: gider kaydı olur, ayrılan para o dönemin bütçesine eklenir. */
export function PayForm({ payment, onClose }: { payment: UpcomingPayment; onClose: () => void }) {
  const { today, records, balances, village, islands, save } = useFinance();
  const category = categoryOnOpenIsland(payment.category, islands);
  const recorded = recordedExpense({ ...payment, category }, records?.transactions ?? [], today);
  const [source, setSource] = useState<'recorded' | 'new'>(recorded ? 'recorded' : 'new');
  const [amount, setAmount] = useState(toAmountInput(payment.amountKurus));
  const [date, setDate] = useState(formatDate(payment.dueDate < today ? payment.dueDate : today));
  const [accountId, setAccountId] = useState(balances[0].account.id);
  const [repeat, setRepeat] = useState<'yes' | 'no'>('no');
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});

  const saved = goalProgress(
    { id: payment.id, title: payment.title, targetKurus: payment.amountKurus },
    records?.contributions ?? []
  ).savedKurus;

  const submit = async () => {
    const paid = readAmount(amount);
    const day = readPastDate(date, today);
    const known = source === 'recorded' ? recorded : undefined;
    if (!known && (paid.kurus === null || day.date === null)) {
      setErrors({ amount: paid.error, date: day.error });
      return false;
    }
    const amountKurus = known?.amountKurus ?? paid.kurus ?? 0;
    const paidOn = known?.date ?? day.date ?? today;
    // Kimlik ödemeden gelir: yarıda kesilip yeniden denenirse ikinci bir gider oluşmaz.
    if (!known) {
      await save('transactions', {
        id: `tx-${payment.id}`,
        type: 'expense',
        amountKurus,
        category,
        accountId,
        note: payment.title,
        date: paidOn,
      });
    }
    if (repeat === 'yes') await save('payments', nextYear({ ...payment, amountKurus, category }));
    await save('payments', { ...payment, category, amountKurus, paidOn });
    return true;
  };

  return (
    <FormSheet
      title={payment.title}
      picture={categoryPicture(category, village)}
      submitLabel="Ödedim"
      onSubmit={submit}
      onClose={onClose}>
      <ThemedText>
        {saved > 0
          ? `Bunun için ${formatTl(saved)} ayırmıştın. Bu para dönemin bütçesine eklenir, binan o kadarını hissetmez.`
          : 'Bunun için para ayırmamıştın. Ödeme bu dönemin bütçesinden düşer.'}
      </ThemedText>
      {recorded && (
        <ChipPicker
          label="Bu ödemeye benzeyen bir giderin var"
          hint={`${formatDate(recorded.date)}, ${formatTl(recorded.amountKurus)}${recorded.note ? `, ${recorded.note}` : ''}`}
          options={[
            { value: 'recorded', label: 'Evet, o kayıt' },
            { value: 'new', label: 'Hayır, yeni gider ekle' },
          ]}
          selected={source}
          onSelect={setSource}
        />
      )}
      {source === 'new' && (
        <>
          <AmountField
            main
            label="Ödediğin tutar (TL)"
            value={amount}
            error={errors.amount}
            onChangeText={(value) => {
              setAmount(value);
              setErrors({});
            }}
          />
          <AccountPicker label="Ödenen hesap" selected={accountId} onSelect={setAccountId} />
          <DateField
            label="Ödediğin gün"
            value={date}
            error={errors.date}
            today={today}
            onChangeText={(value) => {
              setDate(value);
              setErrors({});
            }}
          />
        </>
      )}
      <ChipPicker
        label="Gelecek yıl için de eklensin mi"
        options={repeatOptions}
        selected={repeat}
        onSelect={setRepeat}
      />
    </FormSheet>
  );
}
