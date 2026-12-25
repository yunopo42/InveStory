import type { ExchangeRates, Investment } from '@/shared/types';

import { initialValues, readForm, type FormValues } from './form-values';

const TODAY = '2026-12-25';
const NO_RATES: ExchangeRates = {};
const RATES: ExchangeRates = {
  USD: { tryPerUnit: 51.604, date: '2026-12-24', fetchedOn: TODAY },
};

const valid: FormValues = {
  name: ' Gram altın ',
  kind: 'gold',
  currency: 'USD',
  currencyAmount: '',
  cost: '12.000',
  currentValue: '13.500,50',
  accountId: '',
  purchasedAt: '15.06.2026',
};

test('geçerli formu kuruş ve takvim günü olarak okur', () => {
  expect(readForm(valid, TODAY, RATES)).toEqual({
    ok: true,
    investment: {
      name: 'Gram altın',
      kind: 'gold',
      costKurus: 1_200_000,
      currentValueKurus: 1_350_050,
      purchasedAt: '2026-06-15',
    },
  });
});

test('boş formda doldurulmayan her alan için hata verir', () => {
  const result = readForm(initialValues(null, TODAY), TODAY, RATES);

  expect(result).toEqual({
    ok: false,
    errors: {
      name: expect.any(String),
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
  const result = readForm({ ...valid, ...change }, TODAY, NO_RATES);

  expect(result).toEqual({ ok: false, errors: { [field]: expect.any(String) } });
});

test('bugün alınan ve değeri sıfıra inen yatırım kabul edilir', () => {
  const result = readForm({ ...valid, currentValue: '0', purchasedAt: '25.12.2026' }, TODAY, NO_RATES);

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
    expect(readForm(dollars, TODAY, RATES)).toEqual({ ok: true, investment: saved });
  });

  test('kur varken elle yazılmış eski değer kullanılmaz', () => {
    const result = readForm({ ...dollars, currentValue: '1' }, TODAY, RATES);

    expect(result).toEqual({ ok: true, investment: saved });
  });

  test('kur yoksa bugünkü değeri kullanıcı girer', () => {
    expect(readForm(dollars, TODAY, NO_RATES)).toEqual({
      ok: false,
      errors: { currentValue: expect.any(String) },
    });
    expect(readForm({ ...dollars, currentValue: '5.000' }, TODAY, NO_RATES)).toEqual({
      ok: true,
      investment: { ...saved, currentValueKurus: 500_000 },
    });
  });

  test.each(['', '0', 'yüz', '1.000.000.000'])('"%s" miktarı kabul edilmez', (currencyAmount) => {
    expect(readForm({ ...dollars, currencyAmount }, TODAY, RATES)).toEqual({
      ok: false,
      errors: { currencyAmount: expect.any(String) },
    });
  });

  test('kuru çekilmeyen para biriminde değer elle girilir, miktar sorulmaz', () => {
    const { currency, currencyAmountCents, ...rest } = saved;
    const result = readForm(
      { ...dollars, currency: '', currencyAmount: '', currentValue: '5.000' },
      TODAY,
      RATES
    );

    expect(result).toEqual({ ok: true, investment: { ...rest, currentValueKurus: 500_000 } });
  });

  test('tür değişince döviz alanları kayda girmez', () => {
    const result = readForm({ ...dollars, kind: 'gold', currentValue: '5.000' }, TODAY, RATES);

    expect(result.ok && 'currency' in result.investment).toBe(false);
  });

  test('miktarlı kayıt forma açılıp değiştirilmeden kaydedilince aynı kalır', () => {
    const investment = { id: 'inv-2', ...saved, currencyAmountCents: 10_050 } as Investment;
    const { id, currentValueKurus, ...rest } = investment;

    expect(readForm(initialValues(investment, TODAY), TODAY, NO_RATES)).toEqual({
      ok: true,
      investment: { ...rest, currentValueKurus },
    });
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
  expect(readForm(initialValues(investment, TODAY), TODAY, RATES)).toEqual({
    ok: true,
    investment: rest,
  });
});
