import type { DateString, MonthString, Timestamp } from '@/shared/types';

import { TURKEY_UTC_OFFSET_MS } from './constants';

/** Verilen anın Türkiye saatine göre günü. Geçersiz zamanda `RangeError` fırlatır. */
export function dayOf(now: Timestamp): DateString {
  return new Date(Date.parse(now) + TURKEY_UTC_OFFSET_MS).toISOString().slice(0, 10);
}

/** Verilen anın Türkiye saatine göre ayı. Geçersiz zamanda `RangeError` fırlatır. */
export function monthOf(now: Timestamp): MonthString {
  return dayOf(now).slice(0, 7);
}

export function isInMonth(date: DateString, month: MonthString): boolean {
  return date.startsWith(`${month}-`);
}

/** `2026-12` ve `1` → `2027-01` */
export function addMonths(month: MonthString, count: number): MonthString {
  const [year, value] = month.split('-').map(Number);
  const index = year * 12 + (value - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Aynı ay 0, sonraki ay 1. Geçmişse eksi. */
export function monthsBetween(from: MonthString, to: MonthString): number {
  const index = (month: MonthString) => {
    const [year, value] = month.split('-').map(Number);
    return year * 12 + value;
  };
  return index(to) - index(from);
}

/** `date`, `today` dahil son `days` gün içinde mi. Gelecekteki gün sayılmaz. */
export function isWithinDays(date: DateString, today: DateString, days: number): boolean {
  const passed = (Date.parse(today) - Date.parse(date)) / 86_400_000;
  return passed >= 0 && passed < days;
}
