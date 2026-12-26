import { dayBefore, formatDate, formatPeriod, parseDate, today } from './date';

test('bugünü yerel saate göre verir', () => {
  expect(today(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(today(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
});

test('tarihi gün.ay.yıl olarak gösterir', () => {
  expect(formatDate('2026-06-15')).toBe('15.06.2026');
});

test.each([
  ['15.06.2026', '2026-06-15'],
  ['5.6.2026', '2026-06-05'],
  ['05/06/2026', '2026-06-05'],
  ['29.02.2024', '2024-02-29'],
])('"%s" tarihini okur', (input, expected) => {
  expect(parseDate(input)).toBe(expected);
});

test.each(['', '31.02.2026', '29.02.2026', '12.13.2026', '0.1.2026', '15.06.26', '2026-06-15'])(
  '"%s" geçersiz sayılır',
  (input) => {
    expect(parseDate(input)).toBeNull();
  }
);

test('bir önceki günü ay ve yıl başında da bulur', () => {
  expect(dayBefore('2026-12-25')).toBe('2026-12-24');
  expect(dayBefore('2024-03-01')).toBe('2024-02-29');
  expect(dayBefore('2026-01-01')).toBe('2025-12-31');
});

test('dönemi ay adıyla ya da gün aralığıyla yazar', () => {
  expect(formatPeriod('2026-12', 1)).toBe('Aralık 2026');
  expect(formatPeriod('2026-12', 15)).toBe('15 Aralık – 14 Ocak');
  expect(formatPeriod('2027-01', 31)).toBe('31 Ocak – 27 Şubat');
});
