import type { Transaction, UpcomingPayment } from '@/shared/types';

import { nextYear, paymentValues, readPayment, recordedExpense } from './payment-values';

const kasko: UpcomingPayment = {
  id: 'pay',
  title: 'Kasko',
  category: 'insurance',
  amountKurus: 1_200_000,
  dueDate: '2027-06-15',
};
const TODAY = '2026-12-26';

test('formdan okunan ödeme kuruş ve tarih olarak döner', () => {
  const values = { ...paymentValues('insurance'), title: ' Kasko ', amount: '12.000', dueDate: '15.06.2027' };
  const { id: _, ...expected } = kasko;

  expect(readPayment(values, TODAY)).toEqual({ ok: true, payment: expected });
});

test('eksik ya da geçmiş tarihli ödeme kaydedilmez', () => {
  const empty = readPayment(paymentValues('other'), TODAY);
  expect(empty).toMatchObject({ ok: false, errors: { title: expect.any(String), dueDate: expect.any(String) } });

  const late = { ...paymentValues('insurance', kasko), dueDate: '01.12.2026' };
  expect(readPayment(late, TODAY)).toMatchObject({ ok: false });
  // Günü geçmiş ödeme, günü değişmeden düzenlenebilir.
  expect(readPayment(late, TODAY, { ...kasko, dueDate: '2026-12-01' })).toMatchObject({ ok: true });
});

test('aynı gider zaten girilmişse bulunur', () => {
  const paid = { id: 'tx', type: 'expense', category: 'insurance', amountKurus: 1_200_000, date: '2027-06-14' };
  const find = (item: object) => recordedExpense(kasko, [{ ...paid, ...item } as Transaction], '2027-06-16')?.id;

  expect(find({})).toBe('tx');
  expect(find({ amountKurus: 1 })).toBeUndefined();
  expect(find({ category: 'fuel' })).toBeUndefined();
  expect(find({ refund: true })).toBeUndefined();
  expect(find({ date: '2027-05-01' })).toBeUndefined();
});

test('gelecek yılın ödemesi ödenmemiş başlar', () => {
  expect(nextYear({ ...kasko, paidOn: '2027-06-15' })).toEqual({
    id: 'pay-2028',
    title: 'Kasko',
    category: 'insurance',
    amountKurus: 1_200_000,
    dueDate: '2028-06-15',
  });
  expect(nextYear({ ...kasko, dueDate: '2028-02-29' }).dueDate).toBe('2029-02-28');
});
