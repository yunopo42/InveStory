import type { Investment, MarketPrices } from '@/shared/types';

import { initialValues, readForm, type FormValues } from './form-values';

const TODAY = '2026-12-25';
const NO_PRICES: MarketPrices = { rates: {}, gold: null };
const PRICES: MarketPrices = {
  rates: { USD: { tryPerUnit: 51.604, date: '2026-12-24', fetchedOn: TODAY } },
  gold: {
    tryPerGram: 6034.43,
    pricedAt: '2026-12-25 23:22',
    fetchedAt: '2026-12-25T20:23:00.000Z',
  },
};

const valid: FormValues = {
  name: ' Çeyrek altın ',
  kind: 'gold',
  goldType: 'other',
  goldGrams: '',
  currency: 'USD',
  currencyAmount: '',
  cost: '12.000',
  currentValue: '13.500,50',
  accountId: '',
  purchasedAt: '15.06.2026',
};

test('geçerli formu kuruş ve takvim günü olarak okur', () => {
  expect(readForm(valid, TODAY, PRICES)).toEqual({
    ok: true,
    investment: {
      name: 'Çeyrek altın',
      kind: 'gold',
      costKurus: 1_200_000,
      currentValueKurus: 1_350_050,
      purchasedAt: '2026-06-15',
    },
  });
});

test('boş formda doldurulmayan her alan için hata verir', () => {
  const result = readForm(initialValues(null, TODAY), TODAY, NO_PRICES);

  expect(result).toEqual({
    ok: false,
    errors: {
      name: expect.any(String),
      goldGrams: expect.any(String),
      cost: expect.any(String),
      currentValue: expect.any(String),
    },
  });
});

test.each<[string, Partial<FormValues>, keyof FormValues]>([
  ['yalnızca boşluktan oluşan ad', { name: '   ' }, 'name'],
  ['sıfır ödenen tutar', { cost: '0' }, 'cost'],
  ['yazıyla girilmiş tutar', { currentValue: 'bin' }, 'currentValue'],
  ['takvimde olmayan gün', { purchasedAt: '31.02.2026' }, 'purchasedAt'],
  ['gelecek tarih', { purchasedAt: '26.12.2026' }, 'purchasedAt'],
])('%s kabul edilmez', (_, change, field) => {
  const result = readForm({ ...valid, ...change }, TODAY, NO_PRICES);

  expect(result).toEqual({ ok: false, errors: { [field]: expect.any(String) } });
});

test('bugün alınan ve değeri sıfıra inen yatırım kabul edilir', () => {
  const result = readForm({ ...valid, currentValue: '0', purchasedAt: '25.12.2026' }, TODAY, NO_PRICES);

  expect(result.ok).toBe(true);
});

describe('döviz', () => {
  const dollars: FormValues = {
    ...valid,
    name: 'Dolar',
    kind: 'currency',
    currencyAmount: '100',
    cost: '4.000',
    currentValue: '',
  };
  const saved = {
    name: 'Dolar',
    kind: 'currency',
    costKurus: 400_000,
    currentValueKurus: 516_040,
    currency: 'USD',
    currencyAmountCents: 10_000,
    purchasedAt: '2026-06-15',
  };

  test('kur varsa bugünkü değer sorulmadan hesaplanır', () => {
    expect(readForm(dollars, TODAY, PRICES)).toEqual({ ok: true, investment: saved });
  });

  test('kur varken elle yazılmış eski değer kullanılmaz', () => {
    const result = readForm({ ...dollars, currentValue: '1' }, TODAY, PRICES);

    expect(result).toEqual({ ok: true, investment: saved });
  });

  test('kur yoksa bugünkü değeri kullanıcı girer', () => {
    expect(readForm(dollars, TODAY, NO_PRICES)).toEqual({
      ok: false,
      errors: { currentValue: expect.any(String) },
    });
    expect(readForm({ ...dollars, currentValue: '5.000' }, TODAY, NO_PRICES)).toEqual({
      ok: true,
      investment: { ...saved, currentValueKurus: 500_000 },
    });
  });

  test.each(['', '0', 'yüz', '1.000.000.000'])('"%s" miktarı kabul edilmez', (currencyAmount) => {
    expect(readForm({ ...dollars, currencyAmount }, TODAY, PRICES)).toEqual({
      ok: false,
      errors: { currencyAmount: expect.any(String) },
    });
  });

  test('kuru çekilmeyen para biriminde değer elle girilir, miktar sorulmaz', () => {
    const { currency, currencyAmountCents, ...rest } = saved;
    const result = readForm(
      { ...dollars, currency: '', currencyAmount: '', currentValue: '5.000' },
      TODAY,
      PRICES
    );

    expect(result).toEqual({ ok: true, investment: { ...rest, currentValueKurus: 500_000 } });
  });

  test('tür değişince döviz alanları kayda girmez', () => {
    const result = readForm({ ...dollars, kind: 'fund', currentValue: '5.000' }, TODAY, PRICES);

    expect(result.ok && Object.keys(result.investment)).not.toContain('currency');
    expect(result.ok && Object.keys(result.investment)).not.toContain('currencyAmountCents');
  });

  test('miktarlı kayıt forma açılıp değiştirilmeden kaydedilince aynı kalır', () => {
    const investment = { id: 'inv-2', ...saved, currencyAmountCents: 10_050 } as Investment;
    const { id, currentValueKurus, ...rest } = investment;

    expect(readForm(initialValues(investment, TODAY), TODAY, NO_PRICES)).toEqual({
      ok: true,
      investment: { ...rest, currentValueKurus },
    });
  });
});

describe('gram altın', () => {
  const grams: FormValues = {
    ...valid,
    name: 'Gram altın',
    goldType: 'gram',
    goldGrams: '2',
    cost: '10.000',
    currentValue: '',
  };
  const saved = {
    name: 'Gram altın',
    kind: 'gold',
    costKurus: 1_000_000,
    currentValueKurus: 1_206_886,
    goldCentigrams: 200,
    purchasedAt: '2026-06-15',
  };

  test('yeni altın gramla sorulur, 2 yazınca 2 TL değil 2 gram sayılır', () => {
    expect(initialValues(null, TODAY)).toMatchObject({ kind: 'gold', goldType: 'gram' });
    expect(readForm(grams, TODAY, PRICES)).toEqual({ ok: true, investment: saved });
  });

  test.each([
    ['2,5', 250, 1_508_608],
    ['2.5', 250, 1_508_608],
    ['0,25', 25, 150_861],
  ])('"%s" gram okunur', (goldGrams, goldCentigrams, currentValueKurus) => {
    expect(readForm({ ...grams, goldGrams }, TODAY, PRICES)).toEqual({
      ok: true,
      investment: { ...saved, goldCentigrams, currentValueKurus },
    });
  });

  test.each(['', '0', '0,00', '-2', 'iki', '2 gr', '0,125'])(
    '"%s" gram kabul edilmez',
    (goldGrams) => {
      expect(readForm({ ...grams, goldGrams }, TODAY, PRICES)).toEqual({
        ok: false,
        errors: { goldGrams: expect.any(String) },
      });
    }
  );

  test('fiyat yoksa bugünkü değeri kullanıcı girer', () => {
    expect(readForm(grams, TODAY, NO_PRICES)).toEqual({
      ok: false,
      errors: { currentValue: expect.any(String) },
    });
    expect(readForm({ ...grams, currentValue: '11.000' }, TODAY, NO_PRICES)).toEqual({
      ok: true,
      investment: { ...saved, currentValueKurus: 1_100_000 },
    });
  });

  test('döviz kuru yokken altın hesaplanır', () => {
    expect(readForm(grams, TODAY, { ...PRICES, rates: {} })).toEqual({ ok: true, investment: saved });
  });

  test('diğer altında gram sorulmaz ve kayda girmez', () => {
    const { goldCentigrams, ...rest } = saved;
    const result = readForm(
      { ...grams, goldType: 'other', currentValue: '9.845' },
      TODAY,
      PRICES
    );

    expect(result).toEqual({ ok: true, investment: { ...rest, currentValueKurus: 984_500 } });
  });

  test('tür değişince önceki türün miktarı yeni kayda taşınmaz', () => {
    const both = { ...grams, currency: 'USD' as const, currencyAmount: '100', currentValue: '1' };
    const fieldsOf = (values: FormValues) => {
      const result = readForm(values, TODAY, PRICES);
      if (!result.ok) return null;
      const { goldCentigrams, currency, currencyAmountCents } = result.investment;
      return { goldCentigrams, currency, currencyAmountCents };
    };

    expect(fieldsOf(both)).toEqual({ goldCentigrams: 200 });
    expect(fieldsOf({ ...both, kind: 'currency' })).toEqual({
      currency: 'USD',
      currencyAmountCents: 10_000,
    });
    expect(fieldsOf({ ...both, kind: 'stock' })).toEqual({});
  });

  test('gramlı kayıt forma açılıp değiştirilmeden kaydedilince aynı kalır', () => {
    const investment = { id: 'inv-3', ...saved, goldCentigrams: 250 } as Investment;
    const { id, ...rest } = investment;

    expect(readForm(initialValues(investment, TODAY), TODAY, NO_PRICES)).toEqual({
      ok: true,
      investment: rest,
    });
  });

  test('gramı yazılmamış eski kayıt diğer altın olarak, aynı değerle açılır', () => {
    const { goldCentigrams, ...old } = { ...saved, currentValueKurus: 200 };
    const values = initialValues({ id: 'inv-4', ...old } as Investment, TODAY);

    expect(values).toMatchObject({ goldType: 'other', goldGrams: '', currentValue: '2' });
    expect(readForm(values, TODAY, PRICES)).toEqual({ ok: true, investment: old });
  });
});

test('kayıtlı yatırım forma açılıp değiştirilmeden kaydedilince aynı kalır', () => {
  const investment: Investment = {
    id: 'inv-1',
    name: 'Dolar',
    kind: 'currency',
    costKurus: 84_505,
    currentValueKurus: 90_000,
    accountId: 'acc-bank',
    purchasedAt: '2026-09-01',
  };
  const { id, ...rest } = investment;

  // Para birimi yazılmamış eski kayıt, kur olsa da elle girilen değerini korur.
  expect(readForm(initialValues(investment, TODAY), TODAY, PRICES)).toEqual({
    ok: true,
    investment: rest,
  });
});
