import type { Investment } from '@/shared/types';

import { initialValues, readForm, type FormValues } from './form-values';

const TODAY = '2026-12-25';

const valid: FormValues = {
  name: ' Gram altın ',
  kind: 'gold',
  cost: '12.000',
  currentValue: '13.500,50',
  accountId: '',
  purchasedAt: '15.06.2026',
};

test('geçerli formu kuruş ve takvim günü olarak okur', () => {
  expect(readForm(valid, TODAY)).toEqual({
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
  const result = readForm(initialValues(null, TODAY), TODAY);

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
  const result = readForm({ ...valid, ...change }, TODAY);

  expect(result).toEqual({ ok: false, errors: { [field]: expect.any(String) } });
});

test('bugün alınan ve değeri sıfıra inen yatırım kabul edilir', () => {
  const result = readForm({ ...valid, currentValue: '0', purchasedAt: '25.12.2026' }, TODAY);

  expect(result.ok).toBe(true);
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

  expect(readForm(initialValues(investment, TODAY), TODAY)).toEqual({ ok: true, investment: rest });
});
