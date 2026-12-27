import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { pdfLines } from './pdf-text';
import { readStatementFile } from './read-file';

/** Tarayıcıda hazırlanmış gerçek bir PDF. İçindeki banka, kart ve harcamalar uydurmadır. */
const file = new Uint8Array(readFileSync(join(__dirname, 'ornek-ekstre.pdf')));

test('gerçek PDF satırları göründüğü gibi okunur', () => {
  const lines = pdfLines(file);
  expect(lines).toContain('Kredi Kartı Hesap Özeti');
  expect(lines.find((line) => line.startsWith('09.12.2026'))).toMatch(/ŞİFA ECZANESİ KADIKÖY {3}312,75/);
});

test('gerçek PDF ekstresinden kayıtlar çıkar ve toplam tutar', () => {
  const result = readStatementFile(file, '2026-12-26');
  if (!result.ok) throw new Error(result.error);
  const { reading } = result;
  expect(reading).toMatchObject({ card: true, checked: true, incomplete: false, previousDebtKurus: 425000 });
  expect(reading.lines.map(({ kind, amountKurus, title, category }) => [kind, amountKurus, title, category])).toEqual([
    ['card-payment', 425000, 'Kart borcu ödemesi', 'other'],
    ['expense', 84550, 'Migros', 'market'],
    ['expense', 150000, 'Shell', 'fuel'],
    ['expense', 64000, 'Trendyol', 'clothing'],
    ['expense', 31275, 'Şifa Eczanesi Kadıköy', 'health'],
    ['expense', 18500, 'Starbucks', 'restaurant'],
    ['refund', 25000, 'Hepsiburada', 'clothing'],
    ['expense', 34999, 'Netflix', 'entertainment'],
    ['expense', 12000, 'İSPARK', 'tolls'],
    ['expense', 135000, 'Opet', 'fuel'],
    ['expense', 43000, 'Kirmizi Balon Oyuncak', 'child'],
    ['expense', 27500, 'Zümrüt Dan', 'other'],
  ]);
  expect(reading.lines.at(-1)?.doubts).toEqual(['category']);
});
