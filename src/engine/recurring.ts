import type { DateString, IslandPeriod, Recurring, Transaction } from '@/shared/types';

import { categoryOnOpenIsland, openIslands } from './islands';
import { MATCH_DAYS } from './matching';
import { addPeriods, daysBetween, periodStart } from './period';

export interface RecurringRecords {
  recurring: readonly Recurring[];
  transactions: readonly Transaction[];
  islands: readonly IslandPeriod[];
}

/** Sıradaki kaydın günü. Ay kısaysa ayın son günüdür. */
export function nextRecurringDate({ lastMonth, day }: Pick<Recurring, 'lastMonth' | 'day'>): DateString {
  return periodStart(addPeriods(lastMonth, 1), day);
}

/** Bugüne kadar günü gelmiş ama eklenmemiş kayıtların günleri. */
export function dueDates(item: Pick<Recurring, 'lastMonth' | 'day'>, today: DateString): DateString[] {
  const dates: DateString[] = [];
  let lastMonth = item.lastMonth;
  for (let date = nextRecurringDate(item); date <= today; date = nextRecurringDate({ lastMonth, day: item.day })) {
    dates.push(date);
    lastMonth = date.slice(0, 7);
  }
  return dates;
}

/**
 * Günü gelen gelir ve giderleri ekler; eklenecek bir şey yoksa `null`. Hangi ayın eklendiği `lastMonth`
 * ile bilinir: gün değişse de aynı ay ikinci kez eklenmez, kullanıcının sildiği ay geri gelmez.
 */
export function addDueRecurring(
  { recurring, transactions, islands }: RecurringRecords,
  today: DateString
): { recurring: Recurring[]; transactions: Transaction[]; added: Transaction[] } | null {
  let list = [...transactions];
  const added: Transaction[] = [];
  const next = recurring.map((item) => {
    const dates = dueDates(item, today);
    for (const date of dates) {
      // İki cihaz da eklerse kimlik aynıdır, kayıt tek kalır.
      const id = `tx-${item.id}-${date.slice(0, 7)}`;
      if (list.some((known) => known.id === id)) continue;
      const twin = list.find((known) => isSameRecord(known, item, date));
      if (twin) {
        list = list.map((known) => (known === twin ? { ...known, recurringId: item.id } : known));
        continue;
      }
      const record: Transaction = {
        id,
        type: item.type,
        amountKurus: item.amountKurus,
        category: categoryOnOpenIsland(item.category, openIslands(islands, date)),
        ...(item.incomeSource && { incomeSource: item.incomeSource }),
        ...(item.accountId && { accountId: item.accountId }),
        ...(item.note && { note: item.note }),
        recurringId: item.id,
        date,
      };
      list.push(record);
      added.push(record);
    }
    return dates.length === 0 ? item : { ...item, lastMonth: dates[dates.length - 1].slice(0, 7) };
  });
  return next.every((item, index) => item === recurring[index]) ? null : { recurring: next, transactions: list, added };
}

/** Kullanıcı o ayın maaşını elle yazmış ya da ekstreden onaylamış olabilir. */
function isSameRecord(known: Transaction, item: Recurring, date: DateString): boolean {
  return (
    known.recurringId === undefined &&
    !known.refund &&
    known.type === item.type &&
    known.amountKurus === item.amountKurus &&
    known.category === item.category &&
    Math.abs(daysBetween(known.date, date)) <= MATCH_DAYS
  );
}
