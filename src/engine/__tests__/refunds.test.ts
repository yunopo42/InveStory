import { accountBalances, periodFlow, spendingSummary, spentIn } from '@/engine';
import type { Transaction } from '@/shared/types';

const record = (amountKurus: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: `${amountKurus}-${extra.date ?? ''}-${extra.refund ?? ''}`,
  type: 'expense',
  amountKurus,
  category: 'clothing',
  accountId: 'card',
  date: '2026-12-10',
  ...extra,
});

test('iade harcamayı azaltır, gelir sayılmaz', () => {
  const transactions = [record(50_000), record(20_000, { refund: true })];
  expect(spentIn('clothing', transactions, '2026-12', 1)).toBe(30_000);
  expect(periodFlow(transactions, '2026-12', 1)).toEqual({ incomeKurus: 0, expenseKurus: 30_000 });
  const summary = spendingSummary(
    'clothing',
    { transactions, budgets: [{ id: 'b', category: 'clothing', limitKurus: 40_000, month: '2026-12' }], payments: [], contributions: [] },
    '2026-12',
    1
  );
  expect(summary).toMatchObject({ spentKurus: 30_000, savedKurus: 10_000, status: 'on-track' });
});

test('geçen dönemin iadesi harcamayı eksiye indirmez', () => {
  expect(spentIn('clothing', [record(20_000, { refund: true })], '2026-12', 1)).toBe(0);
});

test('kart hesabının borcu harcamayla artar, iade ve ödemeyle azalır', () => {
  const balances = accountBalances({
    accounts: [
      { id: 'bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 100_000 },
      { id: 'card', name: 'Kart', kind: 'card', openingBalanceKurus: -10_000 },
    ],
    transactions: [record(50_000), record(20_000, { refund: true })],
    transfers: [{ id: 't', fromAccountId: 'bank', toAccountId: 'card', amountKurus: 15_000, date: '2026-12-15' }],
    investments: [],
    sales: [],
  });
  const balanceOf = (id: string) => balances.find(({ account }) => account.id === id)?.balanceKurus;
  expect(balanceOf('bank')).toBe(85_000);
  expect(balanceOf('card')).toBe(-25_000);
});
