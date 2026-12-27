import { periodEnd, periodStart } from '@/engine';
import type { DateString, PeriodKey } from '@/shared/types';

const pad = (value: number) => String(value).padStart(2, '0');

/** Telefonun saatine göre bugünün tarihi. */
export function today(now: Date = new Date()): DateString {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** `2026-06-15` → `15.06.2026` */
export function formatDate(date: DateString): string {
  return date.split('-').reverse().join('.');
}

/** `15.06.2026` ya da `5/6/2026` biçimini okur. Takvimde olmayan günlerde `null` döner. */
export function parseDate(input: string): DateString | null {
  const match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(input.trim());
  if (!match) return null;

  const [day, month, year] = match.slice(1).map(Number);
  // Date, 31.02'yi sessizce 03.03'e çevirir; geri okuyunca değiştiyse gün geçersizdir.
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${match[3]}-${pad(month)}-${pad(day)}`;
}

/** Değer takvimde olan bir gün mü (`YYYY-MM-DD`). Dışarıdan gelen veriyi denetlemek için. */
export function isDateString(value: unknown): value is DateString {
  return typeof value === 'string' && parseDate(formatDate(value)) === value;
}

/** `2026-03-01`, -1 → `2026-02-28` */
export function addDays(date: DateString, count: number): DateString {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + count)).toISOString().slice(0, 10);
}

/** `2026-03-01` → `2026-02-28` */
export function dayBefore(date: DateString): DateString {
  return addDays(date, -1);
}

const MONTH_NAMES = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

/** Dönemin adı: ayın 1'inde başlıyorsa `Aralık 2026`, yoksa `15 Aralık – 14 Ocak`. */
export function formatPeriod(period: PeriodKey, startDay: number): string {
  if (startDay === 1) {
    const [year, month] = period.split('-').map(Number);
    return `${MONTH_NAMES[month - 1]} ${year}`;
  }
  return `${formatDay(periodStart(period, startDay))} – ${formatDay(periodEnd(period, startDay))}`;
}

/** `2026-12-05` → `5 Aralık` */
export function formatDay(date: DateString): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${MONTH_NAMES[month - 1]}`;
}

export type DateResult = { date: DateString; error?: undefined } | { date: null; error: string };

/** Formdaki geçmiş ya da bugünkü tarihi okur; uygun değilse kullanıcıya gösterilecek hatayı verir. */
export function readPastDate(input: string, today: DateString): DateResult {
  const date = parseDate(input);
  if (date === null) return { date, error: 'Tarihi gün.ay.yıl olarak yaz, örneğin 15.06.2026.' };
  if (date > today) return { date: null, error: 'Tarih gelecekte olamaz.' };
  return { date };
}
