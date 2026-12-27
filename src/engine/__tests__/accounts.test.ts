import type { Account, Transaction } from '@/shared/types';

import { accountBalances, periodReport, untilNextDay, type AccountBalance } from '..';

const bank: Account = {
  id: 'bank',
  name: 'Banka',
  kind: 'bank',
  openingBalanceKurus: 1_250_000,
  openingDate: '2026-12-26',
};
const spent = (id: string, date: string, amountKurus: number): Transaction => ({
  id,
  type: 'expense',
  amountKurus,
  category: 'market',
  accountId: 'bank',
  date,
});
const records = {
  accounts: [bank],
  transactions: [spent('old', '2026-11-03', 34_560), spent('mid', '2026-12-10', 50_000), spent('new', '2026-12-26', 10_000)],
  transfers: [],
  investments: [],
  sales: [],
};
const of = (balances: AccountBalance[], id: string) =>
  balances.find(({ account }) => account.id === id)?.balanceKurus;

describe('açılış günü', () => {
  test('bugünkü parayı yazdıktan sonra okutulan eski ekstre bakiyeyi yeniden azaltmaz', () => {
    expect(of(accountBalances(records), 'bank')).toBe(1_240_000);
  });

  test('günü yazılmamış eski hesapta bütün kayıtlar sayılır', () => {
    const { openingDate: _, ...undated } = bank;
    expect(of(accountBalances({ ...records, accounts: [undated] }), 'bank')).toBe(1_155_440);
  });

  test('transfer yalnızca parası sonradan sayılan hesapta yok sayılır', () => {
    const cash: Account = { id: 'cash', name: 'Nakit', kind: 'cash', openingBalanceKurus: 0 };
    const transfers = [
      { id: 't', fromAccountId: 'bank', toAccountId: 'cash', amountKurus: 40_000, date: '2026-12-01' },
    ];
    const balances = accountBalances({ ...records, accounts: [bank, cash], transactions: [], transfers });
    expect(of(balances, 'bank')).toBe(1_250_000);
    expect(of(balances, 'cash')).toBe(40_000);
  });

  test('geçmiş dönemin sonundaki para, aradaki harcamalar geri eklenerek bulunur', () => {
    const input = {
      ...records,
      budgets: [],
      goals: [],
      contributions: [],
      targets: [],
      payments: [],
      islands: [],
      startDay: 1,
      today: '2026-12-26',
    };
    const november = periodReport(input, '2026-11');
    expect(november.saved.bank).toBe(1_300_000);
    expect(november.change.bank).toBe(-34_560);
    const december = periodReport(input, '2026-12');
    expect(december.saved.bank).toBe(1_240_000);
    expect(december.change.bank).toBe(-60_000);
  });
});

test('sıradaki güne kalan süre Türkiye saatiyle bulunur', () => {
  expect(untilNextDay('2026-12-31T20:59:00.000Z')).toBe(60_000);
  expect(untilNextDay('2026-12-31T21:00:00.000Z')).toBe(86_400_000);
});
