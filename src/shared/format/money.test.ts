import { formatTl, parseTl, toAmountInput } from './money';

test.each([
  [0, '0 TL'],
  [5, '0,05 TL'],
  [84550, '845,50 TL'],
  [1350000, '13.500 TL'],
  [123456789, '1.234.567,89 TL'],
  [-27500, '-275 TL'],
])('%i kuruşu gösterir', (kurus, expected) => {
  expect(formatTl(kurus)).toBe(expected);
});

test.each([
  ['1250', 125000],
  ['1.250', 125000],
  ['1.250,5', 125050],
  ['1.250,50', 125050],
  ['1250.50', 125050],
  ['0,07', 7],
  [' 12.000 ', 1200000],
  ['1.234.567,89', 123456789],
])('"%s" tutarını kuruşa çevirir', (input, expected) => {
  expect(parseTl(input)).toBe(expected);
});

test.each(['', 'abc', '-50', '12,345', '1.25.000', '1,2,3', '1e5', '1234567890123'])(
  '"%s" geçersiz sayılır',
  (input) => {
    expect(parseTl(input)).toBeNull();
  }
);

test('ondalık tutarlar yuvarlama hatası olmadan gidip gelir', () => {
  for (const kurus of [1, 29, 1999, 113_57, 4_35, 100_000_01]) {
    expect(parseTl(toAmountInput(kurus))).toBe(kurus);
  }
});
