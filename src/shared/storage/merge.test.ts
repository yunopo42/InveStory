import type { Account, Transaction } from '@/shared/types';

import { emptyDocument, hasVillage, isSame, readDocument, writeDocument } from './document';
import { mergeDocuments } from './merge';
import type { Snapshot, VillageDocument } from './types';

const bank: Account = { id: 'acc-bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 0 };
const spend = (id: string, amountKurus = 100): Transaction => ({
  id,
  type: 'expense',
  amountKurus,
  category: 'market',
  accountId: bank.id,
  date: '2026-12-20',
});
const village = (snapshot: Partial<Snapshot>): VillageDocument => ({
  ...emptyDocument,
  snapshot: { ...emptyDocument.snapshot, ...snapshot },
});

test('aynı kaydı ikisi de değiştirdiyse bu cihazdaki kalır', () => {
  const merged = mergeDocuments(
    village({ transactions: [spend('a')] }),
    village({ transactions: [spend('a', 200)] }),
    village({ transactions: [spend('a', 300)] })
  );
  expect(merged.snapshot.transactions).toEqual([spend('a', 200)]);
});

test('öteki cihazın değiştirdiği kayıt burada silindiyse geri gelir', () => {
  const merged = mergeDocuments(
    village({ transactions: [spend('a'), spend('b')] }),
    village({ transactions: [] }),
    village({ transactions: [spend('a', 300), spend('b')] })
  );
  expect(merged.snapshot.transactions).toEqual([spend('a', 300)]);
});

test('öteki cihazın sildiği hesapta yeni kayıt varsa hesap durur', () => {
  const merged = mergeDocuments(
    village({ accounts: [bank] }),
    village({ accounts: [bank], transactions: [spend('a')] }),
    village({ accounts: [] })
  );
  expect(merged.snapshot.accounts).toEqual([bank]);
});

test('tercihlerin her biri ayrı birleşir', () => {
  const { preferences } = emptyDocument;
  const merged = mergeDocuments(
    emptyDocument,
    { ...emptyDocument, preferences: { ...preferences, villageName: 'Yeni ad' } },
    { ...emptyDocument, preferences: { ...preferences, periodStartDay: 10, villageName: 'Öteki ad' } }
  );
  expect(merged.preferences).toEqual({ ...preferences, villageName: 'Yeni ad', periodStartDay: 10 });
});

test('alan sırası içeriği değiştirmez', () => {
  expect(isSame({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toBe(true);
  expect(isSame({ a: 1, b: [1, 2] }, { b: [2, 1], a: 1 })).toBe(false);
});

test('hesaba yazılan köy aynen okunur, posta adresi de gelir', () => {
  const document: VillageDocument = {
    preferences: { ...emptyDocument.preferences, mailbox: { address: 'a@ornek.com', token: 'anahtar' }, avatar: 'fan' },
    snapshot: village({ accounts: [bank], transactions: [spend('a')] }).snapshot,
  };
  expect(readDocument(JSON.parse(JSON.stringify(writeDocument(document)))).document).toEqual(document);
});

test('boş köy taşınmaya değer sayılmaz', () => {
  expect(hasVillage(emptyDocument)).toBe(false);
  expect(hasVillage(village({ accounts: [bank] }))).toBe(true);
});
