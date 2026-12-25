import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ExchangeRates, GoldPrice, Preferences, VillageState } from '@/shared/types';

import type { Repository, Storage } from './types';

const KEY_PREFIX = 'investory:';

async function read<T>(key: string): Promise<T | null> {
  const json = await AsyncStorage.getItem(KEY_PREFIX + key);
  return json === null ? null : (JSON.parse(json) as T);
}

async function write(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(KEY_PREFIX + key, JSON.stringify(value));
}

// Liste tek anahtarda durduğu için yazmalar sıraya girer; yoksa eşzamanlı kayıtlar birbirini ezer.
let queue: Promise<void> = Promise.resolve();
function inOrder(task: () => Promise<void>): Promise<void> {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

function createRepository<T extends { id: string }>(key: string): Repository<T> {
  const list = async () => (await read<T[]>(key)) ?? [];

  const update = (change: (items: T[]) => T[]) => inOrder(async () => write(key, change(await list())));

  return {
    list,
    save: (item) =>
      update((items) =>
        items.some(({ id }) => id === item.id)
          ? items.map((existing) => (existing.id === item.id ? item : existing))
          : [...items, item]
      ),
    remove: (id) => update((items) => items.filter((item) => item.id !== id)),
  };
}

export const asyncStorage: Storage = {
  accounts: createRepository('accounts'),
  transactions: createRepository('transactions'),
  transfers: createRepository('transfers'),
  budgets: createRepository('budgets'),
  investments: createRepository('investments'),
  goals: createRepository('goals'),
  contributions: createRepository('contributions'),
  village: {
    get: () => read<VillageState>('village'),
    set: (state) => write('village', state),
  },
  preferences: {
    get: () => read<Preferences>('preferences'),
    set: (preferences) => write('preferences', preferences),
  },
  exchangeRates: {
    get: () => read<ExchangeRates>('exchangeRates'),
    set: (rates) => write('exchangeRates', rates),
  },
  goldPrice: {
    get: () => read<GoldPrice>('goldPrice'),
    set: (price) => write('goldPrice', price),
  },
  replaceAll: (snapshot) =>
    inOrder(() =>
      AsyncStorage.multiSet(
        Object.entries(snapshot).map(([key, value]) => [KEY_PREFIX + key, JSON.stringify(value)])
      )
    ),
};
