import { readStatementText } from './read-statement';

const TODAY = '2026-12-26';
const read = (text: string) => readStatementText(text, TODAY);
const short = (text: string) =>
  read(text).lines.map(({ kind, amountKurus, date, title, category }) => [kind, amountKurus, date, title, category]);

const CARD = `
ÖRNEK BANK KREDİ KARTI HESAP ÖZETİ
Kart numarası: 5400 12** **** 3456
Hesap kesim tarihi: 20.12.2026   Son ödeme tarihi: 30.12.2026
Önceki dönem borcu   3.000,00 TL
İşlem tarihi   Açıklama   Tutar (TL)
22.11.2026   MIGROS TICARET A.S. ISTANBUL TR   345,60
25.11.2026   ÖDEMENİZ İÇİN TEŞEKKÜR EDERİZ   3.000,00-
28.11.2026   TRENDYOL 2/6 TAKSIT   1.200,00
03.12.2026   SHELL PETROL 4412   1.500,00
05.12.2026   HEPSIBURADA IADE   250,00-
08.12.2026   KUZEY MOBILYA AS   2.000,00
10.12.2026   NAKIT AVANS ATM   500,00
15.12.2026   NETFLIX.COM 7,99 USD   349,99
Asgari ödeme tutarı   1.129,12 TL
Dönem borcu   5.645,59 TL
`;

test('kart ekstresi: harcama, taksit, iade, borç ödemesi ve nakit çekme ayrılır', () => {
  expect(short(CARD)).toEqual([
    ['expense', 34560, '2026-11-22', 'Migros', 'market'],
    ['card-payment', 300000, '2026-11-25', 'Kart borcu ödemesi', 'other'],
    ['expense', 120000, '2026-11-28', 'Trendyol', 'clothing'],
    ['expense', 150000, '2026-12-03', 'Shell', 'fuel'],
    ['refund', 25000, '2026-12-05', 'Hepsiburada', 'clothing'],
    ['expense', 200000, '2026-12-08', 'Kuzey Mobilya', 'housing'],
    ['cash', 50000, '2026-12-10', 'Nakit çekme', 'other'],
    ['expense', 34999, '2026-12-15', 'Netflix', 'entertainment'],
  ]);
  const reading = read(CARD);
  expect(reading.lines[2].installment).toEqual({ number: 2, count: 6 });
  expect(reading).toMatchObject({ card: true, checked: true, incomplete: false, previousDebtKurus: 300000 });
});

test('satır eksikse toplam tutmaz ve söylenir', () => {
  expect(read(CARD.replace(/^03\.12.*$/m, ''))).toMatchObject({ checked: true, incomplete: true });
  expect(read(CARD.replace(/^Dönem borcu.*$/m, ''))).toMatchObject({ checked: false, incomplete: false });
});

test('taksit, alışveriş gününe değil düştüğü döneme yazılır', () => {
  const text = CARD.replace('28.11.2026   TRENDYOL 2/6', '05.08.2026   TRENDYOL 5/6');
  expect(read(text).lines[2]).toMatchObject({ date: '2026-12-05', installment: { number: 5, count: 6 } });
});

test('taksit satırında alışverişin tamamı da yazıyorsa taksit tutarı alınır', () => {
  const [line] = read(`Kredi kartı hesap özeti\n05.12.2026   TEKNOSA 6.000,00 TL 1/6 taksit   1.000,00`).lines;
  expect(line).toMatchObject({ amountKurus: 100000, installment: { number: 1, count: 6 } });
});

test('puan sütunu tutar sanılmaz', () => {
  const text = `Kredi kartı ekstresi
05.12.2026   MIGROS   100,00   1,00
06.12.2026   OPET   200,00   2,00
Dönem borcu   300,00`;
  expect(read(text)).toMatchObject({ incomplete: false, lines: [{ amountKurus: 10000 }, { amountKurus: 20000 }] });
});

const ACCOUNT = `
Vadesiz TL Hesap Hareketleri
IBAN: TR12 0006 2000 0000 1234 5678 90
Tarih   Açıklama   Tutar   Bakiye
01.12.2026 09:12   MAAŞ ÖDEMESİ ABC LTD   45.000,00   46.200,00
02.12.2026   KİRA EFT AHMET YILMAZ   15.000,00   31.200,00
03.12.2026   ATM PARA ÇEKME   1.000,00   30.200,00
04.12.2026   KREDİ KARTI BORÇ ÖDEME   3.000,00   27.200,00
05.12.2026   IGDAS FATURA   850,50   26.349,50
`;

test('hesap hareketlerinde yön bakiyenin değişiminden bulunur', () => {
  expect(short(ACCOUNT).map(([kind, amount]) => [kind, amount])).toEqual([
    ['income', 4500000],
    ['expense', 1500000],
    ['cash', 100000],
    ['card-payment', 300000],
    ['expense', 85050],
  ]);
  expect(read(ACCOUNT)).toMatchObject({ card: false, checked: true, incomplete: false });
  // Kişiye gönderilen para harcama olmayabilir.
  expect(read(ACCOUNT).lines[1].doubts).toContain('kind');
});

test('bakiye zincirindeki boşluk eksik satırı gösterir', () => {
  expect(read(ACCOUNT.replace(/^03\.12.*$/m, '')).incomplete).toBe(true);
});

test('en yeni günü üstte olan döküm de okunur', () => {
  const lines = ACCOUNT.trim().split('\n');
  const reversed = [...lines.slice(0, 3), ...lines.slice(3).reverse()].join('\n');
  expect(short(reversed).map(([kind]) => kind)).toEqual(['expense', 'card-payment', 'cash', 'expense', 'income']);
});

test('noktalı virgüllü CSV: borç ve alacak sütunları', () => {
  const csv = `Tarih;Açıklama;Borç;Alacak;Bakiye
01/12/2026;"MAAŞ; ARALIK";;45000,00;46200,00
02/12/2026;"BIM A.S. 1234";250,75;;45949,25`;
  expect(short(csv)).toEqual([
    ['income', 4500000, '2026-12-01', 'Maaş Aralık', 'other'],
    ['expense', 25075, '2026-12-02', 'BİM', 'market'],
  ]);
});

test('virgüllü CSV ve İngilizce tutar', () => {
  const csv = `Tarih,Açıklama,Tutar\n2026-12-01,A101,"-1,250.50"\n2026-12-02,MAAŞ,"20,000.00"`;
  expect(short(csv).map((item) => item.slice(0, 3))).toEqual([
    ['expense', 125050, '2026-12-01'],
    ['income', 2000000, '2026-12-02'],
  ]);
});

test('yılı yazılmamış günler kesim tarihinden bulunur', () => {
  const text = `Kredi kartı ekstresi\nHesap kesim tarihi 05.01.2026\n28/12 MIGROS 100,00\n03/01 OPET 200,00`;
  expect(read(text).lines.map(({ date }) => date)).toEqual(['2025-12-28', '2026-01-03']);
  expect(read('Kredi kartı ekstresi\n03 Aralık 2026 Migros 100,00').lines[0].date).toBe('2026-12-03');
});

test('uzun açıklama alt satıra taşınca tutar bulunur', () => {
  const text = `Kredi kartı ekstresi\n05.12.2026   ÇOK UZUN BİR İŞYERİ ADI\nDEVAMI BURADA   120,00\nToplam harcama 120,00`;
  expect(read(text)).toMatchObject({ incomplete: false, lines: [{ amountKurus: 12000 }] });
});

test('kart numarası, IBAN ve kimlik numarası hiçbir ada geçmez', () => {
  const text = `Hesap hareketleri
05.12.2026   HAVALE TR120006200000001234567890 AYSE   -100,00
06.12.2026   5400123412341234 NOLU KART MARKET   -50,00
07.12.2026   TCKN 12345678901 ODEME   -20,00`;
  const titles = read(text).lines.map(({ title }) => title).join(' ');
  expect(titles).not.toMatch(/\d{4}/);
  expect(read(text).lines.map(({ amountKurus }) => amountKurus)).toEqual([10000, 5000, 2000]);
});

test('ekstre olmayan yazıdan kayıt çıkmaz', () => {
  expect(read('Merhaba, yarın görüşelim mi?').lines).toEqual([]);
  expect(read('').lines).toEqual([]);
  expect(read('12.12.2026 toplantı saat 14.30').lines).toEqual([]);
});
