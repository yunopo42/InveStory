import AsyncStorage from '@react-native-async-storage/async-storage';

import { mockTransactions, mockVillage } from '@/shared/mock';
import { storage } from '@/shared/storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const [first, second] = mockTransactions;

beforeEach(() => AsyncStorage.clear());

test('kayıt yokken boş liste ve null döner', async () => {
  expect(await storage.transactions.list()).toEqual([]);
  expect(await storage.village.get()).toBeNull();
});

test('aynı anda kaydedilen işlemlerin ikisi de saklanır', async () => {
  await Promise.all([storage.transactions.save(first), storage.transactions.save(second)]);

  expect(await storage.transactions.list()).toEqual([first, second]);
});

test('aynı id ile kaydetmek kaydı günceller', async () => {
  const updated = { ...first, amountKurus: 9900 };
  await storage.transactions.save(first);
  await storage.transactions.save(updated);

  expect(await storage.transactions.list()).toEqual([updated]);
});

test('işlemi siler', async () => {
  await storage.transactions.save(first);
  await storage.transactions.save(second);
  await storage.transactions.remove(first.id);

  expect(await storage.transactions.list()).toEqual([second]);
});

test('köyü saklar', async () => {
  await storage.village.set(mockVillage);

  expect(await storage.village.get()).toEqual(mockVillage);
});
