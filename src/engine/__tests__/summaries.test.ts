import { bankSummary, spendingSummary, transferSavings } from '@/engine';
import { mockInvestments, mockTransactions } from '@/shared/mock';
import type { Budget, Transaction } from '@/shared/types';

const MONTH = '2026-12';

const budgets: Budget[] = [
  { id: 'old', category: 'market', limitKurus: 100, month: '2026-11' },
  { id: 'market', category: 'market', limitKurus: 400_000, month: MONTH },
  { id: 'restaurant', category: 'restaurant', limitKurus: 200_000, month: MONTH },
  { id: 'transport', category: 'transport', limitKurus: 100_000, month: MONTH },
];

const transactions: Transaction[] = [
  { id: '1', type: 'expense', amountKurus: 300_000, category: 'market', date: '2026-12-02' },
  { id: '2', type: 'expense', amountKurus: 300_000, category: 'restaurant', date: '2026-12-03' },
  { id: '3', type: 'expense', amountKurus: 999_999, category: 'market', date: '2026-11-30' },
];

describe('harcama özeti', () => {
  test('tasarrufu ve aşımı hesaplar', () => {
    expect(spendingSummary('market', transactions, budgets, MONTH)).toEqual({
      spentKurus: 300_000,
      budgetKurus: 400_000,
      savedKurus: 100_000,
      overBudgetKurus: 0,
      extraFloors: 0,
    });
    expect(spendingSummary('restaurant', transactions, budgets, MONTH)).toMatchObject({
      savedKurus: 0,
      overBudgetKurus: 100_000,
    });
  });

  test('bütçe yoksa tasarruf ve aşım yoktur', () => {
    expect(spendingSummary('market', transactions, [], MONTH)).toMatchObject({
      budgetKurus: null,
      savedKurus: 0,
      overBudgetKurus: 0,
    });
  });

  test('5 kattan sonrasını ek kat olarak verir', () => {
    const big: Transaction[] = [{ ...transactions[0], amountKurus: 650_000 }];
    expect(spendingSummary('market', big, [], MONTH).extraFloors).toBe(2);
  });
});

describe('banka özeti', () => {
  test('ayın giriş çıkışını ve yatırım düşülmüş toplam parayı verir', () => {
    expect(bankSummary(mockTransactions, mockInvestments, MONTH)).toEqual({
      incomeKurus: 4_500_000,
      expenseKurus: 217_775,
      totalMoneyKurus: 2_582_225,
    });
  });

  test('yeni ayda giriş çıkış sıfırlanır, toplam para kalır', () => {
    expect(bankSummary(mockTransactions, [], '2027-01')).toEqual({
      incomeKurus: 0,
      expenseKurus: 0,
      totalMoneyKurus: 4_282_225,
    });
  });

  test('kayıt yoksa hepsi sıfırdır', () => {
    expect(bankSummary([], [], MONTH)).toEqual({ incomeKurus: 0, expenseKurus: 0, totalMoneyKurus: 0 });
  });
});

describe('tasarruf aktarma', () => {
  const limits = (list: Budget[]) => list.map((item) => item.limitKurus);

  test('verenin bütçesi azalır, alanın izni artar, toplam plan değişmez', () => {
    const before = structuredClone(budgets);
    const result = transferSavings(budgets, transactions, {
      from: 'market',
      to: 'restaurant',
      amountKurus: 100_000,
      month: MONTH,
    });
    expect(limits(result)).toEqual([100, 300_000, 300_000, 100_000]);
    expect(spendingSummary('restaurant', transactions, result, MONTH).overBudgetKurus).toBe(0);
    expect(spendingSummary('market', transactions, result, MONTH).savedKurus).toBe(0);
    expect(budgets).toEqual(before);
  });

  test('yatırıma aktarınca yalnızca verenin bütçesi azalır', () => {
    const result = transferSavings(budgets, transactions, {
      from: 'market',
      to: 'investment',
      amountKurus: 40_000,
      month: MONTH,
    });
    expect(limits(result)).toEqual([100, 360_000, 200_000, 100_000]);
  });

  test.each([
    ['tasarruftan fazla tutar', { from: 'market', to: 'restaurant', amountKurus: 100_001 }],
    ['sıfır tutar', { from: 'market', to: 'restaurant', amountKurus: 0 }],
    ['kesirli tutar', { from: 'market', to: 'restaurant', amountKurus: 1.5 }],
    ['bütçesini aşmamış alıcı', { from: 'market', to: 'transport', amountKurus: 1 }],
    ['bütçesi olmayan alıcı', { from: 'market', to: 'other', amountKurus: 1 }],
    ['kendine aktarma', { from: 'market', to: 'market', amountKurus: 1 }],
  ] as const)('%s kabul edilmez', (_, transfer) => {
    expect(() => transferSavings(budgets, transactions, { ...transfer, month: MONTH })).toThrow(RangeError);
  });
});
