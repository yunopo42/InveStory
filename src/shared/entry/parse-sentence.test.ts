import type { IncomeSource, TransactionCategory } from '@/shared/types';

import { parseSentence } from './parse-sentence';

/** Cumartesi. */
const TODAY = '2026-12-26';
const read = (sentence: string) => parseSentence(sentence, TODAY);

test('planda yazan örnek cümle eksiksiz okunur', () => {
  expect(read('Dün markette 250 lira harcadım')).toEqual({
    type: 'expense',
    amountKurus: 25_000,
    category: 'market',
    incomeSource: 'other',
    date: '2026-12-25',
    doubts: {},
  });
});

test.each<[string, number]>([
  ['kahve 80 lira', 80],
  ['Taksiye 180 TL verdim', 180],
  ['250₺ market', 250],
  ['₺1.250,50 fatura', 1250.5],
  ['market 1.250,50 TL', 1250.5],
  ['market 1250.5 tl', 1250.5],
  ['250tl benzin', 250],
  ["250 TL'lik benzin aldım", 250],
  ["markette 250'ye aldım 250 lira", 250],
  ['markette 250 harcadım', 250],
  ['taksi 180', 180],
  ['250 market', 250],
  ['kira 12 bin lira', 12_000],
  ['kira 12,5 bin lira ödedim', 12_500],
  ['2 bin 500 lira kira', 2500],
  ['iki yüz elli lira market', 250],
  ['ikiyüzelli lira market', 250],
  ['BİN BEŞ YÜZ LİRA KİRA', 1500],
  ['bir buçuk milyon lira ev', 1_500_000],
  ['yüz lira simit', 100],
  ['marketten 12 lira 50 kuruş ekmek aldım', 12.5],
  ['bir kahve içtim 90 lira', 90],
  ['3 bilet aldım sinemaya 600 lira', 600],
  ['2 kilo elma 120 lira manav', 120],
  ['yemek yedi 200 lira', 200],
  ['%20 indirimle 400 lira ayakkabı', 400],
])('tutar: %s', (sentence, lira) => {
  const { amountKurus, doubts } = read(sentence);
  expect(amountKurus).toBe(Math.round(lira * 100));
  expect(doubts.amount).toBeUndefined();
});

test.each([
  'markete gittim',
  '10 yumurta aldım',
  'iki kahve içtim',
  '50 lira simit 100 lira çay',
  '500 lira yerine 300 lira verdim',
  'markette 10-15 lira harcadım',
  'market 1,250.50 TL',
  '20 dolar oyun aldım',
  '$20 oyun',
  'market 0 lira',
])('tutar tahmin edilmez: %s', (sentence) => {
  const { amountKurus, doubts } = read(sentence);
  expect(amountKurus).toBeNull();
  expect(doubts.amount).toBeTruthy();
});

test('birim fiyat olabilecek tutar işaretlenir', () => {
  expect(read('kilosu 40 liradan 2 kilo domates')).toMatchObject({
    amountKurus: 4000,
    doubts: { amount: expect.any(String) },
  });
});

test.each<[string, string]>([
  ['market 50 lira', '2026-12-26'],
  ['bugün market 50 lira', '2026-12-26'],
  ['bu sabah simit 15 lira', '2026-12-26'],
  ['dün akşam yemek 300 lira', '2026-12-25'],
  ['evvelsi gün taksi 200 lira', '2026-12-24'],
  ['3 gün önce taksi 200 lira', '2026-12-23'],
  ['iki hafta önce konser 900 lira', '2026-12-12'],
  ['cuma günü taksi 200 lira', '2026-12-25'],
  ['cumartesi taksi 200 lira', '2026-12-26'],
  ['geçen cumartesi taksi 200 lira', '2026-12-19'],
  ['pazartesi taksi 200 lira', '2026-12-21'],
  ['salı günü taksi 200 lira', '2026-12-22'],
  ['geçen pazar taksi 200 lira', '2026-12-20'],
  ['pazar günü taksi 200 lira', '2026-12-20'],
  ['pazardan 200 lira sebze', '2026-12-26'],
  ['15 aralıkta kira 9000 lira', '2026-12-15'],
  ['3 Kasım 2026 kira 9000 lira', '2026-11-03'],
  ['30 kasım kira 9000 lira', '2026-11-30'],
  ['15/12 kira 9000 lira', '2026-12-15'],
  ['15.12.2026 kira 9000 lira', '2026-12-15'],
  ["ayın 15'inde kira 9000 lira", '2026-12-15'],
  ["ayın 28'inde kira 9000 lira", '2026-11-28'],
])('gün: %s', (sentence, date) => {
  const draft = read(sentence);
  expect(draft.date).toBe(date);
  expect(draft.doubts.date).toBeUndefined();
  // Günün sayısı tutara karışmaz.
  expect(draft.doubts.amount).toBeUndefined();
});

test.each([
  'yarın kira 9000 lira',
  '30 aralık kira 9000 lira',
  '31 şubat kira 9000 lira',
  'geçen ay kira 9000 lira',
  '05.01.2027 kira 9000 lira',
])('belirsiz ya da ileri gün bugün yazılır ve işaretlenir: %s', (sentence) => {
  expect(read(sentence)).toMatchObject({ date: TODAY, doubts: { date: expect.any(String) } });
});

test('yılbaşından sonra aralık geçen yıldır', () => {
  expect(parseSentence('28 aralık market 90 lira', '2027-01-03').date).toBe('2026-12-28');
  expect(parseSentence("ayın 28'inde market 90 lira", '2027-01-03').date).toBe('2026-12-28');
});

test.each<[string, TransactionCategory]>([
  ["Migros'tan 300 lira", 'market'],
  ["BİM'de 120 lira", 'market'],
  ["A101'den 120 lira", 'market'],
  ["Şok'ta 95 lira", 'market'],
  ['pazardan sebze aldım 200 lira', 'market'],
  ['öğle yemeğine 220 lira', 'restaurant'],
  ['kahveye 95 lira', 'restaurant'],
  ['Elektrik faturasını ödedim 640 lira', 'housing'],
  ['kirayı yatırdım 12 bin lira', 'housing'],
  ['Otobüsle gittim 27 lira', 'transport'],
  ['arabaya mazot 1500 lira', 'fuel'],
  ['araba sigortası 9000 lira', 'insurance'],
  ['aracın muayenesi 1800 lira', 'repair'],
  ['otoparka 120 lira', 'tolls'],
  ['kreş ücreti 14 bin lira', 'school'],
  ['bebek bezi 600 lira', 'child'],
  ['anneme 1000 lira verdim', 'support'],
  ['doğum günü hediyesi 750 lira', 'gifts'],
  ['berbere 400 lira', 'other'],
  ['kitapçıdan kitap 180 lira', 'education'],
  ['Netflix 230 lira', 'entertainment'],
  ['maça gittik 400 lira', 'entertainment'],
  ['eczaneden ilaç 160 lira', 'health'],
  ['ayakkabı aldım 2000 lira', 'clothing'],
])('kategori: %s', (sentence, category) => {
  expect(read(sentence)).toMatchObject({ type: 'expense', category });
  expect(read(sentence).doubts.category).toBeUndefined();
});

test.each(['sokakta 50 lira harcadım', 'arkadaşıma 500 lira gönderdim', 'taksiyle markete gittim 150 lira'])(
  'belirsiz kategori işaretlenir: %s',
  (sentence) => {
    expect(read(sentence)).toMatchObject({ type: 'expense', doubts: { category: expect.any(String) } });
  }
);

test.each<[string, IncomeSource]>([
  ['Maaşım yattı 42 bin lira', 'salary'],
  ['burs geldi 3000 lira', 'scholarship'],
  ['kira geldi 9000 lira', 'rent'],
  ['temettü 850 lira', 'dividend'],
  ['freelance işten 5000 lira kazandım', 'freelance'],
])('gelir: %s', (sentence, incomeSource) => {
  expect(read(sentence)).toMatchObject({ type: 'income', incomeSource, doubts: {} });
});

test('gelir ile gider karışmaz', () => {
  expect(read('elektrik faturası geldi 450 lira')).toMatchObject({ type: 'expense', category: 'housing' });
  expect(read('maaşımdan 500 lira markete harcadım')).toMatchObject({ type: 'expense', category: 'market' });
  expect(read('kardeşime harçlık verdim 200 lira')).toMatchObject({ type: 'expense' });
  expect(read('telefonumu sattım 8000 lira')).toMatchObject({
    type: 'income',
    doubts: { incomeSource: expect.any(String) },
  });
  expect(read('annem 500 lira gönderdi')).toMatchObject({ type: 'income', doubts: { type: expect.any(String) } });
});

test('boş ve anlamsız metin hata vermez', () => {
  expect(read('')).toMatchObject({ amountKurus: null, date: TODAY, doubts: {} });
  expect(read('   ')).toMatchObject({ doubts: {} });
  expect(read('... 😀 !!')).toMatchObject({ amountKurus: null });
  expect(read('9'.repeat(60) + ' lira').amountKurus).toBeNull();
});
