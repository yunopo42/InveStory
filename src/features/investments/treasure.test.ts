import { mockInvestments } from '@/shared/mock';
import type { Investment } from '@/shared/types';

import { dragonStage, newestFirst, pileSize, treasurePiles, treasureTotals } from './treasure';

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

test('yatırım yoksa in boştur ve yumurta kapalıdır', () => {
  expect(treasurePiles([])).toEqual([]);
  expect(dragonStage([])).toBe('egg');
});

test.each([
  [0, 'hatchling'],
  [999_999, 'hatchling'],
  [1_000_000, 'baby'],
  [2_499_999, 'baby'],
  [2_500_000, 'young'],
  [4_999_999, 'young'],
  [5_000_000, 'strong'],
  [900_000_000, 'strong'],
])('%i kuruş yatırılınca ejderha %s evresindedir', (costKurus, stage) => {
  expect(dragonStage([{ ...gold, costKurus }])).toBe(stage);
});

test('ejderhanın evresini bütün yatırımların toplamı belirler, değer kaybı küçültmez', () => {
  const list = [
    { ...gold, costKurus: 1_500_000, currentValueKurus: 100_000 },
    { ...gold, id: 'fund', kind: 'fund' as const, costKurus: 1_000_000, currentValueKurus: 0 },
  ];

  expect(dragonStage(list)).toBe('young');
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

test('değer kaybedince yığın küçülür', () => {
  const fallen = { ...gold, currentValueKurus: 400_000 };

  expect(treasurePiles([gold])[0].size).toBe(4);
  expect(treasurePiles([fallen])[0].size).toBe(2);
});

test('değeri sıfıra inen yatırımın yığını en küçük boyda kalır', () => {
  expect(treasurePiles([{ ...gold, currentValueKurus: 0 }])).toEqual([
    { kind: 'gold', size: 1, valueKurus: 0 },
  ]);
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
