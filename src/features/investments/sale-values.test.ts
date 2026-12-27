import type { Investment } from '@/shared/types';

import { holding, readSale, shareValue, type SaleValues } from './sale-values';

const fund: Investment = {
  id: 'i', name: 'Fon', kind: 'fund', costKurus: 100_000, currentValueKurus: 120_000, purchasedAt: '2026-06-01',
};
const gold: Investment = { ...fund, kind: 'gold', goldCentigrams: 250 };
const values: SaleValues = { part: 'some', quantity: '50', proceeds: '600', accountId: 'bank', soldOn: '27.12.2026' };
const TODAY = '2026-12-27';

test('miktarı bilinen gramla, bilinmeyen yüzdeyle satılır', () => {
  expect(holding(gold)).toEqual({ total: 250, unit: 'gr' });
  expect(readSale(fund, values, TODAY)).toEqual({
    ok: true,
    sale: { share: { sold: 5000, total: 10_000 }, proceedsKurus: 60_000, accountId: 'bank', soldOn: TODAY },
  });
  expect(shareValue(fund, { sold: 5000, total: 10_000 })).toBe(60_000);
});

test('eldekinden fazlası, alıştan önceki ve gelecekteki gün reddedilir', () => {
  const errors = (investment: Investment, next: Partial<SaleValues>) => {
    const result = readSale(investment, { ...values, ...next }, TODAY);
    return result.ok ? {} : result.errors;
  };
  expect(errors(gold, { quantity: '3' }).quantity).toBeDefined();
  expect(errors(fund, { quantity: '101' }).quantity).toBeDefined();
  expect(errors(fund, { quantity: '0' }).quantity).toBeDefined();
  expect(errors(fund, { soldOn: '31.05.2026' }).soldOn).toContain('01.06.2026');
  expect(errors(fund, { soldOn: '28.12.2026' }).soldOn).toBeDefined();
});
