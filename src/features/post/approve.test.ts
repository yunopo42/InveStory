import { accountBalances, DEFAULT_ACCOUNT_ID, withDefaultAccount } from '@/engine';
import { emptySnapshot } from '@/shared/storage/backup';
import type { Snapshot } from '@/shared/storage';
import type { Draft, Statement } from '@/shared/types';

import { approveDrafts, confirmSame, NEW_CARD_ID } from './approve';

const draft = (change: Partial<Draft>): Draft => ({
  id: 'd',
  statementId: 's',
  kind: 'expense',
  amountKurus: 100,
  date: '2026-12-10',
  title: 'Migros',
  category: 'market',
  accountId: DEFAULT_ACCOUNT_ID,
  doubts: [],
  candidates: [],
  ...change,
});
const payment = draft({ id: 'pay', kind: 'card-payment', amountKurus: 500_000 });
const purchase = draft({ id: 'buy', amountKurus: 300_000, accountId: NEW_CARD_ID, statementId: 'card' });
const statement: Statement = {
  id: 'card',
  title: 'Kart ekstresi',
  source: 'mail',
  accountId: NEW_CARD_ID,
  receivedOn: '2026-12-20',
  lineCount: 2,
  knownCount: 0,
  cardDebtKurus: 500_000,
};
const start: Snapshot = {
  ...emptySnapshot,
  accounts: withDefaultAccount([]).map((account) => ({ ...account, openingBalanceKurus: 2_000_000 })),
};
const approve = (records: Snapshot, ...list: Draft[]): Snapshot => ({
  ...records,
  ...approveDrafts(list.map((item) => ({ draft: item })), records, ['home', 'dragon']),
});
const balances = (records: Snapshot) => accountBalances(records).map(({ balanceKurus }) => balanceKurus);

describe('ilk kart hesabı', () => {
  const records = { ...start, statements: [statement], drafts: [payment, purchase] };

  test('satırlar hangi sırayla onaylanırsa onaylansın aynı borçla açılır', () => {
    const together = approve(records, payment, purchase);
    const paymentFirst = approve(approve(records, payment), purchase);
    const purchaseFirst = approve(approve(records, purchase), payment);
    expect(balances(together)).toEqual([1_500_000, -300_000]);
    expect(balances(paymentFirst)).toEqual(balances(together));
    expect(balances(purchaseFirst)).toEqual(balances(together));
  });

  test('yalnızca banka dökümü varsa ödenen borç para gibi görünmez', () => {
    const later = draft({ id: 'pay-2', kind: 'card-payment', amountKurus: 200_000, date: '2026-12-24' });
    expect(balances(approve({ ...start, drafts: [payment] }, payment))).toEqual([1_500_000, 0]);
    // Sonraki ödeme önce onaylansa da borç ilk ödemeninkidir.
    const reversed = approve(approve({ ...start, drafts: [payment, later] }, later), payment);
    expect(reversed.accounts.at(-1)?.openingBalanceKurus).toBe(-500_000);
  });
});

test('parası sayılmış hesaptan eskiden çekilen nakit, yeni para gibi eklenmez', () => {
  const [bank] = start.accounts;
  const records = { ...start, accounts: [{ ...bank, openingDate: '2026-12-26' }] };
  const cash = draft({ id: 'atm', kind: 'cash', amountKurus: 40_000, date: '2026-11-20' });
  expect(balances(approve(records, cash))).toEqual([2_000_000, 0]);
});

test('"aynısı" denince her ay eklenen kaydın tutarı bankadakine döner, elle yazılan değişmez', () => {
  const row = draft({ id: 'row', amountKurus: 120, date: '2026-12-11', candidates: ['tx'] });
  const typed = { id: 'tx', type: 'expense' as const, amountKurus: 100, category: 'market' as const, date: '2026-12-10' };
  const regular = { ...typed, recurringId: 'rec' };
  const answer = (transaction: typeof typed) =>
    confirmSame(row, { ...start, drafts: [row], transactions: [transaction] });
  expect(answer(regular)).toEqual({
    drafts: [],
    transactions: [{ ...regular, amountKurus: 120, date: '2026-12-11', accountId: DEFAULT_ACCOUNT_ID }],
  });
  expect(answer(typed).transactions).toEqual([typed]);
});

test('onaylanan kart satırları tek kayıt yazılmış kart harcamasını küçültür', () => {
  const whole = {
    id: 'p', type: 'expense' as const, amountKurus: 500, category: 'other' as const,
    accountId: DEFAULT_ACCOUNT_ID, placeholder: true as const, date: '2026-12-20',
  };
  const row = draft({ id: 'row' });
  const { transactions } = approve({ ...start, drafts: [row], transactions: [whole] }, row);
  expect(transactions.reduce((sum, { amountKurus }) => sum + amountKurus, 0)).toBe(500);
});
