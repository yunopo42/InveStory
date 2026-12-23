import type { Budget, Goal, Investment, Transaction, VillageState } from '@/shared/types';

export const mockTransactions: Transaction[] = [
  { id: 'tx-1', type: 'income', amountKurus: 4500000, category: 'other', note: 'Maaş', date: '2026-12-01' },
  { id: 'tx-2', type: 'expense', amountKurus: 84550, category: 'market', note: 'Haftalık alışveriş', date: '2026-12-05' },
  { id: 'tx-3', type: 'expense', amountKurus: 42000, category: 'restaurant', note: 'Akşam yemeği', date: '2026-12-08' },
  { id: 'tx-4', type: 'expense', amountKurus: 30000, category: 'transport', note: 'Ulaşım kartı', date: '2026-12-10' },
  { id: 'tx-5', type: 'expense', amountKurus: 61225, category: 'other', note: 'Elektrik faturası', date: '2026-12-15' },
];

export const mockBudgets: Budget[] = [
  { id: 'budget-1', category: 'market', limitKurus: 600000, month: '2026-12' },
  { id: 'budget-2', category: 'restaurant', limitKurus: 250000, month: '2026-12' },
  { id: 'budget-3', category: 'transport', limitKurus: 120000, month: '2026-12' },
];

export const mockInvestments: Investment[] = [
  { id: 'inv-1', name: 'Gram altın', kind: 'gold', costKurus: 1200000, currentValueKurus: 1350000, purchasedAt: '2026-06-15' },
  { id: 'inv-2', name: 'Hisse senedi fonu', kind: 'fund', costKurus: 500000, currentValueKurus: 472500, purchasedAt: '2026-09-01' },
];

export const mockGoals: Goal[] = [
  { id: 'goal-1', title: 'Yaz tatili', targetKurus: 3000000, dueDate: '2027-07-01' },
  { id: 'goal-2', title: 'Acil durum fonu', targetKurus: 10000000 },
];

/** Seviyeler ve durumlar elle seçildi, yukarıdaki kayıtlardan hesaplanmadı. */
export const mockVillage: VillageState = {
  buildings: {
    bank: { type: 'bank', level: 3, condition: 'good' },
    investment: { type: 'investment', level: 2, condition: 'good' },
    market: { type: 'market', level: 4, condition: 'good' },
    restaurant: { type: 'restaurant', level: 1, condition: 'neglected' },
    transport: { type: 'transport', level: 5, condition: 'good' },
  },
  updatedAt: '2026-12-15T09:00:00.000Z',
};
