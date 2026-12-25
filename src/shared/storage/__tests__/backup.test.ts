import AsyncStorage from '@react-native-async-storage/async-storage';

import { calculateVillage } from '@/engine';
import {
  mockAccounts,
  mockBudgets,
  mockContributions,
  mockGoals,
  mockInvestments,
  mockTransactions,
  mockTransfers,
} from '@/shared/mock';
import { storage, type Snapshot } from '@/shared/storage';
import { emptySnapshot, readBackup, writeBackup } from '@/shared/storage/backup';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const createdAt = '2026-12-25T12:00:00.000Z';
const records = {
  accounts: mockAccounts,
  transactions: mockTransactions,
  transfers: mockTransfers,
  budgets: mockBudgets,
  investments: mockInvestments,
  goals: mockGoals,
  contributions: mockContributions,
};
const village = calculateVillage({ ...records, previousVillage: null, now: createdAt });
const snapshot: Snapshot = { ...records, village };
const content = writeBackup({ createdAt, villageName: 'Ejder Vadisi', snapshot });

const changed = (change: (data: Record<string, any>) => void) => {
  const data = JSON.parse(content);
  change(data);
  return readBackup(JSON.stringify(data));
};

beforeEach(() => AsyncStorage.clear());

test('alınan yedek aynı kayıtları ve seviyeleri geri verir', () => {
  const { backup } = readBackup(content);

  expect(backup?.villageName).toBe('Ejder Vadisi');
  const { village: restored, ...rest } = backup?.snapshot as Snapshot;
  expect(rest).toEqual(records);
  for (const { type, level } of Object.values(village.buildings)) {
    expect(restored?.buildings[type].level).toBe(level);
  }
});

test('döviz ve gram miktarı yedekten geri gelir, bu alanları olmayan eski yedek de açılır', () => {
  const dollars = {
    ...mockInvestments[0],
    kind: 'currency' as const,
    currency: 'USD' as const,
    currencyAmountCents: 10_050,
  };
  const grams = { ...mockInvestments[0], id: 'inv-gram', goldCentigrams: 250 };
  const investments = [dollars, grams, mockInvestments[1]];
  const { backup } = changed((data) => (data.investments = investments));

  expect(backup?.snapshot.investments).toEqual(investments);
});

test('başka dosyaları ve yeni sürümün yedeğini reddeder', () => {
  expect(readBackup('merhaba').error).toBe('Bu dosya bir yedek değil.');
  expect(readBackup('null').error).toBe("Bu dosya Dragon's Haven yedeği değil.");
  expect(readBackup('{"accounts":[]}').error).toBe("Bu dosya Dragon's Haven yedeği değil.");
  expect(changed((data) => (data.version = 2)).error).toContain('daha yeni bir sürüm');
});

test.each<[string, (data: Record<string, any>) => void]>([
  ['küsuratlı tutar', (data) => (data.transactions[0].amountKurus = 12.5)],
  ['metin tutar', (data) => (data.transactions[0].amountKurus = '100')],
  ['eksi gider', (data) => (data.transactions[1].amountKurus = -5)],
  ['bilinmeyen kategori', (data) => (data.transactions[1].category = 'toString')],
  ['olmayan gün', (data) => (data.transactions[1].date = '2026-02-31')],
  ['olmayan ay', (data) => (data.budgets[0].month = '2026-13')],
  ['bilinmeyen para birimi', (data) => (data.investments[0].currency = 'XYZ')],
  ['küsuratlı döviz miktarı', (data) => (data.investments[0].currencyAmountCents = 100.5)],
  ['sıfır döviz miktarı', (data) => (data.investments[0].currencyAmountCents = 0)],
  ['küsuratlı gram', (data) => (data.investments[0].goldCentigrams = 2.5)],
  ['eksi gram', (data) => (data.investments[0].goldCentigrams = -200)],
  ['eksik liste', (data) => delete data.goals],
  ['aynı kimlik', (data) => data.goals.push(data.goals[0])],
  ['seviye 9', (data) => (data.levels.castle = 9)],
  ['boş kayıt', (data) => (data.accounts[0] = null)],
])('bozuk yedeği reddeder: %s', (_, change) => {
  expect(changed(change)).toEqual({
    backup: null,
    error: 'Yedek dosyası bozuk, içindeki bir kayıt okunamadı.',
  });
});

test('tanımadığı alanları almaz', () => {
  const { backup } = changed((data) => (data.goals[0].secret = 'x'));

  expect(backup?.snapshot.goals).toEqual(mockGoals);
});

test('yedek yüklenince eski kayıtların yerine geçer, silince hepsi boşalır', async () => {
  await storage.transactions.save({ ...mockTransactions[0], id: 'eski' });
  await storage.replaceAll(snapshot);
  expect(await storage.transactions.list()).toEqual(mockTransactions);
  expect(await storage.village.get()).toEqual(village);

  await storage.replaceAll(emptySnapshot);
  expect(await storage.transactions.list()).toEqual([]);
  expect(await storage.village.get()).toBeNull();
});
