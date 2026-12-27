import { cardGaps, settlePlaceholders } from '@/engine';
import type { Account, Statement, Transaction } from '@/shared/types';

const card: Account = { id: 'card', name: 'Kart', kind: 'card', openingBalanceKurus: 0 };
const bank: Account = { id: 'bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 0 };
const statement = (receivedOn: string): Statement => ({
  id: 'st', title: 'Ekstre', source: 'file', accountId: 'card', receivedOn, lineCount: 1, knownCount: 0,
});
const spend = (id: string, amountKurus: number, date: string, more: Partial<Transaction> = {}): Transaction => ({
  id, type: 'expense', amountKurus, category: 'other', accountId: 'card', date, ...more,
});

test('fazla ödenmiş kart ve geciken ekstre bulunur', () => {
  const today = '2026-12-27';
  expect(cardGaps([{ account: card, balanceKurus: 500 }, { account: bank, balanceKurus: 900 }], [], today)).toEqual([
    { account: card, hiddenKurus: 500, late: false },
  ]);
  expect(cardGaps([{ account: card, balanceKurus: -500 }], [], today)).toEqual([]);
  expect(cardGaps([{ account: card, balanceKurus: -500 }], [statement('2026-12-01')], today)).toEqual([]);
  expect(cardGaps([{ account: card, balanceKurus: -500 }], [statement('2026-11-01')], today)).toEqual([
    { account: card, hiddenKurus: 0, late: true },
  ]);
});

test('ekstreden gelen satırlar yer tutan kaydı küçültür, sonra siler', () => {
  const whole = spend('p', 1000, '2026-12-20', { placeholder: true });
  const other = spend('o', 70, '2026-12-01');
  const lines = [
    spend('a', 300, '2026-12-05'),
    spend('b', 50, '2026-12-06', { refund: true }),
    spend('c', 400, '2026-12-21'),
    spend('d', 400, '2026-12-05', { accountId: 'bank' }),
  ];
  expect(settlePlaceholders([whole, other], lines)).toEqual([{ ...whole, amountKurus: 700 }, other]);
  expect(settlePlaceholders([whole, other], [spend('a', 1200, '2026-12-05')])).toEqual([other]);
});
