import { ISLAND_BUILDINGS, isInPeriod } from '@/engine';
import { guessCategory } from '@/shared/entry/parse-sentence';
import type { OptionalIslandId, PeriodKey, Transaction, TransactionCategory } from '@/shared/types';

/** Bu kadar yakıt kaydından sonra uygulama Araba Adası'nı bir kez önerir. */
const FUEL_RECORDS_FOR_HINT = 3;

/** Kaydın adındaki işyeri ya da sözcük bu adanın bir binasını gösteriyorsa o kategori. */
function islandCategory(island: OptionalIslandId, { note }: Transaction): TransactionCategory | null {
  const category = guessCategory(note ?? '');
  return category && category !== 'other' && ISLAND_BUILDINGS[island].includes(category) ? category : null;
}

const spentIn = (period: PeriodKey, startDay: number) => ({ type, date }: Transaction) =>
  type === 'expense' && isInPeriod(date, period, startDay);

/** Ada açılınca bu dönemden taşınabilecek kayıtlar, yeni kategorileriyle. */
export function movableRecords(
  island: OptionalIslandId,
  transactions: readonly Transaction[],
  period: PeriodKey,
  startDay: number
): Transaction[] {
  return transactions.filter(spentIn(period, startDay)).flatMap((item) => {
    const category = islandCategory(island, item);
    return category && category !== item.category ? [{ ...item, category }] : [];
  });
}

/** Araba Adası kapalıyken aynı dönemde birkaç yakıt kaydı görüldü mü? */
export function suggestsCar(
  transactions: readonly Transaction[],
  period: PeriodKey,
  startDay: number
): boolean {
  const fuel = transactions.filter(
    (item) => spentIn(period, startDay)(item) && islandCategory('car', item) === 'fuel'
  );
  return fuel.length >= FUEL_RECORDS_FOR_HINT;
}
