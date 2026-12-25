import { calculateVillage } from '@/engine';
import { mockInvestments } from '@/shared/mock';
import type { Investment } from '@/shared/types';

import { dragonLevel, newestFirst, pileSize, treasurePiles, treasureTotals } from './treasure';

const gold: Investment = {
  id: 'gold-1',
  name: 'Gram altın',
  kind: 'gold',
  costKurus: 1_200_000,
  currentValueKurus: 1_350_000,
  purchasedAt: '2026-06-15',
};

test.each([
  [0, 1],
  [99_999, 1],
  [100_000, 2],
  [499_999, 2],
  [500_000, 3],
  [999_999, 3],
  [1_000_000, 4],
  [2_499_999, 4],
  [2_500_000, 5],
  [900_000_000, 5],
])('%i kuruşluk yığın %i. boydur', (valueKurus, size) => {
  expect(pileSize(valueKurus)).toBe(size);
});

test('yatırım yoksa in boştur ve ejderha 1. seviyededir', () => {
  expect(treasurePiles([])).toEqual([]);
  expect(dragonLevel([])).toBe(1);
});

test('aynı türdeki yatırımlar tek yığında toplanır', () => {
  const piles = treasurePiles([
    { ...gold, id: 'a', currentValueKurus: 300_000 },
    { ...gold, id: 'b', kind: 'other', currentValueKurus: 50_000 },
    { ...gold, id: 'c', currentValueKurus: 200_000 },
  ]);

  expect(piles).toEqual([
    { kind: 'gold', size: 3, valueKurus: 500_000 },
    { kind: 'other', size: 1, valueKurus: 50_000 },
  ]);
});

test('değer kaybedince yığın küçülür, ejderha aynı kalır', () => {
  const fallen = { ...gold, currentValueKurus: 400_000 };

  expect(treasurePiles([gold])[0].size).toBe(4);
  expect(treasurePiles([fallen])[0].size).toBe(2);
  expect(dragonLevel([fallen])).toBe(dragonLevel([gold]));
});

test('değeri sıfıra inen yatırımın yığını en küçük boyda kalır', () => {
  expect(treasurePiles([{ ...gold, currentValueKurus: 0 }])).toEqual([
    { kind: 'gold', size: 1, valueKurus: 0 },
  ]);
});

test('yatırım silinince yığın küçülür ve ejderhanın seviyesi düşebilir', () => {
  const small = { ...gold, id: 'small', costKurus: 100_000, currentValueKurus: 100_000 };

  expect(treasurePiles([gold, small])[0].size).toBeGreaterThan(treasurePiles([small])[0].size);
  expect(dragonLevel([gold, small])).toBeGreaterThan(dragonLevel([small]));
});

test('ejderha köydeki yatırım binasıyla aynı seviyededir', () => {
  const village = calculateVillage({
    transactions: [],
    budgets: [],
    goals: [],
    investments: mockInvestments,
    previousVillage: null,
    now: '2026-12-15T09:00:00.000Z',
  });

  expect(dragonLevel(mockInvestments)).toBe(village.buildings.investment.level);
});

test('toplamları ve zararı hesaplar', () => {
  expect(treasureTotals(mockInvestments)).toEqual({
    costKurus: 1_700_000,
    valueKurus: 1_822_500,
    profitKurus: 122_500,
  });
  expect(treasureTotals([{ ...gold, currentValueKurus: 1_000_000 }]).profitKurus).toBe(-200_000);
});

test('en son alınan yatırım üstte durur ve asıl liste değişmez', () => {
  const list = [gold, { ...gold, id: 'new', purchasedAt: '2026-09-01' }];

  expect(newestFirst(list).map(({ id }) => id)).toEqual(['new', 'gold-1']);
  expect(list[0].id).toBe('gold-1');
});
