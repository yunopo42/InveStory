import AsyncStorage from '@react-native-async-storage/async-storage';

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
const snapshot: Snapshot = {
  accounts: mockAccounts,
  transactions: mockTransactions,
  transfers: mockTransfers,
  budgets: mockBudgets,
  investments: mockInvestments,
  goals: mockGoals,
  contributions: mockContributions,
  targets: [
    { id: 'target-1', building: 'bank', targetKurus: 5000000, fromKurus: 1550000, since: '2026-12-01' },
  ],
};
const content = writeBackup({
  createdAt,
  villageName: 'Ejder Vadisi',
  periodStartDay: 15,
  snapshot,
});

const changed = (change: (data: Record<string, any>) => void) => {
  const data = JSON.parse(content);
  change(data);
  return readBackup(JSON.stringify(data));
};

beforeEach(() => AsyncStorage.clear());

test('alınan yedek aynı kayıtları, dönemi ve hedefleri geri verir', () => {
  const { backup } = readBackup(content);

  expect(backup?.villageName).toBe('Ejder Vadisi');
  expect(backup?.periodStartDay).toBe(15);
  expect(backup?.snapshot).toEqual(snapshot);
});

test('dönem ve hedeften önce alınmış yedek açılır', () => {
  const { backup } = changed((data) => {
    delete data.periodStartDay;
    delete data.targets;
    data.levels = { castle: 3 };
  });

  expect(backup?.periodStartDay).toBe(1);
  expect(backup?.snapshot).toEqual({ ...snapshot, targets: [] });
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
  ['ayın 32. günü', (data) => (data.periodStartDay = 32)],
  ['bilinmeyen hedef binası', (data) => (data.targets[0].building = 'castle')],
  ['başlangıcın altında hedef', (data) => (data.targets[0].targetKurus = 100)],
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
  await storage.replace(snapshot);
  expect(await storage.transactions.list()).toEqual(mockTransactions);
  expect(await storage.targets.list()).toEqual(snapshot.targets);

  await storage.replace(emptySnapshot);
  expect(await storage.transactions.list()).toEqual([]);
  expect(await storage.targets.list()).toEqual([]);
});
