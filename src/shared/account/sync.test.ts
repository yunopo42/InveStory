import AsyncStorage from '@react-native-async-storage/async-storage';

import { mockTransactions } from '@/shared/mock';
import { createStorage } from '@/shared/storage/async-storage';
import { emptyDocument, writeDocument } from '@/shared/storage/document';
import type { Storage } from '@/shared/storage';

import { bringVillage, hasUnsent, SyncError, syncVillage, type VillageApi } from './sync';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const [first, second, third] = mockTransactions;

/** Hesabın sunucudaki satırı: yalnızca bilinen sürümün üstüne yazdırır. */
function createServer() {
  const server = {
    row: null as { revision: number; data: Record<string, unknown> } | null,
    saves: 0,
    beforeSave: null as (() => Promise<void> | void) | null,
    api: {} as VillageApi,
  };
  server.api = {
    load: async (known) => (server.row === null ? null : server.row.revision === known ? 'same' : server.row),
    save: async (data, known) => {
      const before = server.beforeSave;
      server.beforeSave = null;
      await before?.();
      if ((server.row?.revision ?? 0) !== known) return null;
      server.saves += 1;
      server.row = { revision: known + 1, data: JSON.parse(JSON.stringify(data)) };
      return server.row.revision;
    },
  };
  return server;
}

const idsOf = async (store: Storage) => (await store.transactions.list()).map(({ id }) => id);

let server: ReturnType<typeof createServer>;
let phone: Storage;
let laptop: Storage;

beforeEach(async () => {
  await AsyncStorage.clear();
  server = createServer();
  // Aynı hesabın iki cihazı; testte tek depo olduğu için adları ayrıdır.
  phone = createStorage('phone');
  laptop = createStorage('laptop');
});

test('bir cihazda eklenen kayıt ve tercih ötekinde de görünür', async () => {
  await phone.transactions.save(first);
  await phone.preferences.set({ ...emptyDocument.preferences, villageName: 'Ejder Vadisi', periodStartDay: 15 });
  await syncVillage(server.api, phone);
  await syncVillage(server.api, laptop);

  expect(await laptop.transactions.list()).toEqual([first]);
  expect(await laptop.preferences.get()).toMatchObject({ villageName: 'Ejder Vadisi', periodStartDay: 15 });
});

test('değişiklik yoksa hesaba yazılmaz', async () => {
  await phone.transactions.save(first);
  await syncVillage(server.api, phone);
  await syncVillage(server.api, laptop);
  await syncVillage(server.api, phone);

  expect(server.saves).toBe(1);
});

test('iki cihazda ayrı ayrı yapılanların hepsi kalır', async () => {
  await phone.replace({ transactions: [first, second] });
  await syncVillage(server.api, phone);
  await syncVillage(server.api, laptop);

  await phone.transactions.remove(first.id);
  await laptop.transactions.save({ ...second, amountKurus: 4200 });
  await laptop.transactions.save(third);
  await syncVillage(server.api, laptop);
  await syncVillage(server.api, phone);
  await syncVillage(server.api, laptop);

  const expected = [{ ...second, amountKurus: 4200 }, third];
  expect(await phone.transactions.list()).toEqual(expected);
  expect(await laptop.transactions.list()).toEqual(expected);
});

test('gönderirken öteki cihaz yazdıysa onun kaydı ezilmez', async () => {
  await phone.transactions.save(first);
  await laptop.transactions.save(second);
  server.beforeSave = () => syncVillage(server.api, laptop);
  await syncVillage(server.api, phone);

  expect((await idsOf(phone)).sort()).toEqual([first.id, second.id].sort());
  expect(server.row?.data.transactions).toHaveLength(2);
});

test('gönderilmemiş değişiklik bilinir', async () => {
  expect(await hasUnsent(phone)).toBe(false);
  await phone.transactions.save(first);
  expect(await hasUnsent(phone)).toBe(true);
  await syncVillage(server.api, phone);
  expect(await hasUnsent(phone)).toBe(false);
});

test('silinen köy hesaptan da silinir', async () => {
  await phone.transactions.save(first);
  await syncVillage(server.api, phone);
  await phone.replace(emptyDocument.snapshot);
  await syncVillage(server.api, phone);

  expect(server.row?.data.transactions).toEqual([]);
});

test('eşitleme sürerken çıkış yapılırsa hesaptaki köy silinmez', async () => {
  await phone.transactions.save(first);
  await syncVillage(server.api, phone);

  // Sunucunun cevabı gelene kadar cihazdaki kopya siliniyor.
  const slow: VillageApi = {
    ...server.api,
    load: async (known) => {
      const answer = await server.api.load(known);
      await phone.clear();
      return answer;
    },
  };
  await expect(syncVillage(slow, phone)).rejects.toThrow();
  expect(server.row?.data.transactions).toEqual([first]);
});

test('başka sekme çıkış yaptıysa hesaptaki köy silinmez', async () => {
  await phone.transactions.save(first);
  await syncVillage(server.api, phone);

  const otherTab = createStorage('phone');
  let cleared = false;
  const slow: VillageApi = {
    ...server.api,
    load: async (known) => {
      const answer = await server.api.load(known);
      if (!cleared) await otherTab.clear();
      cleared = true;
      return answer;
    },
  };
  await syncVillage(slow, phone);
  expect(server.row?.data.transactions).toEqual([first]);
});

test('yeni sürümün ya da bozuk köyün üstüne yazılmaz', async () => {
  await phone.transactions.save(first);
  const newer = { revision: 3, data: { ...writeDocument(emptyDocument), version: 99 } };
  server.row = newer;
  await expect(syncVillage(server.api, phone)).rejects.toEqual(new SyncError('newer'));

  server.row = { revision: 3, data: { ...writeDocument(emptyDocument), transactions: [{ id: 'x' }] } };
  await expect(syncVillage(server.api, phone)).rejects.toEqual(new SyncError('broken'));
  expect(server.saves).toBe(0);
  expect(await idsOf(phone)).toEqual([first.id]);
});

test('hesapsız köy hesaba eklenir, hesaptaki kayıt ve ad korunur', async () => {
  const device = createStorage();
  await device.transactions.save(second);
  await device.preferences.set({ ...emptyDocument.preferences, villageName: 'Cihaz', avatar: 'maker' });
  await phone.transactions.save(first);
  await phone.preferences.set({ ...emptyDocument.preferences, villageName: 'Hesap' });
  await syncVillage(server.api, phone);

  await bringVillage(device, phone);
  await syncVillage(server.api, phone);
  await syncVillage(server.api, laptop);

  expect((await idsOf(laptop)).sort()).toEqual([first.id, second.id].sort());
  expect(await laptop.preferences.get()).toMatchObject({ villageName: 'Hesap', avatar: 'maker' });
});
