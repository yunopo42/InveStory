import AsyncStorage from '@react-native-async-storage/async-storage';

import { defaultPreferences } from '@/shared/preferences/default-preferences';
import type { ExchangeRates, GoldPrice, Preferences } from '@/shared/types';

import type { ChangeSource, Repository, Snapshot, Storage, SyncPoint, VillageDocument } from './types';

const KEY_PREFIX = 'investory:';

/** `owner`: hesabın kimliği. Verilmezse hesapsız kullanılan köy; anahtarları girişten önceki gibidir. */
export function createStorage(owner?: string): Storage {
  const prefix = owner === undefined ? KEY_PREFIX : `${KEY_PREFIX}user:${owner}:`;
  const listeners = new Set<(source: ChangeSource) => void>();
  const announce = (source: ChangeSource) => listeners.forEach((listener) => listener(source));

  const read = async <T>(key: string): Promise<T | null> => {
    const json = await AsyncStorage.getItem(prefix + key);
    return json === null ? null : (JSON.parse(json) as T);
  };
  const write = (key: string, value: unknown) => AsyncStorage.setItem(prefix + key, JSON.stringify(value));
  const writeAll = (values: object) =>
    AsyncStorage.multiSet(Object.entries(values).map(([key, value]) => [prefix + key, JSON.stringify(value)]));

  // Liste tek anahtarda durduğu için yazmalar sıraya girer; yoksa eşzamanlı kayıtlar birbirini ezer.
  let queue: Promise<unknown> = Promise.resolve();
  /** Hesabın kopyası silindi. Yarıda kalan bir eşitleme boş depoyu "hepsi silinmiş" sanmasın. */
  let closed = false;
  const inOrder = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(() => {
      if (closed) throw new Error('Bu köy cihazdan kaldırıldı.');
      return task();
    });
    queue = result.catch(() => {});
    return result;
  };
  const change = async (task: () => Promise<void>, source: ChangeSource = 'device') => {
    await inOrder(task);
    announce(source);
  };

  const createRepository = <T extends { id: string }>(key: string): Repository<T> => {
    const list = async () => (await read<T[]>(key)) ?? [];
    const update = (next: (items: T[]) => T[]) => change(async () => write(key, next(await list())));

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
  };

  const lists: { [K in keyof Snapshot]: Repository<Snapshot[K][number]> } = {
    accounts: createRepository('accounts'),
    transactions: createRepository('transactions'),
    transfers: createRepository('transfers'),
    budgets: createRepository('budgets'),
    investments: createRepository('investments'),
    goals: createRepository('goals'),
    contributions: createRepository('contributions'),
    targets: createRepository('targets'),
    payments: createRepository('payments'),
    islands: createRepository('islands'),
    drafts: createRepository('drafts'),
    statements: createRepository('statements'),
    merchantRules: createRepository('merchantRules'),
    recurring: createRepository('recurring'),
    sales: createRepository('sales'),
  };

  const snapshot = async (): Promise<Snapshot> => {
    const entries = Object.entries(lists).map(async ([name, { list }]) => [name, await list()]);
    return Object.fromEntries(await Promise.all(entries));
  };
  const current = async (): Promise<VillageDocument> => ({
    preferences: { ...defaultPreferences, ...(await read<Preferences>('preferences')) },
    snapshot: await snapshot(),
  });

  return {
    ...lists,
    preferences: {
      get: () => read<Preferences>('preferences'),
      set: (preferences) => change(() => write('preferences', preferences)),
    },
    exchangeRates: {
      get: () => read<ExchangeRates>('exchangeRates'),
      set: (rates) => write('exchangeRates', rates),
    },
    goldPrice: {
      get: () => read<GoldPrice>('goldPrice'),
      set: (price) => write('goldPrice', price),
    },
    snapshot,
    replace: (next) =>
      change(async () => writeAll(typeof next === 'function' ? next(await snapshot()) : next)),
    document: () => inOrder(current),
    syncPoint: {
      get: () => read<SyncPoint>('syncPoint'),
      set: (point) => write('syncPoint', point),
    },
    adopt: (next, syncPoint) =>
      change(async () => {
        const { preferences, snapshot: records } = next(await current());
        await writeAll({ ...records, preferences, ...(syncPoint && { syncPoint }) });
      }, 'account'),
    clear: () =>
      inOrder(async () => {
        closed = owner !== undefined;
        // Önce eşitleme noktası: başka bir sekme yarım silinmiş köyü eşitlenmiş saymasın.
        await AsyncStorage.removeItem(`${prefix}syncPoint`);
        await AsyncStorage.multiRemove([...Object.keys(lists), 'preferences'].map((key) => prefix + key));
      }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
