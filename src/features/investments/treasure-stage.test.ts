import { dragonStages, type DragonStage } from '@/assets/images/dragons/manifest';
import { mockInvestments } from '@/shared/mock';

import { treasureStage } from './treasure-stage';

const dragonAt = (costKurus: number) =>
  treasureStage([{ ...mockInvestments[0], costKurus }])[0].picture;

test('hazine boşsa yalnızca kapalı yumurta görünür', () => {
  expect(treasureStage([]).map(({ picture }) => picture)).toEqual([dragonStages.egg]);
});

test.each<[number, DragonStage]>([
  [10_000, 'hatchling'],
  [1_000_000, 'baby'],
  [2_500_000, 'young'],
  [5_000_000, 'strong'],
])('%i kuruş yatırılınca %s görünür', (costKurus, stage) => {
  expect(dragonAt(costKurus)).toBe(dragonStages[stage]);
});

test('her türün yığını ejderhanın yanına dizilir', () => {
  const kinds = new Set(mockInvestments.map(({ kind }) => kind));

  expect(treasureStage(mockInvestments)).toHaveLength(1 + kinds.size);
});
