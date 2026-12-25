import AsyncStorage from '@react-native-async-storage/async-storage';

import { storage } from '@/shared/storage';
import type { ExchangeRates } from '@/shared/types';

import { readRate, readSavedRates, refreshRates } from './exchange-rates';
import type { Request } from './request-json';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const TODAY = '2026-12-25';
const TRY_PER_UNIT: Record<string, number> = { USD: 51.604, EUR: 55.1905, GBP: 65.924 };

const answerFor = (base: string, tryPerUnit: unknown = TRY_PER_UNIT[base]) => ({
  amount: 1,
  base,
  date: '2026-12-24',
  rates: { TRY: tryPerUnit },
});
const baseOf = (url: string) => new URL(url).searchParams.get('base') as string;

const online = () =>
  jest.fn<ReturnType<Request>, Parameters<Request>>(async (url) => ({
    ok: true,
    json: async () => answerFor(baseOf(url)),
  }));
const offline = () =>
  jest.fn<ReturnType<Request>, Parameters<Request>>(async () => {
    throw new TypeError('Failed to fetch');
  });

const rate = (tryPerUnit: number, fetchedOn = TODAY) => ({ tryPerUnit, date: '2026-12-24', fetchedOn });
const freshRates: ExchangeRates = { USD: rate(51.604), EUR: rate(55.1905), GBP: rate(65.924) };

beforeEach(() => AsyncStorage.clear());

describe('gelen cevabı denetleme', () => {
  test('beklenen cevabı okur', () => {
    expect(readRate(answerFor('USD'), 'USD')).toEqual({ tryPerUnit: 51.604, date: '2026-12-24' });
  });

  test.each<[string, unknown]>([
    ['boş cevap', null],
    ['metin', 'hata'],
    ['kursuz cevap', { amount: 1, base: 'USD', date: '2026-12-24' }],
    ['TL kuru olmayan cevap', { ...answerFor('USD'), rates: { EUR: 0.9 } }],
    ['sıfır kur', answerFor('USD', 0)],
    ['eksi kur', answerFor('USD', -51.6)],
    ['metin kur', answerFor('USD', '51.604')],
    ['sonsuz kur', answerFor('USD', Infinity)],
    ['sayı olmayan kur', answerFor('USD', NaN)],
    ['başka para birimi', answerFor('EUR')],
    ['başka miktarın kuru', { ...answerFor('USD'), amount: 100 }],
    ['olmayan gün', { ...answerFor('USD'), date: '2026-02-31' }],
  ])('%s kullanılmaz', (_, answer) => {
    expect(readRate(answer, 'USD')).toBeNull();
  });
});

describe('kuru yenileme', () => {
  test('kurları çeker, tarihiyle saklar ve aynı gün yeniden istemez', async () => {
    const request = online();

    const rates = await refreshRates({}, TODAY, request);
    expect(rates).toEqual(freshRates);
    expect(await readSavedRates()).toEqual(freshRates);
    expect(request).toHaveBeenCalledTimes(3);

    await refreshRates(await readSavedRates(), TODAY, request);
    expect(request).toHaveBeenCalledTimes(3);

    await refreshRates(await readSavedRates(), '2026-12-26', request);
    expect(request).toHaveBeenCalledTimes(6);
  });

  test('internet yoksa son saklanan kur kalır, sonra yeniden denenir', async () => {
    const yesterday: ExchangeRates = { USD: rate(50, '2026-12-24') };
    await storage.exchangeRates.set(yesterday);

    expect(await refreshRates(yesterday, TODAY, offline())).toEqual(yesterday);
    expect(await readSavedRates()).toEqual(yesterday);
    expect(await refreshRates(yesterday, TODAY, online())).toEqual(freshRates);
  });

  test('internet de saklanan kur da yoksa kur uydurulmaz', async () => {
    expect(await refreshRates(await readSavedRates(), TODAY, offline())).toEqual({});
    expect(await storage.exchangeRates.get()).toBeNull();
  });

  test('bozuk gelen kur saklananı ezmez, sağlam gelen kullanılır', async () => {
    const saved: ExchangeRates = { USD: rate(50, '2026-12-24') };
    const request: Request = async (url) => {
      const base = baseOf(url);
      if (base === 'GBP') return { ok: false, json: async () => answerFor(base) };
      return { ok: true, json: async () => answerFor(base, base === 'USD' ? 0 : undefined) };
    };

    expect(await refreshRates(saved, TODAY, request)).toEqual({
      USD: saved.USD,
      EUR: freshRates.EUR,
    });
  });

  test('JSON olmayan cevap hata vermez', async () => {
    const request: Request = async () => ({
      ok: true,
      json: async () => JSON.parse('<html>'),
    });

    expect(await refreshRates({}, TODAY, request)).toEqual({});
  });

  test('cevap vermeyen kaynak 10 saniye sonra bırakılır', async () => {
    jest.useFakeTimers();
    try {
      const request: Request = (_, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        });
      const result = refreshRates({}, TODAY, request);
      jest.advanceTimersByTime(10_000);

      expect(await result).toEqual({});
    } finally {
      jest.useRealTimers();
    }
  });

  test('saklanan kur okunamıyorsa kur yokmuş gibi davranır', async () => {
    await AsyncStorage.setItem('investory:exchangeRates', '{bozuk');

    expect(await readSavedRates()).toEqual({});
  });
});
