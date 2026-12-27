import { emptySnapshot } from '@/shared/storage/backup';
import type { Snapshot } from '@/shared/storage';
import type { Account, Transaction } from '@/shared/types';

import { approveDrafts } from './approve';
import { needsAnswer, prepareImport } from './prepare-import';
import { readStatementText } from './reading/read-statement';

const TODAY = '2026-12-26';
const accounts: Account[] = [
  { id: 'bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 0 },
  { id: 'card', name: 'Kart', kind: 'card', openingBalanceKurus: 0 },
];
const reading = readStatementText(
  `Kredi kartı hesap özeti
02.12.2026   MIGROS   100,00
05.12.2026   ZÜMRÜT DAN LTD   200,00
06.12.2026   SHELL   300,00
07.12.2026   NAKIT AVANS   400,00
10.12.2026   ÖDEME TEŞEKKÜR   500,00-
12.12.2026   HEPSIBURADA IADE   60,00-`,
  TODAY
);
const spent = (id: string, tl: number, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  type: 'expense',
  amountKurus: tl * 100,
  category: 'market',
  date,
  ...extra,
});
const plan = (records: Partial<Snapshot> = {}) =>
  prepareImport({
    reading,
    contentId: 'st-1',
    source: 'file',
    accountId: 'card',
    records: { ...emptySnapshot, accounts, ...records },
    today: TODAY,
  });

test('yalnızca eksik satırlar taslak olur', () => {
  const { statement, drafts, knownIds, otherAccountIds } = plan({
    transactions: [spent('m', 100, '2026-12-01', { accountId: 'bank' })],
  });
  expect(knownIds).toEqual(['m']);
  expect(otherAccountIds).toEqual(['m']);
  expect(drafts).toHaveLength(5);
  expect(statement).toEqual({
    id: 'st-1',
    title: 'Aralık 2026 kart ekstresi',
    source: 'file',
    accountId: 'card',
    receivedOn: TODAY,
    lineCount: 6,
    knownCount: 1,
  });
});

test('birden fazla aday varsa sorulur, cevapsız onaylanmaz', () => {
  const { drafts } = plan({ transactions: [spent('a', 100, '2026-12-01'), spent('b', 100, '2026-12-03')] });
  expect(drafts[0].candidates).toEqual(['a', 'b']);
  expect(needsAnswer(drafts[0])).toBe(true);
});

test('onay bekleyen taslak ikinci kez açılmaz', () => {
  const { drafts } = plan();
  expect(plan({ drafts: drafts.map((draft) => ({ ...draft, id: `mail-${draft.id}` })) }).drafts).toEqual([]);
});

test('işyeri kuralı kategoriyi bilir ve soru sormaz', () => {
  const { drafts } = plan({ merchantRules: [{ id: 'r', merchant: 'zumrut dan', category: 'clothing' }] });
  expect(drafts[1]).toMatchObject({ title: 'Zümrüt Dan', category: 'clothing', doubts: [] });
});

describe('onaylayınca', () => {
  const records = { ...emptySnapshot, accounts };
  const { drafts } = plan();
  const approve = (list = drafts, islands: ('home' | 'dragon' | 'car')[] = ['home', 'dragon']) =>
    approveDrafts(list.map((draft) => ({ draft })), { ...records, drafts }, islands);

  test('harcama ve iade kayıt, ödeme ve nakit transfer olur', () => {
    const result = approve();
    expect(result.transactions).toMatchObject([
      { category: 'market', accountId: 'card', note: 'Migros', amountKurus: 10000 },
      { category: 'other', note: 'Zümrüt Dan' },
      { category: 'transport', note: 'Shell' },
      { category: 'clothing', refund: true, amountKurus: 6000 },
    ]);
    expect(result.transfers).toMatchObject([
      { fromAccountId: 'card', toAccountId: 'acc-cash-auto', amountKurus: 40000 },
      { fromAccountId: 'bank', toAccountId: 'card', amountKurus: 50000 },
    ]);
    expect(result.accounts?.at(-1)).toMatchObject({ id: 'acc-cash-auto', name: 'Nakit', kind: 'cash' });
    expect(result.drafts).toEqual([]);
  });

  test('araba adası açıksa yakıt kendi binasına yazılır', () => {
    expect(approve(drafts, ['home', 'dragon', 'car']).transactions?.[2].category).toBe('fuel');
  });

  test('iki kez onaylanan taslak iki kayıt olmaz', () => {
    const once = approve();
    const twice = approveDrafts(
      drafts.map((draft) => ({ draft })),
      { ...records, ...once, drafts } as Snapshot,
      ['home', 'dragon']
    );
    expect(twice.transactions).toHaveLength(4);
    expect(twice.transfers).toHaveLength(2);
  });

  test('kullanıcının seçtiği kategori işyeriyle hatırlanır, kendi tahmini hatırlanmaz', () => {
    const chosen = { ...drafts[1], title: 'Danışmanlık', category: 'education' as const, doubts: [] };
    const result = approveDrafts([{ draft: chosen, readAs: 'Zümrüt Dan' }, { draft: drafts[0] }], records, ['home']);
    expect(result.merchantRules).toEqual([{ id: 'rule-zumrut-dan', merchant: 'zumrut dan', category: 'education' }]);
  });
});
