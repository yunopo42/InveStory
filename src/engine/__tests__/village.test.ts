import { calculateVillage, type VillageInput } from '@/engine';
import { mockBudgets, mockGoals, mockInvestments, mockTransactions, mockVillage } from '@/shared/mock';
import type { Budget, BuildingLevel, Goal, Investment, Transaction, VillageState } from '@/shared/types';

const NOW = '2026-12-23T09:00:00.000Z';

function village(input: Partial<VillageInput> = {}): VillageState {
  return calculateVillage({
    transactions: [],
    budgets: [],
    investments: [],
    goals: [],
    previousVillage: null,
    now: NOW,
    ...input,
  });
}

const income = (tl: number): Transaction => ({
  id: `income-${tl}`,
  type: 'income',
  amountKurus: tl * 100,
  category: 'other',
  date: '2026-12-01',
});

const expense = (tl: number, override: Partial<Transaction> = {}): Transaction => ({
  id: `expense-${tl}`,
  type: 'expense',
  amountKurus: tl * 100,
  category: 'market',
  date: '2026-12-05',
  ...override,
});

const budget = (tl: number, override: Partial<Budget> = {}): Budget => ({
  id: 'budget',
  category: 'market',
  limitKurus: tl * 100,
  month: '2026-12',
  ...override,
});

const goal = (tl: number): Goal => ({ id: `goal-${tl}`, title: 'Hedef', targetKurus: tl * 100 });

const investment = (costTl: number, valueTl = costTl): Investment => ({
  id: `inv-${costTl}`,
  name: 'Altın',
  kind: 'gold',
  costKurus: costTl * 100,
  currentValueKurus: valueTl * 100,
  purchasedAt: '2026-12-02',
});

function previousBank(level: BuildingLevel): VillageState {
  return {
    ...mockVillage,
    buildings: { ...mockVillage.buildings, bank: { type: 'bank', level, condition: 'good' } },
  };
}

test('hiç kayıt ve önceki köy yoksa bütün binalar 1. seviyede ve iyi durumdadır', () => {
  expect(village()).toEqual({
    buildings: {
      bank: { type: 'bank', level: 1, condition: 'good' },
      investment: { type: 'investment', level: 1, condition: 'good' },
      market: { type: 'market', level: 1, condition: 'good' },
      restaurant: { type: 'restaurant', level: 1, condition: 'good' },
      transport: { type: 'transport', level: 1, condition: 'good' },
    },
    updatedAt: NOW,
  });
});

test('örnek verilerden köyü hesaplar', () => {
  const { buildings } = village({
    transactions: mockTransactions,
    budgets: mockBudgets,
    investments: mockInvestments,
    goals: mockGoals,
  });
  expect(buildings.bank).toEqual({ type: 'bank', level: 2, condition: 'good' });
  expect(buildings.investment.level).toBe(3);
  expect(buildings.market).toEqual({ type: 'market', level: 1, condition: 'good' });
});

test('geçersiz zamanda hata verir', () => {
  expect(() => village({ now: 'dün' })).toThrow(RangeError);
});

describe('banka', () => {
  test.each([
    [0, 1],
    [249, 1],
    [250, 2],
    [499, 2],
    [500, 3],
    [750, 4],
    [999, 4],
    [1000, 5],
    [5000, 5],
  ])('1.000 TL hedefte %i TL birikim %i. seviyedir', (saved, level) => {
    const input = { transactions: [income(saved)], goals: [goal(400), goal(600)] };
    expect(village(input).buildings.bank.level).toBe(level);
  });

  test('hedef yoksa ya da hedef toplamı sıfırsa 1. seviyededir', () => {
    expect(village({ transactions: [income(1000)] }).buildings.bank.level).toBe(1);
    expect(village({ transactions: [income(1000)], goals: [goal(0)] }).buildings.bank.level).toBe(1);
  });

  test('kazanılan seviye düşmez, daha yükseği kazanılınca artar', () => {
    const previousVillage = previousBank(3);
    expect(village({ previousVillage }).buildings.bank.level).toBe(3);
    expect(village({ previousVillage, goals: [goal(1000)] }).buildings.bank.level).toBe(3);
    expect(
      village({ previousVillage, goals: [goal(1000)], transactions: [income(1000)] }).buildings.bank.level
    ).toBe(5);
  });

  test('birikim eksideyken bakımsızdır, sıfıra çıkınca düzelir', () => {
    const goals = [goal(1000)];
    expect(village({ goals, transactions: [income(100), expense(101)] }).buildings.bank).toEqual({
      type: 'bank',
      level: 1,
      condition: 'neglected',
    });
    expect(village({ goals, transactions: [income(100), expense(100)] }).buildings.bank.condition).toBe('good');
  });

  test('yatırım alımı birikimi azaltmaz', () => {
    const input = { transactions: [income(1000)], goals: [goal(1000)], investments: [investment(900)] };
    expect(village(input).buildings.bank).toEqual({ type: 'bank', level: 5, condition: 'good' });
  });
});

describe('harcama binaları', () => {
  test.each([
    [1, 1],
    [1000, 1],
    [1000.01, 2],
    [2300, 3],
    [5000, 5],
    [7000, 5],
  ])('%d TL harcama %i kattır', (spent, level) => {
    expect(village({ transactions: [expense(spent)] }).buildings.market.level).toBe(level);
  });

  test('bütçeye eşit harcamada renkli, aşınca gridir', () => {
    const budgets = [budget(2000)];
    expect(village({ budgets, transactions: [expense(2000)] }).buildings.market.condition).toBe('good');
    expect(village({ budgets, transactions: [expense(2000.01)] }).buildings.market.condition).toBe('neglected');
  });

  test('bütçe yoksa kat çıkar ama gri olmaz', () => {
    const input = { transactions: [expense(9000)], budgets: [budget(1, { month: '2026-11' })] };
    expect(village(input).buildings.market).toEqual({ type: 'market', level: 5, condition: 'good' });
  });

  test('her kategori yalnızca kendi binasını etkiler', () => {
    const transactions = [
      expense(2000, { category: 'restaurant' }),
      expense(3000, { category: 'transport' }),
      expense(4000, { category: 'other' }),
    ];
    const { buildings } = village({ transactions });
    expect(buildings.market.level).toBe(1);
    expect(buildings.restaurant.level).toBe(2);
    expect(buildings.transport.level).toBe(3);
  });

  test('yeni ayda 1. kattan ve renkli başlar, ay Türkiye saatine göre değişir', () => {
    const input = {
      transactions: [expense(4000)],
      budgets: [budget(1000)],
      previousVillage: mockVillage,
    };
    expect(village({ ...input, now: '2026-12-31T20:59:59.000Z' }).buildings.market).toEqual({
      type: 'market',
      level: 4,
      condition: 'neglected',
    });
    expect(village({ ...input, now: '2026-12-31T21:00:00.000Z' }).buildings.market).toEqual({
      type: 'market',
      level: 1,
      condition: 'good',
    });
  });
});

describe('yatırım', () => {
  test.each([
    [1, 2],
    [9999, 2],
    [10000, 3],
    [25000, 4],
    [50000, 5],
  ])('%i TL yatırım %i. seviyedir', (cost, level) => {
    expect(village({ investments: [investment(cost)] }).buildings.investment.level).toBe(level);
  });

  test('değer kaybı seviyeyi ve durumu etkilemez', () => {
    expect(village({ investments: [investment(10000, 1)] }).buildings.investment).toEqual({
      type: 'investment',
      level: 3,
      condition: 'good',
    });
  });
});
