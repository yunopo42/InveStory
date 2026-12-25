import type { Kurus } from '@/shared/types';

/** Bir trilyon TL'den küçük tutarlar kabul edilir; toplamlar güvenli tam sayı sınırında kalır. */
const MAX_LIRA_DIGITS = 12;

/** Kuruşu ekranda gösterilecek metne çevirir: 125050 → "1.250,50 TL", 1350000 → "13.500 TL". */
export function formatTl(amount: Kurus): string {
  const absolute = Math.abs(amount);
  const lira = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  const kurus = absolute % 100;
  const decimals = kurus === 0 ? '' : `,${String(kurus).padStart(2, '0')}`;
  return `${amount < 0 ? '-' : ''}${lira}${decimals} TL`;
}

/** Kuruşu forma yazılacak metne çevirir: 125050 → "1.250,50". */
export function toAmountInput(amount: Kurus): string {
  return formatTl(amount).replace(' TL', '');
}

/**
 * Kullanıcının yazdığı TL tutarını kuruşa çevirir, okunamazsa `null` döner.
 * Virgül her zaman kuruş ayırır. Nokta binlik ayırır ("1.250"); yalnızca ardından bir ya da
 * iki hane gelirse kuruş sayılır ("1250.50"), çünkü bazı telefon klavyelerinde virgül yoktur.
 */
export function parseTl(input: string): Kurus | null {
  const text = input.trim();
  const match =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(text) ?? /^(\d+)\.(\d{1,2})$/.exec(text);
  if (!match) return null;

  const lira = match[1].replaceAll('.', '').replace(/^0+(?=\d)/, '');
  if (lira.length > MAX_LIRA_DIGITS) return null;
  // Ondalık sayıyla çarpmak yuvarlama hatası yaratır, bu yüzden iki parça ayrı çevrilir.
  return Number(lira) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export type AmountResult = { kurus: Kurus; error?: undefined } | { kurus: null; error: string };

/** Formdaki tutarı okur; okunamazsa kullanıcıya gösterilecek hatayı verir. */
export function readAmount(input: string, { allowZero = false } = {}): AmountResult {
  const kurus = parseTl(input);
  if (kurus === null) return { kurus, error: 'Tutarı rakamla yaz, örneğin 1.250,50.' };
  if (kurus === 0 && !allowZero) return { kurus: null, error: 'Tutar sıfırdan büyük olmalı.' };
  return { kurus };
}
