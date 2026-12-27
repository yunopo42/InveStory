import {
  readContribution,
  readTransaction,
  readTransfer,
  transactionValues,
  type TransactionValues,
} from './form-values';

const TODAY = '2026-12-25';

const values: TransactionValues = {
  amount: '1.250,50',
  category: 'restaurant',
  incomeSource: 'salary',
  refund: false,
  accountId: 'acc',
  note: '  Yemek ',
  date: '24.12.2026',
};

test('gideri kuruşa çevirip kaydeder', () => {
  expect(readTransaction('expense', values, TODAY)).toEqual({
    ok: true,
    record: {
      type: 'expense',
      amountKurus: 125050,
      category: 'restaurant',
      accountId: 'acc',
      note: 'Yemek',
      date: '2026-12-24',
    },
  });
});

test('gelirin kategorisi yoktur, kaynağı vardır', () => {
  expect(readTransaction('income', { ...values, note: '' }, TODAY)).toEqual({
    ok: true,
    record: {
      type: 'income',
      amountKurus: 125050,
      category: 'other',
      incomeSource: 'salary',
      accountId: 'acc',
      date: '2026-12-24',
    },
  });
});

test('bozuk tutar ve gelecekteki tarih kaydedilmez', () => {
  const result = readTransaction('expense', { ...values, amount: '0', date: '26.12.2026' }, TODAY);
  expect(result).toEqual({
    ok: false,
    errors: { amount: 'Tutar sıfırdan büyük olmalı.', date: 'Tarih gelecekte olamaz.' },
  });
});

test('düzenlenen kayıt değişmeden geri okunur', () => {
  const transaction = {
    id: 'tx',
    type: 'expense' as const,
    amountKurus: 125050,
    category: 'market' as const,
    accountId: 'acc',
    note: 'Not',
    date: '2026-12-01',
  };
  const { id, ...record } = transaction;
  expect(readTransaction('expense', transactionValues(transaction, 'başka', TODAY), TODAY)).toEqual({ ok: true, record });
});

test('transfer aynı hesaba yapılamaz', () => {
  const transfer = { amount: '100', fromAccountId: 'a', toAccountId: 'a', date: '25.12.2026' };
  expect(readTransfer(transfer, TODAY)).toMatchObject({ ok: false, errors: { toAccountId: expect.any(String) } });
  expect(readTransfer({ ...transfer, toAccountId: 'b' }, TODAY)).toEqual({
    ok: true,
    record: { fromAccountId: 'a', toAccountId: 'b', amountKurus: 10000, date: TODAY },
  });
});

test('hedeften birikenden fazlası geri alınamaz', () => {
  const take = { direction: 'take', amount: '100', goalId: 'g' } as const;
  expect(readContribution(take, 9999, TODAY).ok).toBe(false);
  expect(readContribution(take, 10000, TODAY)).toMatchObject({ record: { amountKurus: -10000 } });
  expect(readContribution({ ...take, direction: 'add' }, 0, TODAY)).toMatchObject({ record: { amountKurus: 10000 } });
});
