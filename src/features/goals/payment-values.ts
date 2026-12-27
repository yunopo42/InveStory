import { daysBetween, MATCH_DAYS } from '@/engine';
import { formatDate, parseDate } from '@/shared/format/date';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type { DateString, Transaction, TransactionCategory, UpcomingPayment } from '@/shared/types';

export interface PaymentValues {
  title: string;
  amount: string;
  dueDate: string;
  category: TransactionCategory;
}

export type PaymentErrors = Partial<Record<keyof PaymentValues, string>>;

export function paymentValues(category: TransactionCategory, payment?: UpcomingPayment): PaymentValues {
  return {
    title: payment?.title ?? '',
    amount: payment ? toAmountInput(payment.amountKurus) : '',
    dueDate: payment ? formatDate(payment.dueDate) : '',
    category: payment?.category ?? category,
  };
}

/** `previous`: düzenlenen ödeme. Günü değişmediyse geçmişte kalmış olabilir. */
export function readPayment(
  values: PaymentValues,
  today: DateString,
  previous?: UpcomingPayment
): { ok: true; payment: Omit<UpcomingPayment, 'id' | 'paidOn'> } | { ok: false; errors: PaymentErrors } {
  const title = values.title.trim();
  const amount = readAmount(values.amount);
  const dueDate = parseDate(values.dueDate.trim());

  const errors: PaymentErrors = {};
  if (title === '') errors.title = 'Ödemeye bir ad ver.';
  if (amount.error !== undefined) errors.amount = amount.error;
  if (dueDate === null) errors.dueDate = 'Günü gün.ay.yıl olarak yaz, örneğin 15.06.2027.';
  else if (dueDate < today && dueDate !== previous?.dueDate) errors.dueDate = 'Ödeme günü geçmişte olamaz.';

  if (amount.kurus === null || dueDate === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, payment: { title, amountKurus: amount.kurus, dueDate, category: values.category } };
}

/** Ödeme daha önce elle ya da ekstreyle girilmişse o gider. İki kez sayılmasın diye sorulur. */
export function recordedExpense(
  payment: UpcomingPayment,
  transactions: readonly Transaction[],
  today: DateString
): Transaction | undefined {
  return transactions.find(
    ({ type, refund, category, amountKurus, date }) =>
      type === 'expense' &&
      !refund &&
      category === payment.category &&
      amountKurus === payment.amountKurus &&
      Math.min(Math.abs(daysBetween(date, today)), Math.abs(daysBetween(date, payment.dueDate))) <= MATCH_DAYS
  );
}

/** Aynı ödemenin gelecek yılı. 29 Şubat, artık olmayan yılda 28 Şubat olur. */
export function nextYear(payment: UpcomingPayment): UpcomingPayment {
  const year = Number(payment.dueDate.slice(0, 4)) + 1;
  const day = payment.dueDate.slice(4) === '-02-29' ? '-02-28' : payment.dueDate.slice(4);
  const { id, title, category, amountKurus } = payment;
  return { id: `${id}-${year}`, title, category, amountKurus, dueDate: `${year}${day}` };
}
