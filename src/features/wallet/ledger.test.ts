import { mockTransactions, mockTransfers } from '@/shared/mock';

import { periodLedger, spendingByCategory } from './ledger';

test('dönemin işlemlerini günlere ayırır, en yeni gün üsttedir', () => {
  const days = periodLedger(
    [...mockTransactions, { ...mockTransactions[1], id: 'later', date: '2026-12-05' }],
    mockTransfers,
    '2026-12',
    1
  );

  expect(days.map((day) => day.date)).toEqual([
    '2026-12-15',
    '2026-12-10',
    '2026-12-08',
    '2026-12-05',
    '2026-12-02',
    '2026-12-01',
  ]);
  expect(days[3].items.map((item) => item.id)).toEqual(['later', 'tx-2']);
  expect(days[4].items[0].kind).toBe('transfer');
});

test('başka dönemin kaydını göstermez', () => {
  const days = periodLedger(mockTransactions, mockTransfers, '2026-12', 10);
  expect(days.map((day) => day.date)).toEqual(['2026-12-15', '2026-12-10']);
  expect(periodLedger(mockTransactions, mockTransfers, '2026-11', 1)).toEqual([]);
});

test('dönemin giderini kategorilere, çoktan aza ayırır', () => {
  const spending = spendingByCategory(mockTransactions, '2026-12', 1);

  expect(spending.map(({ category }) => category)).toEqual(['market', 'other', 'restaurant', 'transport']);
  expect(spending[0]).toEqual({ category: 'market', spentKurus: 84550, percent: 39 });
  expect(spendingByCategory(mockTransactions, '2026-11', 1)).toEqual([]);
});
