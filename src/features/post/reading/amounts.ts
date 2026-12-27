import { parseTl } from '@/shared/format/money';
import type { Kurus } from '@/shared/types';

export interface Amount {
  kurus: Kurus;
  /** Yazıdaki işaret. Yoksa `null`; anlamı ekstrenin türüne göre değişir. */
  sign: '+' | '-' | null;
  /** Yanında "B" (borç) ya da "A" (alacak) yazıyorsa. */
  side: 'out' | 'in' | null;
  /** Yazıdaki yeri. */
  at: number;
}

const NUMBER = String.raw`\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2}`;
const PATTERN = new RegExp(
  String.raw`(?<![\d.,:/])([+\-−–]\s?)?((?:TL|TRY|₺)\s?)?([+\-−–])?(${NUMBER})(?![\d.,:/]*\d)(\s?(?:TL|TRY|₺))?(?:\s?([+\-−–])(?![\d\w]))?(\s?(?:TL|TRY|₺))?(?:\s?\(?([AB])\)?(?=\s|$))?(\s?(?:USD|EUR|GBP|CHF|\$|€|£))?`,
  'g'
);

/** "1.234,56" ve "1,234.56" yazımlarının ikisini de okur. */
export function parseAmount(text: string): Kurus | null {
  const english = /^\d{1,3}(?:,\d{3})+\.\d{2}$/.test(text);
  return parseTl(english ? text.replaceAll(',', '').replace('.', ',') : text);
}

const signOf = (text: string | undefined) => (text ? (text.trim() === '+' ? '+' : '-') : null);

/** Satırdaki kuruşlu TL tutarları, soldan sağa. Dövizle yazılan tutar alınmaz. */
export function findAmounts(text: string): Amount[] {
  return [...text.matchAll(PATTERN)].flatMap((match): Amount[] => {
    const [, before, , inner, digits, , after, , mark, foreign] = match;
    const kurus = parseAmount(digits);
    if (foreign || kurus === null) return [];
    return [
      {
        kurus,
        sign: signOf(before) ?? signOf(inner) ?? signOf(after),
        side: mark === 'B' ? 'out' : mark === 'A' ? 'in' : null,
        at: match.index,
      },
    ];
  });
}

/** Tablo hücresindeki tutar. Hücrede yalnızca tutar durduğu için kuruşsuz yazılan da okunur. */
export function cellAmount(cell: string): Amount | null {
  const text = cell.replace(/TL|TRY|₺|\s/gi, '').replace(/[−–]/g, '-');
  const match = /^([+-])?([\d.,]+)([+-])?$/.exec(text);
  if (!match) return null;
  const kurus = parseAmount(match[2]) ?? parseTl(match[2].replace(/^(\d+)\.(\d)$/, '$1,$2'));
  return kurus === null ? null : { kurus, sign: signOf(match[1]) ?? signOf(match[3]), side: null, at: 0 };
}
