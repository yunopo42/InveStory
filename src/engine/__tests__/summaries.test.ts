import {
  accountBalances,
  averageMonthlyExpense,
  DEFAULT_ACCOUNT_ID,
  goalProgress,
  isAccountInUse,
  moneySummary,
  spendingSummary,
  transferSavings,
} from '@/engine';
import { addMonths } from '@/engine/month';
import {
  mockAccounts,
  mockContributions,
  mockGoals,
  mockInvestments,
  mockTransactions,
  mockTransfers,
} from '@/shared/mock';
import type { Budget, Transaction } from '@/shared/types';

const MONTH = '2026-12';

const records = {
  accounts: mockAccounts,
  transactions: mockTransactions,
  transfers: mockTransfers,
  investments: mockInvestments,
  goals: mockGoals,
  contributions: mockContributions,
};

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

describe('hesaplar', () => {
  const balances = (input = records) =>
    Object.fromEntries(accountBalances(input).map((item) => [item.account.id, item.balanceKurus]));

  test('bakiye: açılış, gelir, gider, transfer ve hesaptan ödenen yatırım', () => {
    expect(balances()).toEqual({
      [DEFAULT_ACCOUNT_ID]: 0,
      'acc-bank': 1_500_000 + 4_500_000 - 84_550 - 30_000 - 61_225 - 100_000 - 500_000,
      'acc-cash': 50_000 - 42_000 + 100_000,
    });
  });

  test('hesabı yazılmamış ya da silinmiş kayıtlar varsayılan hesaba sayılır', () => {
    const input = { ...records, accounts: [] };
    const total = Object.values(balances()).reduce((sum, item) => sum + item, 0);
    expect(balances(input)).toEqual({ [DEFAULT_ACCOUNT_ID]: total - 1_550_000 });
  });

  test('kaydı olan hesap kullanımdadır', () => {
    expect(isAccountInUse('acc-cash', records)).toBe(true);
    expect(isAccountInUse('acc-new', records)).toBe(false);
  });
});

describe('para özeti', () => {
  test('nakit, ayrılan para, yatırım ve net varlık', () => {
    expect(moneySummary(records, MONTH)).toEqual({
      incomeKurus: 4_500_000,
      expenseKurus: 217_775,
      cashKurus: 5_332_225,
      allocatedKurus: 900_000,
      freeKurus: 4_432_225,
      investedKurus: 1_700_000,
      investmentValueKurus: 1_822_500,
      unrealizedKurus: 122_500,
      netWorthKurus: 7_154_725,
    });
  });

  test('silinen hedefe ayrılan para serbest kalır', () => {
    expect(moneySummary({ ...records, goals: [] }, MONTH)).toMatchObject({
      allocatedKurus: 0,
      freeKurus: 5_332_225,
    });
  });

  test('transfer gelir, gider ya da net varlık değiştirmez', () => {
    expect(moneySummary({ ...records, transfers: [] }, MONTH)).toEqual(moneySummary(records, MONTH));
  });

  test('değer artışı nakit değildir, net varlığı artırır', () => {
    const before = moneySummary(records, MONTH);
    const after = moneySummary(
      { ...records, investments: mockInvestments.map((item) => ({ ...item, currentValueKurus: 2_000_000 })) },
      MONTH
    );
    expect(after.cashKurus).toBe(before.cashKurus);
    expect(after.incomeKurus).toBe(before.incomeKurus);
    expect(after.netWorthKurus - before.netWorthKurus).toBe(4_000_000 - 1_822_500);
  });

  test('ortalama gider son üç tamamlanmış aydan gelir', () => {
    const months = ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
    const list = months.map((month, index) => ({
      ...transactions[0],
      id: month,
      amountKurus: (index + 1) * 100,
      date: `${month}-05`,
    }));
    expect(averageMonthlyExpense(list, MONTH)).toBe(300);
    expect(averageMonthlyExpense(list.slice(4), MONTH)).toBe(500);
    expect(averageMonthlyExpense([], MONTH)).toBe(0);
  });
});

test('ay toplama yıl sınırını geçer', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -1)).toBe('2026-12');
  expect(addMonths('2026-03', -14)).toBe('2025-01');
});

describe('hedef', () => {
  const [trip] = mockGoals;

  test('ilerleme, inşaat aşaması ve aylık pay', () => {
    expect(goalProgress(trip, mockContributions, '2026-12-25')).toEqual({
      savedKurus: 900_000,
      remainingKurus: 2_100_000,
      percent: 30,
      stage: 1,
      done: false,
      monthlyKurus: 262_500,
    });
  });

  test('bir kuruş eksikken tamamlanmış görünmez', () => {
    const saved = (amountKurus: number) =>
      goalProgress(trip, [{ ...mockContributions[0], amountKurus }], '2026-12-25');
    expect(saved(2_999_999)).toMatchObject({ percent: 99, stage: 3, done: false });
    expect(saved(3_500_000)).toMatchObject({ percent: 100, stage: 4, done: true, monthlyKurus: null });
  });

  test('tarihi geçmiş ya da tarihsiz hedefte aylık pay yoktur', () => {
    expect(goalProgress(trip, [], '2027-07-02').monthlyKurus).toBeNull();
    expect(goalProgress(mockGoals[1], [], '2026-12-25').monthlyKurus).toBeNull();
  });
});

describe('harcama özeti', () => {
  test('tasarrufu ve aşımı hesaplar', () => {
    expect(spendingSummary('market', transactions, budgets, MONTH)).toEqual({
      spentKurus: 300_000,
      budgetKurus: 400_000,
      savedKurus: 100_000,
      overBudgetKurus: 0,
      status: 'on-track',
    });
    expect(spendingSummary('restaurant', transactions, budgets, MONTH)).toMatchObject({
      savedKurus: 0,
      overBudgetKurus: 100_000,
      status: 'over-limit',
    });
  });

  test('bütçe yoksa tasarruf ve aşım yoktur', () => {
    expect(spendingSummary('market', transactions, [], MONTH)).toMatchObject({
      budgetKurus: null,
      savedKurus: 0,
      overBudgetKurus: 0,
      status: 'no-budget',
    });
  });
});

describe('tasarruf aktarma', () => {
  const limits = (list: Budget[]) => list.map((item) => item.limitKurus);

  test('verenin bütçesi azalır, alanın sınırı artar, toplam plan değişmez', () => {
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
