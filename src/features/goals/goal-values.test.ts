import type { Goal } from '@/shared/types';

import { goalValues, readGoal } from './goal-values';

const TODAY = '2026-12-25';
const goal: Goal = {
  id: 'g',
  title: 'Avrupa gezisi',
  targetKurus: 5_000_000,
  dueDate: '2027-07-01',
  structure: 'ship',
};

test('hedef değişmeden geri okunur', () => {
  const { id, ...record } = goal;
  expect(readGoal(goalValues(goal), TODAY)).toEqual({ ok: true, goal: record });
});

test('tarih boş bırakılabilir', () => {
  const result = readGoal({ ...goalValues(goal), dueDate: ' ' }, TODAY);
  expect(result).toEqual({
    ok: true,
    goal: { title: 'Avrupa gezisi', targetKurus: 5_000_000, structure: 'ship' },
  });
});

test('ad, tutar ve tarih denetlenir', () => {
  const values = { title: ' ', target: 'çok', dueDate: '24.12.2026', structure: 'ship' as const };
  const result = readGoal(values, TODAY);
  expect(result.ok ? [] : Object.keys(result.errors)).toEqual(['title', 'target', 'dueDate']);
});

test('tarihi geçmiş hedefin başka alanı düzenlenebilir', () => {
  const old = { ...goal, dueDate: '2026-01-01' };
  expect(readGoal(goalValues(old), TODAY, old).ok).toBe(true);
  expect(readGoal(goalValues(old), TODAY).ok).toBe(false);
});
