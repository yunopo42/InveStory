import { accountBalances, moneySummary } from '@/engine';
import {
  mockAccounts,
  mockBudgets,
  mockContributions,
  mockGoals,
  mockInvestments,
  mockTransactions,
  mockTransfers,
} from '@/shared/mock';
import { buildingInfo } from '@/shared/finance/building-info';
import { formatTl } from '@/shared/format/money';
import type { Snapshot } from '@/shared/storage';
import { emptySnapshot } from '@/shared/storage/backup';
import type { BuildingType, DragonMood } from '@/shared/types';

import { buildingStats } from './building-stats';
import { dragonText } from './dragon-text';

const records: Snapshot = {
  ...emptySnapshot,
  accounts: mockAccounts,
  transactions: mockTransactions,
  transfers: mockTransfers,
  budgets: mockBudgets,
  investments: mockInvestments,
  goals: mockGoals,
  contributions: mockContributions,
  targets: [{ id: 't', building: 'investment', targetKurus: 5000000, fromKurus: 0, since: '2026-12-01' }],
};
const input = {
  records,
  balances: accountBalances(records),
  summary: moneySummary(records, '2026-12', 1),
  period: '2026-12',
  startDay: 1,
  today: '2026-12-25',
};
const stats = (type: BuildingType) =>
  Object.fromEntries(buildingStats(type, input).map(({ label, value }) => [label, value]));

test('kale dönem toplamlarını gösterir', () => {
  expect(stats('castle')).toMatchObject({
    'Bu dönem gelir': formatTl(4500000),
    'Bu dönem gider': formatTl(217775),
  });
});

test('banka kartındaki toplam hesapların toplamıdır', () => {
  const total = input.balances.reduce((sum, { balanceKurus }) => sum + balanceKurus, 0);

  expect(stats('bank').Toplam).toBe(formatTl(total));
});

test('mağara yatırılan para ile girilen değeri ayrı gösterir', () => {
  expect(stats('investment')).toEqual({
    'Yatırılan para': formatTl(1700000),
    'Girdiğin bugünkü değer': formatTl(1822500),
    'Satılmamış kâr / zarar': formatTl(122500),
    Hedef: formatTl(5000000),
  });
});

test('harcama binası kendi kategorisini gösterir', () => {
  expect(stats('market')).toMatchObject({ 'Bu dönem market': formatTl(84550), Bütçe: formatTl(600000) });
});

test('her binanın kartında sayı ve ad vardır', () => {
  for (const type of Object.keys(buildingInfo) as BuildingType[]) {
    expect(buildingStats(type, input).length).toBeGreaterThan(0);
  }
});

test('ejderha hiçbir ruh hâlinde kullanıcıyı suçlamaz', () => {
  const moods: DragonMood[] = ['happy', 'calm', 'excited', 'concerned', 'tired', 'celebrating'];
  for (const mood of moods) {
    const text = dragonText({ mood, goalId: 'goal-1', category: 'market' }, mockGoals);
    expect(text.length).toBeGreaterThan(10);
    expect(text).not.toMatch(/hata|yanlış|kötü|başarısız|israf|fazla harca/i);
  }
});
