import type { DateString } from '@/shared/types';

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
