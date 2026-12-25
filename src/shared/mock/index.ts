import type {
  Account,
  Budget,
  Contribution,
  Goal,
  Investment,
  Transaction,
  Transfer,
} from '@/shared/types';

/** Yalnızca testler ve geliştirme için. Uygulama bu verileri kullanıcıya göstermez. */

export const mockAccounts: Account[] = [
  { id: 'acc-bank', name: 'Maaş hesabı', kind: 'bank', openingBalanceKurus: 1500000 },
  { id: 'acc-cash', name: 'Cüzdan', kind: 'cash', openingBalanceKurus: 50000 },
];

export const mockTransactions: Transaction[] = [
  { id: 'tx-1', type: 'income', amountKurus: 4500000, category: 'other', incomeSource: 'salary', accountId: 'acc-bank', note: 'Maaş', date: '2026-12-01' },
  { id: 'tx-2', type: 'expense', amountKurus: 84550, category: 'market', accountId: 'acc-bank', note: 'Haftalık alışveriş', date: '2026-12-05' },
  { id: 'tx-3', type: 'expense', amountKurus: 42000, category: 'restaurant', accountId: 'acc-cash', note: 'Akşam yemeği', date: '2026-12-08' },
  { id: 'tx-4', type: 'expense', amountKurus: 30000, category: 'transport', accountId: 'acc-bank', note: 'Ulaşım kartı', date: '2026-12-10' },
  { id: 'tx-5', type: 'expense', amountKurus: 61225, category: 'other', accountId: 'acc-bank', note: 'Elektrik faturası', date: '2026-12-15' },
];

export const mockTransfers: Transfer[] = [
  { id: 'tr-1', fromAccountId: 'acc-bank', toAccountId: 'acc-cash', amountKurus: 100000, date: '2026-12-02' },
];

export const mockBudgets: Budget[] = [
  { id: 'budget-1', category: 'market', limitKurus: 600000, month: '2026-12' },
  { id: 'budget-2', category: 'restaurant', limitKurus: 250000, month: '2026-12' },
  { id: 'budget-3', category: 'transport', limitKurus: 120000, month: '2026-12' },
];

export const mockInvestments: Investment[] = [
  { id: 'inv-1', name: 'Gram altın', kind: 'gold', costKurus: 1200000, currentValueKurus: 1350000, purchasedAt: '2026-06-15' },
  { id: 'inv-2', name: 'Hisse senedi fonu', kind: 'fund', costKurus: 500000, currentValueKurus: 472500, accountId: 'acc-bank', purchasedAt: '2026-12-01' },
];

export const mockGoals: Goal[] = [
  { id: 'goal-1', title: 'Avrupa gezisi', targetKurus: 3000000, dueDate: '2027-07-01', structure: 'ship' },
  { id: 'goal-2', title: 'Acil durum fonu', targetKurus: 10000000, structure: 'tower' },
];

export const mockContributions: Contribution[] = [
  { id: 'con-1', goalId: 'goal-1', amountKurus: 900000, date: '2026-12-03' },
];
