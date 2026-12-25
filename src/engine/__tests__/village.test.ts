import { calculateVillage, type VillageInput } from '@/engine';
import {
  mockAccounts,
  mockBudgets,
  mockContributions,
  mockGoals,
  mockInvestments,
  mockTransactions,
  mockTransfers,
} from '@/shared/mock';
import type { Budget, Goal, Investment, InvestmentKind, Transaction, VillageState } from '@/shared/types';

const NOW = '2026-12-23T09:00:00.000Z';

function village(input: Partial<VillageInput> = {}): VillageState {
  return calculateVillage({
    accounts: [],
    transactions: [],
    transfers: [],
    budgets: [],
    investments: [],
    goals: [],
    contributions: [],
    previousVillage: null,
    now: NOW,
    ...input,
  });
}

let nextId = 0;
const id = () => `id-${nextId++}`;

const income = (tl: number, date = '2026-12-01'): Transaction => ({
  id: id(),
  type: 'income',
  amountKurus: tl * 100,
  category: 'other',
  date,
});

const expense = (tl: number, date = '2026-12-05', category: Transaction['category'] = 'market'): Transaction => ({
  id: id(),
  type: 'expense',
  amountKurus: tl * 100,
  category,
  date,
});

const budget = (tl: number, month = '2026-12', category: Budget['category'] = 'market'): Budget => ({
  id: id(),
  category,
  limitKurus: tl * 100,
  month,
});

const goal: Goal = { id: 'goal', title: 'Gezi', targetKurus: 100_000 };

const contribution = (tl: number, date: string) => ({ id: id(), goalId: 'goal', amountKurus: tl * 100, date });

const investment = (kind: InvestmentKind, costTl = 100): Investment => ({
  id: id(),
  name: kind,
  kind,
  costKurus: costTl * 100,
  currentValueKurus: costTl * 100,
  purchasedAt: '2026-12-02',
});

test('kayıt yoksa bütün binalar 1. seviyededir, ejderha sakindir', () => {
  const { buildings, dragon, updatedAt } = village();
  expect(Object.keys(buildings)).toHaveLength(11);
  expect(Object.values(buildings).every((item) => item.level === 1)).toBe(true);
  expect(buildings.market.status).toBe('no-budget');
  expect(buildings.bank.status).toBe('on-track');
  expect(dragon).toEqual({ mood: 'calm' });
  expect(updatedAt).toBe(NOW);
});

test('örnek verilerden köyü hesaplar', () => {
  const { buildings, dragon } = village({
    accounts: mockAccounts,
    transactions: mockTransactions,
    transfers: mockTransfers,
    budgets: mockBudgets,
    investments: mockInvestments,
    goals: mockGoals,
    contributions: mockContributions,
  });
  expect(buildings.bank.level).toBe(5);
  expect(buildings.farm.level).toBe(2);
  expect(buildings.investment.level).toBe(3);
  expect(buildings.market).toMatchObject({ level: 2, status: 'on-track' });
  expect(buildings.housing).toMatchObject({ level: 1, status: 'no-budget' });
  expect(dragon.mood).toBe('happy');
});

test('geçersiz zamanda hata verir', () => {
  expect(() => village({ now: 'dün' })).toThrow(RangeError);
});

describe('harcama binaları', () => {
  test('ne kadar harcandığı seviyeyi artırmaz', () => {
    const budgets = [budget(1000)];
    const levels = [1, 900, 90_000].map(
      (tl) => village({ budgets, transactions: [expense(tl)] }).buildings.market.level
    );
    expect(levels).toEqual([2, 2, 2]);
    expect(village({ transactions: [expense(90_000)] }).buildings.market.level).toBe(1);
  });

  test('bütçe içinde kapanan aylar seviye kazandırır', () => {
    const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    const level = (count: number) =>
      village({ budgets: months.slice(0, count).map((month) => budget(500, month)) }).buildings.market;
    expect(level(1)).toMatchObject({ level: 3, next: { current: 1, target: 3 } });
    expect(level(2).level).toBe(3);
    expect(level(3).level).toBe(4);
    expect(level(6)).toMatchObject({ level: 5, next: null });
  });

  test('aşılan ay ve bitmemiş ay sayılmaz', () => {
    const budgets = [budget(500, '2026-11'), budget(500)];
    const { market } = village({ budgets, transactions: [expense(501, '2026-11-10')] }).buildings;
    expect(market).toMatchObject({ level: 2, next: { current: 0, target: 1 } });
  });

  test.each([
    [799, 'on-track'],
    [800, 'near-limit'],
    [1000, 'near-limit'],
    [1000.01, 'over-limit'],
  ])('1.000 TL bütçede %d TL harcama: %s', (spent, status) => {
    const input = { budgets: [budget(1000)], transactions: [expense(spent)] };
    expect(village(input).buildings.market.status).toBe(status);
  });

  test('bütçe aşılınca seviye düşmez', () => {
    const budgets = [budget(500, '2026-11'), budget(500)];
    const { market } = village({ budgets, transactions: [expense(9000)] }).buildings;
    expect(market).toMatchObject({ level: 3, status: 'over-limit' });
  });

  test('ay Türkiye saatine göre değişir', () => {
    const input = { transactions: [expense(4000)], budgets: [budget(1000)] };
    expect(village({ ...input, now: '2026-12-31T20:59:59.000Z' }).buildings.market.status).toBe('over-limit');
    expect(village({ ...input, now: '2026-12-31T21:00:00.000Z' }).buildings.market.status).toBe('no-budget');
  });
});

describe('banka', () => {
  test.each([
    [499, 1],
    [500, 2],
    [1000, 3],
    [2990, 3],
    [3000, 4],
    [6000, 5],
  ])('aylık 1.000 TL giderde %i TL birikim %i. seviyedir', (saved, level) => {
    const transactions = [income(saved + 1000, '2026-11-01'), expense(1000, '2026-11-05')];
    expect(village({ transactions }).buildings.bank.level).toBe(level);
  });

  test('gider kaydı yoksa ölçülemez, 1. seviyede kalır', () => {
    expect(village({ transactions: [income(90_000)] }).buildings.bank.level).toBe(1);
  });

  test('yatırım hesabındaki para acil durum parası sayılmaz', () => {
    const accounts = [
      { id: 'broker', name: 'Aracı kurum', kind: 'investment' as const, openingBalanceKurus: 9_000_000 },
    ];
    expect(village({ accounts, transactions: [expense(1000)] }).buildings.bank.level).toBe(1);
  });
});

describe('diğer binalar', () => {
  test('çiftlik gelir yazılan ayları, hazine artıda kapanan ayları sayar', () => {
    const transactions = [
      income(100, '2026-10-01'),
      expense(50, '2026-10-02'),
      income(100, '2026-11-01'),
      expense(150, '2026-11-02'),
      income(100),
    ];
    const { farm, treasury } = village({ transactions }).buildings;
    expect(farm.level).toBe(3);
    expect(treasury).toMatchObject({ level: 2, next: { current: 1, target: 3 } });
  });

  test('yatırım binası tutara değil çeşide bakar', () => {
    const level = (...items: Investment[]) => village({ investments: items }).buildings.investment.level;
    expect(level()).toBe(1);
    expect(level(investment('gold', 1))).toBe(2);
    expect(level(investment('gold', 900_000), investment('gold', 900_000))).toBe(2);
    expect(level(investment('gold'), investment('fund'), investment('stock'), investment('other'))).toBe(5);
  });

  test('kale diğer binaların ortalamasıdır', () => {
    const buildings = village().buildings;
    const previousVillage: VillageState = {
      ...village(),
      buildings: Object.fromEntries(
        Object.entries(buildings).map(([type, item]) => [type, { ...item, level: type === 'castle' ? 1 : 3 }])
      ) as VillageState['buildings'],
    };
    expect(village({ previousVillage }).buildings.castle.level).toBe(3);
  });

  test('kazanılan seviye kayıt silinse de düşmez', () => {
    const previousVillage = village({ investments: [investment('gold'), investment('fund')] });
    expect(village({ previousVillage }).buildings.investment.level).toBe(3);
  });
});

describe('ejderha', () => {
  const goals = [goal];
  const mood = (input: Partial<VillageInput>) => village({ goals, ...input }).dragon;

  test('bütçesiz harcama ejderhayı üzmez', () => {
    expect(mood({ transactions: [income(5000), expense(4000)] }).mood).toBe('happy');
    expect(mood({ transactions: [income(5000, '2026-11-01'), expense(4000)] }).mood).toBe('calm');
  });

  test('sınır aşılınca endişelenir ve kategoriyi söyler', () => {
    const transactions = [income(5000), expense(1001, '2026-12-05', 'restaurant')];
    expect(mood({ transactions, budgets: [budget(1000, '2026-12', 'restaurant')] })).toEqual({
      mood: 'concerned',
      category: 'restaurant',
    });
  });

  test('hesaplar eksiye düşünce yorgundur', () => {
    expect(mood({ transactions: [expense(1)] }).mood).toBe('tired');
  });

  test('hedefe para ayrılınca heyecanlanır, sonra mutlu kalır', () => {
    expect(mood({ contributions: [contribution(10, '2026-12-23')] })).toEqual({ mood: 'excited', goalId: 'goal' });
    expect(mood({ contributions: [contribution(10, '2026-12-20')] }).mood).toBe('happy');
    expect(mood({ contributions: [contribution(10, '2026-11-20')] }).mood).toBe('calm');
  });

  test('hedef tamamlanınca bir hafta kutlar', () => {
    expect(mood({ contributions: [contribution(1000, '2026-12-17')] }).mood).toBe('celebrating');
    expect(mood({ contributions: [contribution(1000, '2026-12-16')] }).mood).toBe('happy');
  });

  test('hedeften geri alınan para kutlanmaz', () => {
    const contributions = [contribution(500, '2026-11-01'), contribution(-100, '2026-12-23')];
    expect(mood({ contributions }).mood).toBe('calm');
  });
});
