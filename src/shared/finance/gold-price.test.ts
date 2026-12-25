import AsyncStorage from '@react-native-async-storage/async-storage';

import { storage } from '@/shared/storage';
import type { GoldPrice } from '@/shared/types';

import { refreshRates } from './exchange-rates';
import { readGoldPrice, readSavedGoldPrice, refreshGoldPrice } from './gold-price';
import type { Request } from './request-json';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const NOW = '2026-12-25T20:30:00.000Z';
const minutesLater = (minutes: number) =>
  new Date(Date.parse(NOW) + minutes * 60_000).toISOString();

const answer = {
  Update_Date: '2026-12-25 23:22:01',
  GRA: { Type: 'Gold', Name: 'GRAMALTIN', Buying: 6034.43, Selling: 6035.52, Change: 0 },
};
const withGram = (Buying: unknown) => ({ ...answer, GRA: { ...answer.GRA, Buying } });

const replying = (value: unknown) =>
  jest.fn<ReturnType<Request>, Parameters<Request>>(async () => ({
    ok: true,
    json: async () => value,
  }));
const offline = () =>
  jest.fn<ReturnType<Request>, Parameters<Request>>(async () => {
    throw new TypeError('Failed to fetch');
  });

const price: GoldPrice = { tryPerGram: 6034.43, pricedAt: '2026-12-25 23:22', fetchedAt: NOW };

beforeEach(() => AsyncStorage.clear());

describe('gelen cevabı denetleme', () => {
  test('alış fiyatını okur, saati cihazın saat dilimine göre kaydırmaz', () => {
    expect(readGoldPrice(answer)).toEqual({ tryPerGram: 6034.43, pricedAt: '2026-12-25 23:22' });
  });

  test.each<[string, unknown]>([
    ['boş cevap', null],
    ['metin', 'hata'],
    ['altını olmayan cevap', { Update_Date: answer.Update_Date }],
    ['alış fiyatı olmayan cevap', withGram(undefined)],
    ['sıfır fiyat', withGram(0)],
    ['eksi fiyat', withGram(-6034.43)],
    ['metin fiyat', withGram('6034.43')],
    ['sonsuz fiyat', withGram(Infinity)],
    ['sayı olmayan fiyat', withGram(NaN)],
    ['zamansız cevap', { GRA: answer.GRA }],
    ['olmayan gün', { ...answer, Update_Date: '2026-02-31 23:22:01' }],
    ['olmayan saat', { ...answer, Update_Date: '2026-12-25 24:10:00' }],
    ['başka biçimde tarih', { ...answer, Update_Date: '25.12.2026 23:22' }],
  ])('%s kullanılmaz', (_, value) => {
    expect(readGoldPrice(value)).toBeNull();
  });
});

describe('fiyatı yenileme', () => {
  test('fiyatı zamanıyla saklar ve bir saat dolmadan yeniden istemez', async () => {
    const request = replying(answer);

    expect(await refreshGoldPrice(null, NOW, request)).toEqual(price);
    expect(await readSavedGoldPrice()).toEqual(price);

    expect(await refreshGoldPrice(price, minutesLater(59), request)).toBe(price);
    expect(request).toHaveBeenCalledTimes(1);

    const later = await refreshGoldPrice(price, minutesLater(60), request);
    expect(later?.fetchedAt).toBe(minutesLater(60));
    expect(request).toHaveBeenCalledTimes(2);
  });

  test('önbellekteki eski cevabı almamak için her istekte adresi değiştirir', async () => {
    const request = replying(answer);
    await refreshGoldPrice(null, NOW, request);
    await refreshGoldPrice(null, minutesLater(60), request);

    const [first, second] = request.mock.calls;
    expect(first[0]).toMatch(/^https:\/\/finans\.truncgil\.com\/v4\/today\.json\?t=\d+$/);
    expect(first[0]).not.toBe(second[0]);
    expect(first[1].cache).toBe('no-store');
  });

  test('cihazın saati geri alınmışsa fiyat yine yenilenir', async () => {
    const request = replying(answer);
    await refreshGoldPrice(price, minutesLater(-10), request);

    expect(request).toHaveBeenCalledTimes(1);
  });

  test('internet yoksa ya da cevap bozuksa son sağlam fiyat kendi zamanıyla kalır', async () => {
    await storage.goldPrice.set(price);

    for (const request of [offline(), replying(withGram(0)), replying('<html>')]) {
      expect(await refreshGoldPrice(price, minutesLater(90), request)).toBe(price);
      expect(request).toHaveBeenCalledTimes(1);
    }
    expect(await readSavedGoldPrice()).toEqual(price);
  });

  test('yarım kalan cevap kullanılmaz, sonraki denemede fiyat alınır', async () => {
    const cut: Request = async () => ({
      ok: true,
      json: async () => JSON.parse(JSON.stringify(answer).slice(0, -20)),
    });

    expect(await refreshGoldPrice(null, NOW, cut)).toBeNull();
    expect(await refreshGoldPrice(null, minutesLater(1), replying(answer))).toEqual({
      ...price,
      fetchedAt: minutesLater(1),
    });
  });

  test('internet de saklanan fiyat da yoksa fiyat uydurulmaz', async () => {
    expect(await refreshGoldPrice(await readSavedGoldPrice(), NOW, offline())).toBeNull();
    expect(await storage.goldPrice.get()).toBeNull();
  });

  test('saklanan fiyat okunamıyorsa fiyat yokmuş gibi davranır', async () => {
    await AsyncStorage.setItem('investory:goldPrice', '{bozuk');

    expect(await readSavedGoldPrice()).toBeNull();
  });
});

test('bir kaynak çökünce öteki çalışmaya devam eder', async () => {
  const onlyAnswering =
    (host: string): Request =>
    async (url) => {
      const { hostname, searchParams } = new URL(url);
      if (hostname !== host) throw new TypeError('Failed to fetch');
      const base = searchParams.get('base');
      const rate = { amount: 1, base, date: '2026-12-24', rates: { TRY: 51.604 } };
      return { ok: true, json: async () => (base ? rate : answer) };
    };
  const load = (request: Request) =>
    Promise.all([
      refreshRates({}, '2026-12-25', request),
      refreshGoldPrice(null, NOW, request),
    ]);

  const [noRates, gold] = await load(onlyAnswering('finans.truncgil.com'));
  expect(noRates).toEqual({});
  expect(gold).toEqual(price);

  const [rates, noGold] = await load(onlyAnswering('api.frankfurter.dev'));
  expect(rates.USD?.tryPerUnit).toBe(51.604);
  expect(noGold).toBeNull();
});
