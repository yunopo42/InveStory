import { matchLines, type StatementLine } from '@/engine';
import type { Transaction, Transfer } from '@/shared/types';

const spent = (id: string, amountKurus: number, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  type: 'expense',
  amountKurus,
  category: 'market',
  date,
  ...extra,
});
const line = (amountKurus: number, date: string, extra: Partial<StatementLine> = {}): StatementLine => ({
  kind: 'expense',
  amountKurus,
  date,
  ...extra,
});
const match = (lines: StatementLine[], transactions: Transaction[], transfers: Transfer[] = []) =>
  matchLines(lines, { transactions, transfers });

test('tutar aynı, tarih en fazla 3 gün farklıysa kayıtlıdır', () => {
  const records = [spent('a', 100, '2026-12-10')];
  expect(match([line(100, '2026-12-13')], records)).toEqual([{ kind: 'known', recordId: 'a' }]);
  expect(match([line(100, '2026-12-14')], records)).toEqual([{ kind: 'missing' }]);
  expect(match([line(101, '2026-12-10')], records)).toEqual([{ kind: 'missing' }]);
});

test('bir kayıt yalnızca bir satırla eşleşir', () => {
  const result = match([line(100, '2026-12-10'), line(100, '2026-12-10')], [spent('a', 100, '2026-12-10')]);
  expect(result).toEqual([{ kind: 'known', recordId: 'a' }, { kind: 'missing' }]);
});

test('aynı günde aynı tutarda eşit sayıda satır ve kayıt sorulmadan eşleşir', () => {
  const result = match(
    [line(100, '2026-12-10'), line(100, '2026-12-10')],
    [spent('a', 100, '2026-12-10'), spent('b', 100, '2026-12-10')]
  );
  expect(result.map((item) => item.kind)).toEqual(['known', 'known']);
  expect(new Set(result.map((item) => item.kind === 'known' && item.recordId)).size).toBe(2);
});

test('birden fazla aday varsa sorulur, günü tutan aday öndedir', () => {
  const records = [spent('a', 100, '2026-12-09'), spent('b', 100, '2026-12-11')];
  expect(match([line(100, '2026-12-10')], records)).toEqual([{ kind: 'ask', recordIds: ['a', 'b'] }]);
  expect(match([line(100, '2026-12-11')], records)).toEqual([{ kind: 'known', recordId: 'b' }]);
  expect(match([line(100, '2026-12-10'), line(100, '2026-12-11')], records)).toEqual([
    { kind: 'known', recordId: 'a' },
    { kind: 'known', recordId: 'b' },
  ]);
});

test('gider, iade, gelir ve transfer birbiriyle eşleşmez', () => {
  const records = [
    spent('refund', 100, '2026-12-10', { refund: true }),
    spent('income', 100, '2026-12-10', { type: 'income' }),
  ];
  const transfer = { id: 'tr', fromAccountId: 'x', toAccountId: 'y', amountKurus: 100, date: '2026-12-10' };
  const kinds = ['expense', 'refund', 'income', 'transfer'] as const;
  expect(match(kinds.map((kind) => line(100, '2026-12-10', { kind })), records, [transfer])).toEqual([
    { kind: 'missing' },
    { kind: 'known', recordId: 'refund' },
    { kind: 'known', recordId: 'income' },
    { kind: 'known', recordId: 'tr' },
  ]);
});

test('taksitin tamamı tek kayıt olarak yazılmışsa sorulur', () => {
  const records = [spent('phone', 600_001, '2026-10-05')];
  const installment = { number: 3, count: 6 };
  expect(match([line(100_000, '2026-12-05', { installment })], records)).toEqual([
    { kind: 'ask', recordIds: ['phone'] },
  ]);
  expect(match([line(100_000, '2026-12-05')], records)).toEqual([{ kind: 'missing' }]);
});

test('her ay eklenen kaydın bankadaki tutarı biraz farklıysa sorulur', () => {
  const bill = spent('bill', 50_000, '2026-12-10', { recurringId: 'rec' });
  expect(match([line(58_000, '2026-12-11')], [bill])).toEqual([{ kind: 'ask', recordIds: ['bill'] }]);
  expect(match([line(90_000, '2026-12-11')], [bill])).toEqual([{ kind: 'missing' }]);
  expect(match([line(58_000, '2026-12-11')], [{ ...bill, recurringId: undefined }])).toEqual([{ kind: 'missing' }]);
});

test('yer tutan kart harcaması satırla eşleşmez', () => {
  const whole = spent('p', 100, '2026-12-10', { placeholder: true });
  expect(match([line(100, '2026-12-10')], [whole])).toEqual([{ kind: 'missing' }]);
});
