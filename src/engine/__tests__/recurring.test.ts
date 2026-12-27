import { addDueRecurring, dueDates, nextRecurringDate } from '@/engine';
import type { Recurring, Transaction } from '@/shared/types';

const salary: Recurring = {
  id: 'rec-1', type: 'income', amountKurus: 4_500_000, category: 'other', incomeSource: 'salary', day: 31, lastMonth: '2026-10',
};
const records = (recurring: Recurring[], transactions: Transaction[] = []) => ({ recurring, transactions, islands: [] });

test('günü gelen her ay eklenir, kısa ayda ayın son günü sayılır', () => {
  const due = addDueRecurring(records([salary]), '2026-12-31')!;
  expect(due.added.map(({ id, date }) => [id, date])).toEqual([
    ['tx-rec-1-2026-11', '2026-11-30'],
    ['tx-rec-1-2026-12', '2026-12-31'],
  ]);
  expect(due.recurring[0].lastMonth).toBe('2026-12');
  expect(due.added[0]).toMatchObject({ type: 'income', incomeSource: 'salary', amountKurus: 4_500_000, recurringId: 'rec-1' });
});

test('günü gelmeden eklenmez, ikinci çalışmada tekrar eklenmez', () => {
  expect(addDueRecurring(records([salary]), '2026-11-29')).toBeNull();
  const due = addDueRecurring(records([salary]), '2026-11-30')!;
  expect(addDueRecurring({ ...due, islands: [] }, '2026-12-30')).toBeNull();
});

test('kullanıcının sildiği ay geri gelmez, günü değişince aynı ay iki kez eklenmez', () => {
  const due = addDueRecurring(records([salary]), '2026-11-30')!;
  expect(addDueRecurring({ recurring: due.recurring, transactions: [], islands: [] }, '2026-12-01')).toBeNull();
  const moved = [{ ...due.recurring[0], day: 5 }];
  expect(nextRecurringDate(moved[0])).toBe('2026-12-05');
  expect(addDueRecurring({ recurring: moved, transactions: due.transactions, islands: [] }, '2026-12-04')).toBeNull();
});

test('elle yazılmış aynı kayıt varsa yenisi eklenmez, o kayıt düzene bağlanır', () => {
  const typed: Transaction = {
    id: 'tx-9', type: 'income', amountKurus: 4_500_000, category: 'other', incomeSource: 'salary', date: '2026-11-28',
  };
  const due = addDueRecurring(records([salary], [typed]), '2026-11-30')!;
  expect(due.added).toEqual([]);
  expect(due.transactions).toEqual([{ ...typed, recurringId: 'rec-1' }]);
});

test('adası kapalı gider Diğer olur', () => {
  const fuel: Recurring = { id: 'rec-2', type: 'expense', amountKurus: 100, category: 'fuel', day: 1, lastMonth: '2026-11' };
  const [added] = addDueRecurring(records([fuel]), '2026-12-01')!.added;
  expect(added.category).not.toBe('fuel');
});

test('yıl sınırını geçer', () => {
  expect(dueDates({ lastMonth: '2026-11', day: 15 }, '2027-02-14')).toEqual(['2026-12-15', '2027-01-15']);
});
