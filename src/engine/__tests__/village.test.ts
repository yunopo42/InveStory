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
import type {
  Budget,
  Goal,
  Investment,
  InvestmentKind,
  SavingsTarget,
  Transaction,
  VillageState,
} from '@/shared/types';

const TODAY = '2026-12-23';

function village(input: Partial<VillageInput> = {}): VillageState {
  return calculateVillage({
    accounts: [],
    transactions: [],
    transfers: [],
    budgets: [],
    investments: [],
    sales: [],
    goals: [],
    contributions: [],
    targets: [],
    payments: [],
    islands: [],
    startDay: 1,
    today: TODAY,
    ...input,
  });
}

let nextId = 0;
const id = () => `id-${nextId++}`;

const income = (tl: number, date = '2026-12-01'): Transaction => ({
  id: id(),
  type: 'income',
  amountKurus: Math.round(tl * 100),
  category: 'other',
  date,
});

const expense = (tl: number, date = '2026-12-05', category: Transaction['category'] = 'market'): Transaction => ({
  id: id(),
  type: 'expense',
  amountKurus: Math.round(tl * 100),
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

const target = (
  building: SavingsTarget['building'],
  tl: number,
  { from = 0, since = '2026-12-01' } = {}
): SavingsTarget => ({ id: id(), building, targetKurus: tl * 100, fromKurus: from * 100, since });

test('kayıt yoksa bütün binalar 1. seviyededir, ejderha sakindir', () => {
  const { buildings, dragon } = village();
  expect(Object.keys(buildings)).toHaveLength(22);
  expect(Object.values(buildings).every((item) => item.level === 1)).toBe(true);
  expect(buildings.market).toMatchObject({ status: 'no-budget', percent: null });
  expect(buildings.bank).toMatchObject({ status: 'on-track', percent: null, stars: 0 });
  expect(dragon).toEqual({ mood: 'calm' });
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
    targets: [target('bank', 100_000), target('investment', 20_000)],
  });
  expect(buildings.bank).toMatchObject({ level: 3, percent: 53 });
  expect(buildings.investment).toMatchObject({ level: 4, percent: 85 });
  expect(buildings.treasury).toMatchObject({ level: 3, percent: 69 });
  expect(buildings.farm).toMatchObject({ level: 5, percent: 100 });
  expect(buildings.market).toMatchObject({ level: 5, status: 'on-track', percent: 14 });
  expect(buildings.housing).toMatchObject({ level: 1, status: 'no-budget' });
  // Pazar, Han ve Ahır 5; bütçesi olmayan üç bina sayılmaz.
  expect(buildings.castle.level).toBe(4);
  expect(dragon.mood).toBe('happy');
});

describe('harcama binaları', () => {
  test.each([
    [0, 5],
    [499.99, 5],
    [500, 4],
    [749.99, 4],
    [750, 3],
    [899.99, 3],
    [900, 2],
    [1000, 2],
    [1000.01, 1],
    [9000, 1],
  ])('1.000 TL bütçede %d TL harcayınca %i. seviyeye iner', (spent, level) => {
    const transactions = spent > 0 ? [expense(spent)] : [];
    expect(village({ budgets: [budget(1000)], transactions }).buildings.market.level).toBe(level);
  });

  test('ev, bütçe aşılmadıkça yıpranmaz ve uyarı vermez', () => {
    const house = (spent: number) =>
      village({
        budgets: [budget(1000, '2026-12', 'housing')],
        transactions: [expense(spent, '2026-12-05', 'housing')],
      }).buildings.housing;
    expect(house(1000)).toMatchObject({ level: 5, status: 'on-track', percent: 100 });
    expect(house(1001)).toMatchObject({ level: 1, status: 'over-limit' });
  });

  test('yeni dönemde bina 5. seviyeden, bütçesi aynı kalarak başlar', () => {
    const input = { budgets: [budget(1000)], transactions: [expense(950)] };
    const on = (today: string) => village({ ...input, today }).buildings.market;
    expect(on('2026-12-31')).toMatchObject({ level: 2, status: 'near-limit' });
    expect(on('2027-01-01')).toMatchObject({ level: 5, status: 'on-track' });
    expect(on('2027-06-01')).toMatchObject({ level: 5, status: 'on-track' });
  });

  test('dönem, seçilen günde değişir', () => {
    const input = {
      startDay: 15,
      budgets: [budget(1000, '2026-11')],
      transactions: [expense(600, '2026-12-14'), expense(800, '2026-12-15')],
    };
    const level = (today: string) => village({ ...input, today }).buildings.market.level;
    expect(level('2026-12-14')).toBe(4);
    expect(level('2026-12-15')).toBe(3);
    expect(level('2027-01-14')).toBe(3);
    expect(level('2027-01-15')).toBe(5);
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

  test('bütçesi olmayan bina ne kadar harcanırsa harcansın ölçülmez', () => {
    const { market, castle } = village({ transactions: [income(100_000), expense(90_000)] }).buildings;
    expect(market).toMatchObject({ status: 'no-budget', percent: null });
    // Çiftlik 5; banka, yatırım ve hazine 1.
    expect(castle.level).toBe(2);
  });
});

describe('banka ve yatırım', () => {
  test.each([
    [0, 1, 0],
    [249, 1, 24],
    [250, 2, 25],
    [500, 3, 50],
    [750, 4, 75],
    [999.99, 4, 99],
    [1000, 5, 100],
    [5000, 5, 100],
  ])('1.000 TL hedefte %d TL varken %i. seviyededir', (saved, level, percent) => {
    const transactions = saved > 0 ? [income(saved)] : [];
    const { bank } = village({ targets: [target('bank', 1000)], transactions }).buildings;
    expect(bank).toMatchObject({ level, percent });
  });

  test('hedef konduğunda parası olan da 1. seviyeden başlar', () => {
    const targets = [target('bank', 3000, { from: 1000 })];
    const bank = (tl: number) => village({ targets, transactions: [income(tl)] }).buildings.bank;
    expect(bank(1000)).toMatchObject({ level: 1, percent: 0 });
    expect(bank(2000)).toMatchObject({ level: 3, percent: 50 });
    expect(bank(100)).toMatchObject({ level: 1, percent: 0 });
  });

  test('dönem değişince sıfırlanmaz, harcadıkça geriler', () => {
    const targets = [target('bank', 1000)];
    const transactions = [income(800), expense(400, '2027-01-10')];
    const level = (today: string) => village({ targets, transactions, today }).buildings.bank.level;
    expect(level('2026-12-31')).toBe(4);
    expect(level('2027-01-01')).toBe(4);
    expect(level('2027-01-10')).toBe(2);
  });

  test('yatırıma giden para bankadan mağaraya geçer', () => {
    const accounts = [{ id: 'bank', name: 'Banka', kind: 'bank' as const, openingBalanceKurus: 100_000 }];
    const targets = [target('bank', 1000), target('investment', 1000)];
    const bought = { ...investment('gold', 500), accountId: 'bank' };
    const before = village({ accounts, targets }).buildings;
    const after = village({ accounts, targets, investments: [bought] }).buildings;
    expect([before.bank.level, before.investment.level]).toEqual([5, 1]);
    expect([after.bank.level, after.investment.level]).toEqual([3, 3]);
  });

  test('mağara fiyata değil yatırılan paraya bakar', () => {
    const targets = [target('investment', 1000)];
    const level = (currentValueKurus: number) =>
      village({ targets, investments: [{ ...investment('stock', 500), currentValueKurus }] }).buildings
        .investment.level;
    expect(level(1)).toBe(3);
    expect(level(900_000)).toBe(3);
  });

  test('yatırım hesabında bekleyen para yatırıma sayılır', () => {
    const accounts = [
      { id: 'broker', name: 'Aracı kurum', kind: 'investment' as const, openingBalanceKurus: 50_000 },
    ];
    const targets = [target('bank', 1000), target('investment', 1000)];
    const { bank, investment: cave } = village({ accounts, targets }).buildings;
    expect(bank.level).toBe(1);
    expect(cave.level).toBe(3);
  });

  test('dolan hedef yıldız olur, yeni hedef 1. seviyeden başlar ve para yerinde kalır', () => {
    const first = target('bank', 1000);
    const transactions = [income(1000)];
    expect(village({ targets: [first], transactions }).buildings.bank).toMatchObject({ level: 5, stars: 1 });

    const targets = [first, target('bank', 5000, { from: 1000, since: '2026-12-20' })];
    expect(village({ targets, transactions }).buildings.bank).toMatchObject({ level: 1, stars: 1, percent: 0 });
    // Yeni hedeften önceki gün hâlâ ilk hedefe göre ölçülür.
    expect(village({ targets, transactions, today: '2026-12-19' }).buildings.bank).toMatchObject({
      level: 5,
      stars: 1,
    });
  });
});

describe('diğer binalar', () => {
  test('çiftlik gelirin bütçeyi karşılama oranıdır ve her dönem baştan başlar', () => {
    const input = { budgets: [budget(1000), budget(1000, '2026-12', 'other')] };
    const farm = (tl: number, today = TODAY) =>
      village({ ...input, transactions: [income(tl)], today }).buildings.farm;
    expect(farm(400)).toMatchObject({ level: 1, percent: 20 });
    expect(farm(1000)).toMatchObject({ level: 3, percent: 50 });
    expect(farm(9000)).toMatchObject({ level: 5, percent: 100 });
    expect(farm(9000, '2027-01-01')).toMatchObject({ level: 1, percent: 0 });
  });

  test('bütçe yoksa çiftlik geliri giderle karşılaştırır', () => {
    const farm = (...transactions: Transaction[]) => village({ transactions }).buildings.farm.level;
    expect(farm(income(100))).toBe(5);
    expect(farm(income(100), expense(200))).toBe(3);
    expect(farm(expense(200))).toBe(1);
  });

  test('hazine iki hedefin ortalamasıdır', () => {
    const input = { transactions: [income(1000)], targets: [target('bank', 1000)] };
    expect(village(input).buildings.treasury).toMatchObject({ level: 3, percent: 50 });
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
