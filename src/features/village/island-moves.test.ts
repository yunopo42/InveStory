import type { Transaction } from '@/shared/types';

import { movableRecords, suggestsCar } from './island-moves';

const expense = (id: string, note: string, date = '2026-12-10', category = 'transport'): Transaction =>
  ({ id, type: 'expense', amountKurus: 10_000, category, note, date }) as Transaction;

const PERIOD = '2026-12';

test('ada açılınca yalnızca bu dönemin ve o adanın kayıtları taşınabilir', () => {
  const records = [
    expense('yakit', 'Shell benzin'),
    expense('otopark', 'İspark'),
    expense('taksi', 'BiTaksi'),
    expense('eski', 'Opet', '2026-11-10'),
    expense('zaten', 'Opet', '2026-12-11', 'fuel'),
  ];

  expect(movableRecords('car', records, PERIOD, 1).map(({ id, category }) => [id, category])).toEqual([
    ['yakit', 'fuel'],
    ['otopark', 'tolls'],
  ]);
  expect(movableRecords('family', records, PERIOD, 1)).toEqual([]);
});

test('aynı dönemde üç yakıt kaydından sonra Araba Adası önerilir', () => {
  const fuel = ['a', 'b', 'c'].map((id) => expense(id, 'Petrol Ofisi'));

  expect(suggestsCar(fuel.slice(0, 2), PERIOD, 1)).toBe(false);
  expect(suggestsCar(fuel, PERIOD, 1)).toBe(true);
  expect(suggestsCar(fuel, '2026-11', 1)).toBe(false);
});
