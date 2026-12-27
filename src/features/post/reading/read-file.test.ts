import { strToU8, zipSync, zlibSync } from 'fflate';

import { decodeText, readStatementFile } from './read-file';
import { readMailText } from './read-mail';
import { contentId, htmlToText, mask } from './text';

const TODAY = '2026-12-26';
const amounts = (bytes: Uint8Array) => {
  const result = readStatementFile(bytes, TODAY);
  return result.ok ? result.reading.lines.map(({ kind, amountKurus, title }) => [kind, amountKurus, title]) : result.error;
};
const latin = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

/** Küçük ama gerçek bir PDF: sıkıştırılmış sayfa ve Türkçe harfleri adıyla veren yazı tipi. */
function pdf(content: string, extra = ''): Uint8Array {
  const stream = Array.from(zlibSync(latin(content)), (byte) => String.fromCharCode(byte)).join('');
  return latin(`%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F1 4 0 R >> >> >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /Contents 5 0 R >> endobj
4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /FirstChar 32 /Widths [${'500 '.repeat(96)}]
  /Encoding << /Differences [128 /Idotaccent /Scedilla /dotlessi] >> >> endobj
5 0 obj << /Length ${stream.length} /Filter /FlateDecode >> stream
${stream}
endstream endobj
trailer << /Root 1 0 R ${extra} >>
startxref
0
%%EOF`);
}
const row = (y: number, ...cells: [number, string][]) =>
  cells.map(([x, text]) => `BT /F1 10 Tf 1 0 0 1 ${x} ${y} Tm (${text}) Tj ET`).join('\n');
const page = [
  row(700, [40, 'KREDI KARTI HESAP OZETI']),
  row(680, [40, '05.12.2026'], [120, 'B\\200M A.\\201. 1234'], [400, '250,50']),
  row(660, [40, '06.12.2026'], [120, 'OPET PETROL'], [400, '1.200,00']),
  row(640, [40, 'Toplam harcama'], [400, '1.450,50']),
].join('\n');

test('PDF: aynı yükseklikteki parçalar satır olur, Türkçe harfler okunur', () => {
  expect(amounts(pdf(page))).toEqual([
    ['expense', 25050, 'BİM'],
    ['expense', 120000, 'Opet'],
  ]);
});

test('parolalı PDF açılmaz ve nedeni söylenir', () => {
  expect(amounts(pdf(page, '/Encrypt 9 0 R'))).toMatch(/parolalı/);
});

test('yazısı olmayan ve bozuk dosyada anlaşılır açıklama çıkar', () => {
  expect(amounts(pdf(''))).toMatch(/fotoğraf/);
  expect(amounts(latin('%PDF-1.4 bozuk'))).toMatch(/fotoğraf|açamadım/);
  expect(amounts(Uint8Array.from([0xff, 0xd8, 0xff]))).toMatch(/Fotoğraftan/);
  expect(amounts(new Uint8Array())).toMatch(/boş/);
  expect(amounts(latin('selam'))).toMatch(/bulamadım/);
});

test('Excel: başlıklı tablo, sayı olarak yazılmış tarih ve tutar', () => {
  const sheet = `<worksheet><sheetData>
    <row r="1"><c r="A1" t="inlineStr"><is><t>Hesap hareketleri</t></is></c></row>
    <row r="3"><c r="A3" t="s"><v>0</v></c><c r="B3" t="s"><v>1</v></c><c r="D3" t="s"><v>2</v></c></row>
    <row r="4"><c r="A4" s="2"><v>46359</v></c><c r="B4" t="s"><v>3</v></c><c r="D4"><v>-345.6</v></c></row>
    <row r="5"><c r="A5" s="2"><v>46360</v></c><c r="B5" t="s"><v>4</v></c><c r="D5"><v>20000</v></c></row>
  </sheetData></worksheet>`;
  const strings = ['Tarih', 'Açıklama', 'Tutar', 'MIGROS &amp; CO', 'MAAŞ'];
  const file = zipSync({
    'xl/worksheets/sheet1.xml': strToU8(sheet),
    'xl/sharedStrings.xml': strToU8(`<sst>${strings.map((item) => `<si><t>${item}</t></si>`).join('')}</sst>`),
  });
  const result = readStatementFile(file, TODAY);
  expect(result.ok && result.reading.lines).toMatchObject([
    { kind: 'expense', amountKurus: 34560, date: '2026-12-03', title: 'Migros' },
    { kind: 'income', amountKurus: 2000000, date: '2026-12-04' },
  ]);
});

test('HTML olup .xls diye verilen döküm okunur', () => {
  const html = `<html><table><tr><th>Tarih</th><th>Açıklama</th><th>Tutar</th></tr>
    <tr><td>03.12.2026</td><td>A101&nbsp;MARKET</td><td>-90,00 TL</td></tr>
    <tr><td>04.12.2026</td><td>MAAŞ</td><td>30.000,00 TL</td></tr></table></html>`;
  expect(amounts(new Uint8Array(Buffer.from(html, 'utf8')))).toEqual([
    ['expense', 9000, 'A101'],
    ['income', 3000000, 'Maaş'],
  ]);
});

test('Windows Türkçe tablosuyla yazılmış CSV', () => {
  expect(decodeText(Uint8Array.from([0xde, 0x4f, 0x4b, 0x20, 0xdd, 0xfd]))).toBe('ŞOK İı');
  expect(decodeText(new Uint8Array(Buffer.from('ŞOK İı 😀', 'utf8')))).toBe('ŞOK İı 😀');
});

test('aynı içerik aynı kimliği alır', () => {
  expect(contentId('st', 'a')).toBe(contentId('st', 'a'));
  expect(contentId('st', 'a')).not.toBe(contentId('st', 'b'));
});

test('HTML yazıya dönerken betik ve biçim kaybolur', () => {
  expect(htmlToText('<style>p{}</style><p>Merhaba&nbsp;d&uuml;nya</p><script>x()</script><p>&#350;ok</p>')).toBe(
    'Merhaba dünya\nŞok'
  );
});

test('kişisel numaralar gizlenir, tutar ve tarih kalır', () => {
  expect(mask('5400 1234 1234 1234 ile 1.250,00')).toBe('•••• ile 1.250,00');
  expect(mask('5400 12** **** 3456')).toBe('••••');
  expect(mask('03.12.2026 14:35 100,00')).toBe('03.12.2026 14:35 100,00');
});

describe('mail', () => {
  const mail = { from: '"Trendyol" <siparis@trendyol.com>', subject: '', date: '2026-12-10', text: '', html: '' };

  test('alışveriş özetinden tek kayıt çıkar', () => {
    const html = `<p>Siparişiniz alındı</p><table><tr><td>Ara toplam</td><td>900,00 TL</td></tr>
      <tr><td>Kargo</td><td>50,00 TL</td></tr><tr><td>Genel toplam</td><td>950,00 TL</td></tr></table>`;
    expect(readMailText({ ...mail, subject: 'Siparişin alındı', html }, TODAY).lines).toEqual([
      { kind: 'expense', amountKurus: 95000, date: '2026-12-10', title: 'Trendyol', category: 'clothing', doubts: [] },
    ]);
  });

  test('bankanın harcama bildirimi', () => {
    const text =
      'Sayın müşterimiz, 3456 ile biten kartınızla 09.12.2026 14:20 tarihinde STARBUCKS KADIKOY işyerinde 145,00 TL harcama yapılmıştır. Bilginize.';
    expect(readMailText({ ...mail, from: 'bilgi@ornekbank.com.tr', text }, TODAY).lines).toMatchObject([
      { kind: 'expense', amountKurus: 14500, date: '2026-12-09', title: 'Starbucks', category: 'restaurant' },
    ]);
  });

  test('reklam mailinden kayıt çıkmaz', () => {
    const text = 'Yılbaşı fırsatları! Kışlık montlar 1.299,90 TL yerine 899,90 TL. Hemen keşfet.';
    expect(readMailText({ ...mail, subject: 'Büyük indirim', text }, TODAY).lines).toEqual([]);
  });
});
