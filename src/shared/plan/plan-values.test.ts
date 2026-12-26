import { budgetFor, targetProgress } from '@/engine';
import type { Budget } from '@/shared/types';

import { pullBudgets, readTarget, withTarget } from './plan-values';
import { targetHint } from './target-text';

const TODAY = '2026-12-26';

test('hedef, birikmiş paradan büyük olmalıdır', () => {
  expect(readTarget('1.000', 50_000)).toEqual({ kurus: 100_000 });
  expect(readTarget('500', 50_000).error).toContain('500 TL');
  expect(readTarget('bin', 0).error).toBeDefined();
  expect(readTarget('0', -100).error).toBeDefined();
});

test('ilk hedef eldeki paradan başlar, değiştirmek ilerlemeyi korur', () => {
  const first = withTarget([], 'bank', 300_000, 100_000, '2026-12-01');
  expect(first).toMatchObject([{ building: 'bank', targetKurus: 300_000, fromKurus: 100_000 }]);

  const changed = withTarget(first, 'bank', 500_000, 200_000, TODAY);
  expect(changed).toEqual([{ ...first[0], targetKurus: 500_000 }]);
  expect(targetProgress('bank', changed, 200_000, TODAY)).toMatchObject({ percent: 25, stars: 0 });
});

test('para azaldıysa daha küçük hedef yeniden baştan ölçülür', () => {
  const first = withTarget([], 'bank', 300_000, 100_000, TODAY);
  const changed = withTarget(first, 'bank', 80_000, 20_000, TODAY);
  expect(changed).toMatchObject([{ targetKurus: 80_000, fromKurus: 20_000 }]);
  expect(targetProgress('bank', changed, 20_000, TODAY).percent).toBe(0);
});

test('dolan hedefin yanına yenisi eklenir, diğer bina etkilenmez', () => {
  const targets = withTarget(
    withTarget([], 'bank', 100_000, 0, TODAY),
    'investment',
    400_000,
    0,
    TODAY
  );
  const next = withTarget(targets, 'bank', 500_000, 120_000, TODAY);
  expect(next).toHaveLength(3);
  expect(targetProgress('bank', next, 120_000, TODAY)).toMatchObject({ percent: 0, stars: 1, reached: false });
  expect(targetProgress('investment', next, 0, TODAY)).toMatchObject({ percent: 0, stars: 0 });
});

test('dönemin günü geriye kayınca ilerideki bütçe bu döneme çekilir', () => {
  const budgets: Budget[] = [
    { id: 'a', category: 'market', limitKurus: 100, month: '2026-11' },
    { id: 'b', category: 'market', limitKurus: 200, month: '2026-12' },
    { id: 'c', category: 'housing', limitKurus: 300, month: '2026-12' },
  ];
  const pulled = pullBudgets(budgets, '2026-11');
  expect(budgetFor('market', pulled, '2026-11')?.limitKurus).toBe(200);
  expect(budgetFor('housing', pulled, '2026-11')?.limitKurus).toBe(300);
  expect(pulled.every((item) => item.month <= '2026-11')).toBe(true);
  expect(pullBudgets(budgets, '2026-12')).toEqual(budgets);
});

test('hedef cümlesi sonraki seviyeyi söyler', () => {
  expect(targetHint({ percent: null, level: 1 })).toContain('hedef koy');
  expect(targetHint({ percent: 34, level: 2 })).toBe('Hedefin %34 tamam. %50 olunca 3. seviyeye çıkar.');
  expect(targetHint({ percent: 100, level: 5 })).toContain('yeni hedef');
});
