import {
  accountBalances,
  DEFAULT_ACCOUNT_ID,
  goalProgress,
  isAccountInUse,
  moneySummary,
  neededPerPeriod,
  spendingSummary,
  transferSavings,
  withBudget,
} from '@/engine';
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
  payments: [],
  contributions: mockContributions,
  sales: [],
  recurring: [],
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

const spending = (list: Budget[]) => ({ transactions, budgets: list, payments: [], contributions: [] });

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
    expect(moneySummary(records, MONTH, 1)).toEqual({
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
    expect(moneySummary({ ...records, goals: [] }, MONTH, 1)).toMatchObject({
      allocatedKurus: 0,
      freeKurus: 5_332_225,
    });
  });

  test('transfer gelir, gider ya da net varlık değiştirmez', () => {
    expect(moneySummary({ ...records, transfers: [] }, MONTH, 1)).toEqual(moneySummary(records, MONTH, 1));
  });

  test('değer artışı nakit değildir, net varlığı artırır', () => {
    const before = moneySummary(records, MONTH, 1);
    const after = moneySummary(
      { ...records, investments: mockInvestments.map((item) => ({ ...item, currentValueKurus: 2_000_000 })) },
      MONTH,
      1
    );
    expect(after.cashKurus).toBe(before.cashKurus);
    expect(after.incomeKurus).toBe(before.incomeKurus);
    expect(after.netWorthKurus - before.netWorthKurus).toBe(4_000_000 - 1_822_500);
  });
});

describe('hedef', () => {
  const [trip] = mockGoals;

  test('ilerleme ve inşaat aşaması', () => {
    expect(goalProgress(trip, mockContributions)).toEqual({
      savedKurus: 900_000,
      remainingKurus: 2_100_000,
      percent: 30,
      stage: 1,
      done: false,
    });
  });

  test('bir kuruş eksikken tamamlanmış görünmez', () => {
    const saved = (amountKurus: number) =>
      goalProgress(trip, [{ ...mockContributions[0], amountKurus }]);
    expect(saved(2_999_999)).toMatchObject({ percent: 99, stage: 3, done: false });
    expect(saved(3_500_000)).toMatchObject({ percent: 100, stage: 4, done: true });
  });

  test('dönemlik pay, içinde bulunulan dönemi de sayar', () => {
    const needed = (today: string, startDay: number) =>
      neededPerPeriod(trip, goalProgress(trip, mockContributions), today, startDay);
    // Aralık-Temmuz: 8 dönem. Dönem 15'inde başlıyorsa 1 Temmuz, 15 Haziran dönemindedir: 7 dönem.
    expect(needed('2026-12-25', 1)).toBe(262_500);
    expect(needed('2026-12-25', 15)).toBe(300_000);
  });

  test('tarihsiz, tarihi geçmiş ya da dolmuş hedefte dönemlik pay yoktur', () => {
    const [saved] = mockContributions;
    const full = goalProgress(trip, [{ ...saved, amountKurus: 3_000_000 }]);
    expect(neededPerPeriod(trip, goalProgress(trip, []), '2027-07-02', 1)).toBeNull();
    expect(neededPerPeriod(mockGoals[1], goalProgress(mockGoals[1], []), '2026-12-25', 1)).toBeNull();
    expect(neededPerPeriod(trip, full, '2026-12-25', 1)).toBeNull();
  });
});

describe('harcama özeti', () => {
  test('tasarrufu ve aşımı hesaplar', () => {
    expect(spendingSummary('market', spending(budgets), MONTH, 1)).toEqual({
      spentKurus: 300_000,
      budgetKurus: 400_000,
      preparedKurus: 0,
      savedKurus: 100_000,
      overBudgetKurus: 0,
      status: 'on-track',
    });
    expect(spendingSummary('restaurant', spending(budgets), MONTH, 1)).toMatchObject({
      savedKurus: 0,
      overBudgetKurus: 100_000,
      status: 'over-limit',
    });
  });

  test('bütçe yoksa tasarruf ve aşım yoktur', () => {
    expect(spendingSummary('market', spending([]), MONTH, 1)).toMatchObject({
      budgetKurus: null,
      savedKurus: 0,
      overBudgetKurus: 0,
      status: 'no-budget',
    });
  });
});

describe('bütçe', () => {
  const limit = (list: Budget[], period: string) =>
    spendingSummary('market', { ...spending(list), transactions: [] }, period, 1).budgetKurus;

  test('yenisi konana kadar sonraki dönemlerde sürer, öncesine etki etmez', () => {
    expect(['2026-10', '2026-11', '2026-12', '2027-05'].map((period) => limit(budgets, period))).toEqual([
      null,
      100,
      400_000,
      400_000,
    ]);
  });

  test('değişiklik yalnızca o dönemden sonrasını etkiler', () => {
    const changed = withBudget(budgets, 'market', '2027-01', 700);
    expect([limit(changed, '2026-12'), limit(changed, '2027-01'), limit(changed, '2027-02')]).toEqual([
      400_000, 700, 700,
    ]);
    expect(limit(withBudget(changed, 'market', '2027-01', 400_000), '2027-01')).toBe(400_000);
    expect(withBudget(changed, 'market', '2027-01', 400_000)).toHaveLength(budgets.length);
  });

  test('kaldırılan bütçe sonraki dönemlerde de yoktur, geçmişte kalır', () => {
    const removed = withBudget(budgets, 'market', MONTH, null);
    expect([limit(removed, '2026-11'), limit(removed, MONTH), limit(removed, '2027-01')]).toEqual([
      100,
      null,
      null,
    ]);
    expect(limit(withBudget(removed, 'market', '2027-01', 900), '2027-01')).toBe(900);
  });
});

describe('tasarruf aktarma', () => {
  const limits = (list: Budget[]) => list.map((item) => item.limitKurus);

  test('verenin bütçesi azalır, alanın sınırı artar, toplam plan değişmez', () => {
    const before = structuredClone(budgets);
    const result = transferSavings(
      spending(budgets),
      { from: 'market', to: 'restaurant', amountKurus: 100_000, period: MONTH },
      1
    );
    expect(limits(result)).toEqual([100, 100_000, 300_000, 300_000]);
    expect(spendingSummary('restaurant', spending(result), MONTH, 1).overBudgetKurus).toBe(0);
    expect(spendingSummary('market', spending(result), MONTH, 1).savedKurus).toBe(0);
    expect(budgets).toEqual(before);
  });

  test('yatırıma aktarınca yalnızca verenin bütçesi azalır', () => {
    const result = transferSavings(
      spending(budgets),
      { from: 'market', to: 'investment', amountKurus: 40_000, period: MONTH },
      1
    );
    expect(limits(result)).toEqual([100, 200_000, 100_000, 360_000]);
  });

  test.each([
    ['tasarruftan fazla tutar', { from: 'market', to: 'restaurant', amountKurus: 100_001 }],
    ['sıfır tutar', { from: 'market', to: 'restaurant', amountKurus: 0 }],
    ['kesirli tutar', { from: 'market', to: 'restaurant', amountKurus: 1.5 }],
    ['bütçesini aşmamış alıcı', { from: 'market', to: 'transport', amountKurus: 1 }],
    ['bütçesi olmayan alıcı', { from: 'market', to: 'other', amountKurus: 1 }],
    ['kendine aktarma', { from: 'market', to: 'market', amountKurus: 1 }],
  ] as const)('%s kabul edilmez', (_, transfer) => {
    expect(() => transferSavings(spending(budgets), { ...transfer, period: MONTH }, 1)).toThrow(RangeError);
  });
});
