import AsyncStorage from '@react-native-async-storage/async-storage';

import { mockVillage } from '@/shared/mock';
import { storage } from '@/shared/storage';
import type { VillageState } from '@/shared/types';

import { loadVillage } from './load-village';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

beforeEach(() => AsyncStorage.clear());

test('kayıt yoksa örnek köyü gösterir', async () => {
  expect(await loadVillage()).toEqual(mockVillage);
});

test('kayıtlı köy varsa onu gösterir', async () => {
  const saved: VillageState = {
    ...mockVillage,
    buildings: { ...mockVillage.buildings, bank: { type: 'bank', level: 5, condition: 'good' } },
  };
  await storage.village.set(saved);

  expect(await loadVillage()).toEqual(saved);
});
