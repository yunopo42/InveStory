import { calculateVillage, moneySummary } from '@/engine';
import { mockInvestments } from '@/shared/mock';
import type { ExchangeRates, Investment } from '@/shared/types';

import {
  currencyValue,
  formatCurrencyAmount,
  rateSourceText,
  withCurrentRates,
} from './currency-value';

const TODAY = '2026-12-25';
const rate = (tryPerUnit: number) => ({ tryPerUnit, date: '2026-12-24', fetchedOn: TODAY });
const RATES: ExchangeRates = { USD: rate(51.604), EUR: rate(55.1905), GBP: rate(65.924) };

const dollars: Investment = {
  id: 'inv-usd',
  name: 'Dolar',
  kind: 'currency',
  costKurus: 400_000,
  currentValueKurus: 450_000,
  currency: 'USD',
  currencyAmountCents: 10_000,
  purchasedAt: '2026-09-01',
};

test.each([
  [10_000, 51.604, 516_040],
  [1, 51.604, 52],
  [10_050, 55.1905, 554_665],
  // Bilgisayar bu çarpımı 100,49999999999999 bulur; doğrusu 100,5 olduğu için yukarı yuvarlanır.
  [100, 1.005, 101],
])('%i cent × %d = %i kuruş', (amountCents, tryPerUnit, expected) => {
  expect(currencyValue(amountCents, rate(tryPerUnit))).toBe(expected);
});

test('kuru olan dövizin değeri kurdan gelir', () => {
  expect(withCurrentRates([dollars], RATES)).toEqual([
    { ...dollars, currentValueKurus: 516_040 },
  ]);
});

test('kur yoksa kayıttaki değer kalır', () => {
  expect(withCurrentRates([dollars], {})).toEqual([dollars]);
  expect(withCurrentRates([dollars], { EUR: rate(55.1905) })).toEqual([dollars]);
});

test('para birimi olmayan eski döviz ve diğer türler değişmez', () => {
  const { currency, currencyAmountCents, ...old } = dollars;
  const investments = [old, ...mockInvestments];

  expect(withCurrentRates(investments, RATES)).toEqual(investments);
});

test('kur değişince net varlık değişir, bina seviyesi değişmez', () => {
  const at = (tryPerUnit: number) => {
    const records = {
      accounts: [],
      transactions: [],
      transfers: [],
      budgets: [],
      investments: withCurrentRates([dollars, ...mockInvestments], { USD: rate(tryPerUnit) }),
      goals: [],
      contributions: [],
    };
    return {
      netWorth: moneySummary(records, '2026-12').netWorthKurus,
      level: calculateVillage({ ...records, previousVillage: null, now: `${TODAY}T12:00:00.000Z` })
        .buildings.investment.level,
    };
  };

  expect(at(100).netWorth - at(10).netWorth).toBe(900_000);
  expect(at(100).level).toBe(at(10).level);
});

test('kaynağı, kurun gününü ve miktarı yazar', () => {
  expect(rateSourceText('2026-12-24')).toBe('Frankfurter, 24.12.2026 kuru');
  expect(rateSourceText('2026-12-24', '2026-12-23', '2026-12-24')).toBe(
    'Frankfurter, 23.12.2026 ve 24.12.2026 kuru'
  );
  expect(formatCurrencyAmount(10_050, 'USD')).toBe('100,50 USD');
});
