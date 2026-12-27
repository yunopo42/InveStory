import {
  addPeriods,
  dayOf,
  isInPeriod,
  pastPeriods,
  periodEnd,
  periodOf,
  periodReport,
  periodStart,
  type VillageInput,
} from '@/engine';
import type { Transaction } from '@/shared/types';

describe('dönem', () => {
  test('gün Türkiye saatine göre değişir', () => {
    expect(dayOf('2026-12-31T20:59:59.000Z')).toBe('2026-12-31');
    expect(dayOf('2026-12-31T21:00:00.000Z')).toBe('2027-01-01');
    expect(() => dayOf('dün')).toThrow(RangeError);
  });

  test('dönem eklemek yıl sınırını geçer', () => {
    expect(addPeriods('2026-12', 1)).toBe('2027-01');
    expect(addPeriods('2027-01', -1)).toBe('2026-12');
    expect(addPeriods('2026-03', -14)).toBe('2025-01');
  });

  test('ayın 15i: 15 Aralık - 14 Ocak', () => {
    expect([periodStart('2026-12', 15), periodEnd('2026-12', 15)]).toEqual(['2026-12-15', '2027-01-14']);
    expect(periodOf('2026-12-14', 15)).toBe('2026-11');
    expect(periodOf('2026-12-15', 15)).toBe('2026-12');
    expect(periodOf('2027-01-14', 15)).toBe('2026-12');
  });

  test('ayın 1i: takvim ayı', () => {
    expect([periodStart('2026-02', 1), periodEnd('2026-02', 1)]).toEqual(['2026-02-01', '2026-02-28']);
  });

  test('ayda o gün yoksa ayın son günü başlar', () => {
    expect([periodStart('2027-02', 31), periodEnd('2027-02', 31)]).toEqual(['2027-02-28', '2027-03-30']);
    expect(periodStart('2028-02', 30)).toBe('2028-02-29');
  });

  test('hangi gün seçilirse seçilsin her gün tek bir döneme aittir', () => {
    for (let startDay = 1; startDay <= 31; startDay++) {
      let previous = periodOf('2027-01-01', startDay);
      for (let index = 1; index < 800; index++) {
        const date = new Date(Date.UTC(2027, 0, 1 + index)).toISOString().slice(0, 10);
        const period = periodOf(date, startDay);
        expect(date >= periodStart(period, startDay) && date <= periodEnd(period, startDay)).toBe(true);
        expect([previous, addPeriods(previous, 1)]).toContain(period);
        previous = period;
      }
    }
    expect(isInPeriod('2027-01-14', '2026-12', 15)).toBe(true);
  });
});

describe('geçmiş dönemler', () => {
  const record = (type: Transaction['type'], tl: number, date: string): Transaction => ({
    id: `${type}-${date}`,
    type,
    amountKurus: tl * 100,
    category: type === 'income' ? 'other' : 'market',
    date,
  });
  const input: VillageInput = {
    accounts: [{ id: 'bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 0 }],
    transactions: [
      record('income', 2000, '2026-10-15'),
      record('expense', 1200, '2026-10-20'),
      record('income', 2000, '2026-11-15'),
      record('expense', 600, '2026-12-14'),
      record('expense', 300, '2026-12-20'),
    ].map((item) => ({ ...item, accountId: 'bank' })),
    transfers: [],
    budgets: [{ id: 'b', category: 'market', limitKurus: 100_000, month: '2026-10' }],
    sales: [],
    investments: [
      { id: 'old', name: 'Altın', kind: 'gold', costKurus: 50_000, currentValueKurus: 90_000, purchasedAt: '2024-01-01' },
      { id: 'new', name: 'Fon', kind: 'fund', costKurus: 50_000, currentValueKurus: 1, purchasedAt: '2026-11-20', accountId: 'bank' },
    ],
    goals: [],
    contributions: [],
    targets: [
      { id: 't1', building: 'bank', targetKurus: 200_000, fromKurus: 0, since: '2026-10-15' },
      { id: 't2', building: 'investment', targetKurus: 150_000, fromKurus: 50_000, since: '2026-10-15' },
    ],
    payments: [],
    islands: [],
    startDay: 15,
    today: '2026-12-26',
  };

  test('kaydı olan dönemleri yeniden eskiye verir, süreni saymaz', () => {
    expect(pastPeriods(input)).toEqual(['2026-11', '2026-10']);
    expect(pastPeriods({ ...input, startDay: 1 })).toEqual(['2026-11', '2026-10']);
    expect(pastPeriods({ ...input, today: '2026-10-20' })).toEqual([]);
  });

  test('biten dönemi o dönemin son gününe göre hesaplar', () => {
    const report = periodReport(input, '2026-11');
    expect(report).toMatchObject({
      start: '2026-11-15',
      end: '2026-12-14',
      incomeKurus: 200_000,
      expenseKurus: 60_000,
      saved: { bank: 170_000, investment: 100_000 },
      change: { bank: 90_000, investment: 50_000 },
      budgets: { total: 1, kept: 1 },
    });
    expect(report.village.buildings.market.level).toBe(4);
    expect(report.village.buildings.bank).toMatchObject({ level: 4, percent: 85 });
    expect(report.village.buildings.investment).toMatchObject({ level: 3, percent: 50 });
  });

  test('aşılan bütçeyi gösterir', () => {
    const report = periodReport(input, '2026-10');
    expect(report.budgets).toEqual({ total: 1, kept: 0 });
    expect(report.village.buildings.market.level).toBe(1);
  });

  test('sonradan eklenen kayıt geçmiş dönemi değiştirmez', () => {
    const later = { ...record('expense', 5000, '2026-12-25'), accountId: 'bank' };
    const changed = { ...input, transactions: [...input.transactions, later] };
    expect(periodReport(changed, '2026-11')).toEqual(periodReport(input, '2026-11'));
  });

  test('süren dönem bugüne kadar hesaplanır', () => {
    expect(periodReport(input, '2026-12')).toMatchObject({ end: '2027-01-14', expenseKurus: 30_000 });
  });
});
