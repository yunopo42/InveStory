import { apexDragonPictures, dragonPictures } from '@/assets/images/places/manifest';
import { mockInvestments } from '@/shared/mock';
import type { BuildingLevel } from '@/shared/types';

import { treasureStage } from './treasure-stage';

const dragonAt = (level: BuildingLevel, investments = mockInvestments) =>
  treasureStage(investments, level)[0].picture;

test.each<BuildingLevel>([1, 2, 3, 4])('%i. seviyede bildik ejderha görünür', (level) => {
  expect(dragonAt(level)).toBe(dragonPictures.awake);
  expect(dragonAt(level, [])).toBe(dragonPictures.asleep);
});

test('5. seviyede zirve ejderhası görünür, hazine boşsa uyur', () => {
  expect(dragonAt(5)).toBe(apexDragonPictures.awake);
  expect(dragonAt(5, [])).toBe(apexDragonPictures.asleep);
});
