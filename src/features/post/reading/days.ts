import { addDays, isDateString } from '@/shared/format/date';
import { fold } from '@/shared/format/text';
import type { DateString } from '@/shared/types';

const MONTHS = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara'];
const MONTH = '(ocak|oca|subat|sub|mart|mar|nisan|nis|mayis|may|haziran|haz|temmuz|tem|agustos|agu|eylul|eyl|ekim|eki|kasim|kas|aralik|ara)';
const pad = (value: number) => String(value).padStart(2, '0');

export interface FoundDay {
  date: DateString;
  /** Yazıda yıl yoktu, ekstrenin yılından tahmin edildi. */
  guessedYear: boolean;
  at: number;
  end: number;
}

const PATTERNS = [
  // 2026-12-03
  { pattern: /\b(20\d\d)-(\d\d)-(\d\d)\b/, read: (m: RegExpExecArray) => [m[3], m[2], m[1]] },
  // 03.12.2026, 3/12/26
  { pattern: /(?<![\d.,/])(\d{1,2})[./-](\d{1,2})[./-](20\d\d|\d\d)(?![\d,]|\.\d)/, read: (m: RegExpExecArray) => [m[1], m[2], m[3]] },
  // 3 Aralık 2026, 03 ARA
  {
    pattern: new RegExp(`(?<![\\d.,/])(\\d{1,2})[ .-]?${MONTH}\\b[ .-]?(20\\d\\d)?`),
    read: (m: RegExpExecArray) => [m[1], String(MONTHS.indexOf(m[2].slice(0, 3)) + 1), m[3]],
  },
  // 03/12
  { pattern: /(?<![\d.,/])(\d{2})[./](\d{2})(?=\s)/, read: (m: RegExpExecArray) => [m[1], m[2], undefined] },
];

/** Yazıdaki ilk gün. `reference`: yılı yazılmamış günlerin geçemeyeceği tarih. */
export function findDay(text: string, reference: DateString): FoundDay | null {
  const plain = fold(text);
  let best: FoundDay | null = null;
  for (const { pattern, read } of PATTERNS) {
    const match = pattern.exec(plain);
    if (!match || (best && match.index >= best.at)) continue;
    const [day, month, year] = read(match);
    const written = year === undefined ? null : Number(year.length === 2 ? `20${year}` : year);
    const build = (value: number) => `${value}-${pad(Number(month))}-${pad(Number(day))}`;
    let date = build(written ?? Number(reference.slice(0, 4)));
    // Ocak ekstresindeki "28/12" geçen yıldandır. Birkaç gün ileri tarih, kesim gününün kendisi olabilir.
    if (written === null && date > addDays(reference, 7)) date = build(Number(reference.slice(0, 4)) - 1);
    if (!isDateString(date)) continue;
    best = { date, guessedYear: written === null, at: match.index, end: match.index + match[0].length };
  }
  return best;
}

/** `2026-10-31`, 1 → `2026-11-30` */
export function addMonths(date: DateString, count: number): DateString {
  const [year, month, day] = date.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + count, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(Math.min(day, last))}`;
}
