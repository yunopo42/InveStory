import { calculateVillage, moneySummary, paymentProgress, spendingSummary, type VillageInput } from '@/engine';
import type { Contribution, UpcomingPayment } from '@/shared/types';

const TODAY = '2026-12-10';
const kasko: UpcomingPayment = {
  id: 'pay',
  title: 'Kasko',
  category: 'insurance',
  amountKurus: 1_200_000,
  dueDate: '2027-05-20',
};
const saved = (amountKurus: number, date: string): Contribution => ({
  id: `${date}-${amountKurus}`,
  goalId: 'pay',
  amountKurus,
  date,
});

test('kalan dönem sayısı ve dönem başına pay', () => {
  // Aralık-Mayıs: 6 dönem.
  expect(paymentProgress(kasko, [], TODAY, 1)).toMatchObject({
    periodsLeft: 6,
    perPeriodKurus: 200_000,
    ready: false,
    due: false,
  });
});

test('bu dönem ayırınca pay küçülmez, tamamlanır', () => {
  const now = paymentProgress(kasko, [saved(200_000, '2026-12-05')], TODAY, 1);
  expect(now).toMatchObject({ perPeriodKurus: 200_000, savedThisPeriodKurus: 200_000, savedKurus: 200_000 });
  const next = paymentProgress(kasko, [saved(200_000, '2026-12-05')], '2027-01-02', 1);
  expect(next).toMatchObject({ perPeriodKurus: 200_000, savedThisPeriodKurus: 0, periodsLeft: 5 });
});

test('tarihi gelen ve parası tamam olan ödeme', () => {
  const full = [saved(1_200_000, '2026-12-05')];
  expect(paymentProgress(kasko, full, '2027-05-20', 1)).toMatchObject({ ready: true, due: true, perPeriodKurus: 0 });
  expect(paymentProgress({ ...kasko, paidOn: '2027-05-20' }, full, '2027-05-20', 1).due).toBe(false);
  expect(paymentProgress(kasko, [], '2027-08-01', 1)).toMatchObject({ periodsLeft: 1, perPeriodKurus: 1_200_000 });
});

describe('ödenince', () => {
  const input = (savedKurus: number): VillageInput => ({
    accounts: [{ id: 'a', name: 'Banka', kind: 'bank', openingBalanceKurus: 2_000_000 }],
    transactions: [
      { id: 't', type: 'expense', amountKurus: 1_200_000, category: 'insurance', accountId: 'a', date: TODAY },
    ],
    transfers: [],
    budgets: [{ id: 'b', category: 'insurance', limitKurus: 50_000, month: '2026-12' }],
    investments: [],
    sales: [],
    goals: [],
    contributions: savedKurus > 0 ? [saved(savedKurus, '2026-11-01')] : [],
    targets: [],
    payments: [{ ...kasko, dueDate: TODAY, paidOn: TODAY }],
    islands: [{ id: 'i', island: 'car', openedOn: '2026-01-01' }],
    startDay: 1,
    today: TODAY,
  });

  test('hazırlıklı ödeme binayı yıpratmaz, hazırlıksız ödeme yıpratır', () => {
    expect(calculateVillage(input(1_200_000)).buildings.insurance).toMatchObject({ level: 5, status: 'on-track' });
    expect(calculateVillage(input(0)).buildings.insurance).toMatchObject({ level: 1, status: 'over-limit' });
  });

  test('ayrılan para o dönemin bütçesine eklenir', () => {
    expect(spendingSummary('insurance', input(1_200_000), '2026-12', 1)).toMatchObject({
      budgetKurus: 1_250_000,
      preparedKurus: 1_200_000,
      overBudgetKurus: 0,
    });
    // Sonraki dönemin bütçesi eski hâlindedir.
    expect(spendingSummary('insurance', input(1_200_000), '2027-01', 1).budgetKurus).toBe(50_000);
  });

  test('ödenene kadar ayrılan para serbest değildir, ödenince ayrılmış sayılmaz', () => {
    const paid = input(1_200_000);
    const waiting = { ...paid, transactions: [], payments: [kasko] };
    expect(moneySummary(waiting, '2026-12', 1)).toMatchObject({ allocatedKurus: 1_200_000, freeKurus: 800_000 });
    expect(moneySummary(paid, '2026-12', 1)).toMatchObject({ allocatedKurus: 0, freeKurus: 800_000 });
  });
});
