import type { DateString, MonthString, Timestamp } from '@/shared/types';

import { TURKEY_UTC_OFFSET_MS } from './constants';

/** Verilen anın Türkiye saatine göre ayı. Geçersiz zamanda `RangeError` fırlatır. */
export function monthOf(now: Timestamp): MonthString {
  return new Date(Date.parse(now) + TURKEY_UTC_OFFSET_MS).toISOString().slice(0, 7);
}

export function isInMonth(date: DateString, month: MonthString): boolean {
  return date.startsWith(`${month}-`);
}
