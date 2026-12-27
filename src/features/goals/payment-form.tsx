import { useState } from 'react';

import { paymentProgress } from '@/engine';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatDate } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { formatTl } from '@/shared/format/money';
import type { UpcomingPayment } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { paymentValues, readPayment, type PaymentErrors, type PaymentValues } from './payment-values';

export function PaymentForm({ payment, onClose }: { payment?: UpcomingPayment; onClose: () => void }) {
  const { today, startDay, records, village, categories, save, remove } = useFinance();
  const [id] = useState(() => payment?.id ?? newId('pay'));
  const [values, setValues] = useState(() =>
    paymentValues(categories.includes('insurance') ? 'insurance' : 'other', payment)
  );
  const [errors, setErrors] = useState<PaymentErrors>({});
  const contributions = records?.contributions ?? [];

  const change = (next: Partial<PaymentValues>) => {
    setValues((current) => ({ ...current, ...next }));
    setErrors({});
  };

  const submit = async () => {
    const result = readPayment(values, today, payment);
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    await save('payments', { id, ...result.payment, ...(payment?.paidOn && { paidOn: payment.paidOn }) });
    return true;
  };

  const removePayment = async () => {
    // Önce ödeme silinir: yarıda kesilirse kalan ayırma kayıtları zaten sayılmaz.
    await remove('payments', id);
    for (const item of contributions.filter(({ goalId }) => goalId === id)) await remove('contributions', item.id);
  };

  const draft = readPayment(values, today, payment);
  const progress = draft.ok ? paymentProgress({ id, ...draft.payment }, contributions, today, startDay) : null;
  // Adası sonradan kapanan ödeme düzenlenirken kendi kategorisini korur.
  const selectable = categories.includes(values.category) ? categories : [values.category, ...categories];

  return (
    <FormSheet
      title={payment ? 'Ödemeyi düzenle' : 'Yaklaşan ödeme'}
      picture={categoryPicture(values.category, village)}
      onSubmit={submit}
      onClose={onClose}
      removal={
        payment && {
          label: 'Ödemeyi sil',
          question: `"${payment.title}" silinsin mi? Ayırdığın para hesabında kalır ve serbest olur. Bu işlem geri alınamaz.`,
          onConfirm: removePayment,
        }
      }>
      <ThemedText type="small" themeColor="textSecondary">
        Yılda bir iki kez gelen büyük ödemeler için. Her dönem bir parçasını ayırırsan ödeme günü binan yıpranmaz.
      </ThemedText>
      <TextField
        label="Ne ödeyeceksin"
        placeholder="Örneğin kasko"
        maxLength={40}
        value={values.title}
        onChangeText={(title) => change({ title })}
        error={errors.title}
      />
      <AmountField
        label="Tutar (TL)"
        placeholder="Örneğin 12.000"
        value={values.amount}
        onChangeText={(amount) => change({ amount })}
        error={errors.amount}
      />
      <DateField
        label="Ödeme günü"
        value={values.dueDate}
        onChangeText={(dueDate) => change({ dueDate })}
        error={errors.dueDate}
        hint={
          progress && !progress.ready && !payment?.paidOn
            ? `${progress.periodsLeft} dönem var, her dönem ${formatTl(progress.perPeriodKurus)} ayırman yeterli.`
            : undefined
        }
      />
      <ChipPicker
        label="Kategori"
        options={selectable.map((value) => ({
          value,
          label: categoryLabels[value],
          picture: categoryPicture(value, village),
        }))}
        selected={values.category}
        onSelect={(category) => change({ category })}
      />
      {payment?.paidOn && (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {`${formatDate(payment.paidOn)} günü ödendi. Geri alırsan gider kaydı Cüzdan'da kalır, istersen oradan sil.`}
          </ThemedText>
          <ActionButton
            label="Henüz ödenmedi"
            onPress={async () => {
              const { paidOn: _, ...unpaid } = payment;
              await save('payments', unpaid);
              onClose();
            }}
          />
        </>
      )}
    </FormSheet>
  );
}
