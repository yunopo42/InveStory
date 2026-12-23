import AsyncStorage from '@react-native-async-storage/async-storage';

import type { VillageState } from '@/shared/types';

import type { Repository, Storage } from './types';

const KEY_PREFIX = 'investory:';

async function read<T>(key: string): Promise<T | null> {
  const json = await AsyncStorage.getItem(KEY_PREFIX + key);
  return json === null ? null : (JSON.parse(json) as T);
}

async function write(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(KEY_PREFIX + key, JSON.stringify(value));
}

function createRepository<T extends { id: string }>(key: string): Repository<T> {
  const list = async () => (await read<T[]>(key)) ?? [];

  // Liste tek anahtarda durduğu için yazmalar sıraya girer; yoksa eşzamanlı kayıtlar birbirini ezer.
  let queue: Promise<void> = Promise.resolve();
  const update = (change: (items: T[]) => T[]) => {
    const result = queue.then(async () => write(key, change(await list())));
    queue = result.catch(() => {});
    return result;
  };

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
  transactions: createRepository('transactions'),
  budgets: createRepository('budgets'),
  investments: createRepository('investments'),
  goals: createRepository('goals'),
  village: {
    get: () => read<VillageState>('village'),
    set: (state) => write('village', state),
  },
};
