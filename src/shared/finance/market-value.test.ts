import { calculateVillage, moneySummary } from '@/engine';
import { mockInvestments } from '@/shared/mock';
import type { Investment, MarketPrices } from '@/shared/types';

import {
  formatCurrencyAmount,
  formatGrams,
  goldSourceText,
  marketValue,
  rateSourceText,
  withMarketPrices,
} from './market-value';

const TODAY = '2026-12-25';
const rate = (tryPerUnit: number) => ({ tryPerUnit, date: '2026-12-24', fetchedOn: TODAY });
const goldAt = (tryPerGram: number) => ({
  tryPerGram,
  pricedAt: '2026-12-25 23:22',
  fetchedAt: '2026-12-25T20:23:00.000Z',
});
const PRICES: MarketPrices = {
  rates: { USD: rate(51.604), EUR: rate(55.1905), GBP: rate(65.924) },
  gold: goldAt(6034.43),
};
const NO_PRICES: MarketPrices = { rates: {}, gold: null };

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
const grams: Investment = {
  id: 'inv-gram',
  name: 'Gram altın',
  kind: 'gold',
  costKurus: 1_000_000,
  currentValueKurus: 1_100_000,
  goldCentigrams: 200,
  purchasedAt: '2026-09-01',
};

test.each([
  // Döviz
  [10_000, 51.604, 516_040],
  [1, 51.604, 52],
  [10_050, 55.1905, 554_665],
  // Gram altın: 2 gr, 2,5 gr ve 0,25 gr
  [200, 6034.43, 1_206_886],
  [250, 6034.43, 1_508_608],
  [25, 6034.43, 150_861],
  // Bilgisayar bu çarpımı 100,49999999999999 bulur; doğrusu 100,5 olduğu için yukarı yuvarlanır.
  [100, 1.005, 101],
])('%i yüzde bir birim × %d = %i kuruş', (hundredths, tryPerUnit, expected) => {
  expect(marketValue(hundredths, tryPerUnit)).toBe(expected);
});

test('fiyatı olan dövizin ve gram altının değeri fiyattan gelir', () => {
  expect(withMarketPrices([dollars, grams], PRICES)).toEqual([
    { ...dollars, currentValueKurus: 516_040 },
    { ...grams, currentValueKurus: 1_206_886 },
  ]);
});

test('fiyat yoksa kayıttaki değer kalır', () => {
  expect(withMarketPrices([dollars, grams], NO_PRICES)).toEqual([dollars, grams]);
  expect(withMarketPrices([dollars], { ...PRICES, rates: { EUR: rate(55.1905) } })).toEqual([
    dollars,
  ]);
});

test('altın fiyatı yokken döviz, kur yokken altın hesaplanmaya devam eder', () => {
  const values = (prices: MarketPrices) =>
    withMarketPrices([dollars, grams], prices).map((item) => item.currentValueKurus);

  expect(values({ ...PRICES, gold: null })).toEqual([516_040, grams.currentValueKurus]);
  expect(values({ ...PRICES, rates: {} })).toEqual([dollars.currentValueKurus, 1_206_886]);
});

test('miktarı olmayan eski döviz, eski altın ve diğer türler değişmez', () => {
  const { currency, currencyAmountCents, ...oldCurrency } = dollars;
  const { goldCentigrams, ...oldGold } = { ...grams, currentValueKurus: 200 };
  const investments = [oldCurrency, oldGold, ...mockInvestments];

  expect(withMarketPrices(investments, PRICES)).toEqual(investments);
});

test('fiyat değişince net varlık değişir, bina seviyesi değişmez', () => {
  const targets = [
    { id: 't', building: 'investment' as const, targetKurus: 3_000_000, fromKurus: 0, since: TODAY },
  ];
  const at = (tryPerUnit: number, tryPerGram: number) => {
    const records = {
      accounts: [],
      transactions: [],
      transfers: [],
      budgets: [],
      investments: withMarketPrices([dollars, grams, ...mockInvestments], {
        rates: { USD: rate(tryPerUnit) },
        gold: goldAt(tryPerGram),
      }),
      goals: [],
      contributions: [],
    };
    return {
      netWorth: moneySummary(records, '2026-12', 1).netWorthKurus,
      level: calculateVillage({ ...records, targets, startDay: 1, today: TODAY })
        .buildings.investment.level,
    };
  };

  expect(at(100, 6000).netWorth - at(10, 6000).netWorth).toBe(900_000);
  expect(at(100, 6000).netWorth - at(100, 1000).netWorth).toBe(1_000_000);
  expect(at(100, 6000).level).toBe(at(10, 1000).level);
  expect(at(100, 6000).level).toBeGreaterThan(1);
});

test('kaynağı, fiyatın zamanını ve miktarı yazar', () => {
  expect(rateSourceText('2026-12-24')).toBe('Frankfurter, 24.12.2026 kuru');
  expect(rateSourceText('2026-12-24', '2026-12-23', '2026-12-24')).toBe(
    'Frankfurter, 23.12.2026 ve 24.12.2026 kuru'
  );
  expect(goldSourceText(goldAt(6034.43))).toBe('Truncgil Finans, 25.12.2026 23:22 fiyatı');
  expect(formatCurrencyAmount(10_050, 'USD')).toBe('100,50 USD');
  expect(formatGrams(200)).toBe('2 gr');
  expect(formatGrams(25)).toBe('0,25 gr');
});
