import type { DateString, PeriodKey, Timestamp } from '@/shared/types';

import { TURKEY_UTC_OFFSET_MS } from './constants';

const DAY_MS = 86_400_000;

/** Verilen anın Türkiye saatine göre günü. Geçersiz zamanda `RangeError` fırlatır. */
export function dayOf(now: Timestamp): DateString {
  return new Date(Date.parse(now) + TURKEY_UTC_OFFSET_MS).toISOString().slice(0, 10);
}

/** Türkiye'de sıradaki güne kalan milisaniye; hiçbir zaman 0 değildir. */
export function untilNextDay(now: Timestamp): number {
  return DAY_MS - ((Date.parse(now) + TURKEY_UTC_OFFSET_MS) % DAY_MS);
}

/** `2026-12` ve `1` → `2027-01` */
export function addPeriods(period: PeriodKey, count: number): PeriodKey {
  const index = periodIndex(period) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Aynı dönem 0, sonraki dönem 1. Geçmişse eksi. */
export function periodsBetween(from: PeriodKey, to: PeriodKey): number {
  return periodIndex(to) - periodIndex(from);
}

function periodIndex(period: PeriodKey): number {
  const [year, month] = period.split('-').map(Number);
  return year * 12 + (month - 1);
}

/** Dönemin ilk günü. Ay, seçilen günden kısaysa ayın son günüdür: 31 seçilince 28 Şubat. */
export function periodStart(period: PeriodKey, startDay: number): DateString {
  const [year, month] = period.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${period}-${String(Math.min(startDay, lastDay)).padStart(2, '0')}`;
}

/** Dönemin son günü, sonraki dönemin başından bir gün önce. */
export function periodEnd(period: PeriodKey, startDay: number): DateString {
  return dayBefore(periodStart(addPeriods(period, 1), startDay));
}

/** Günün ait olduğu dönem. */
export function periodOf(date: DateString, startDay: number): PeriodKey {
  const month = date.slice(0, 7);
  return date >= periodStart(month, startDay) ? month : addPeriods(month, -1);
}

export function isInPeriod(date: DateString, period: PeriodKey, startDay: number): boolean {
  return periodOf(date, startDay) === period;
}

/** `from` gününden `to` gününe kaç gün var. */
export function daysBetween(from: DateString, to: DateString): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}

/** `date`, `today` dahil son `days` gün içinde mi. Gelecekteki gün sayılmaz. */
export function isWithinDays(date: DateString, today: DateString, days: number): boolean {
  const passed = daysBetween(date, today);
  return passed >= 0 && passed < days;
}

export function dayBefore(date: DateString): DateString {
  return new Date(Date.parse(date) - DAY_MS).toISOString().slice(0, 10);
}

export function dayAfter(date: DateString): DateString {
  return new Date(Date.parse(date) + DAY_MS).toISOString().slice(0, 10);
}
