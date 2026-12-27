import type { DateString, Installment, Kurus, Transaction, Transfer } from '@/shared/types';

import { daysBetween } from './period';

/** Kartla ödenen harcama ekstreye birkaç gün sonra düşebilir. */
export const MATCH_DAYS = 3;

export interface StatementLine {
  kind: 'expense' | 'refund' | 'income' | 'transfer';
  amountKurus: Kurus;
  date: DateString;
  /** Taksitte tutar yalnızca bu taksittir. */
  installment?: Installment;
}

/** Düzenli kaydın tutarı bu paya kadar değişebilir: 500 TL yazılan fatura 600 TL gelebilir. */
const RECURRING_DRIFT = 0.25;

export type LineMatch =
  /** Bu satır mevcut kaydın kendisidir. */
  | { kind: 'known'; recordId: string }
  /** Hangisi olduğu belli değil, kullanıcıya sorulur. */
  | { kind: 'ask'; recordIds: string[] }
  | { kind: 'missing' };

interface Candidate {
  id: string;
  kind: StatementLine['kind'];
  amountKurus: Kurus;
  date: DateString;
  recurring?: boolean;
}

/**
 * Ekstre satırlarını mevcut kayıtlarla karşılaştırır: tutar aynı, tarih en fazla 3 gün farklı. Bir kayıt
 * yalnızca bir satırla eşleşir, bu yüzden aynı gün aynı tutarda iki harcama birbirine karışmaz.
 */
export function matchLines(
  lines: readonly StatementLine[],
  records: { transactions: readonly Transaction[]; transfers: readonly Transfer[] }
): LineMatch[] {
  const candidates: Candidate[] = [
    // Yer tutan kart harcaması gerçek bir alışveriş değildir, satırla eşleşmez.
    ...records.transactions.filter(({ placeholder }) => !placeholder).map(({ id, type, refund, amountKurus, date, recurringId }) => ({
      id,
      kind: type === 'income' ? ('income' as const) : refund ? ('refund' as const) : ('expense' as const),
      amountKurus,
      date,
      recurring: recurringId !== undefined,
    })),
    ...records.transfers.map(({ id, amountKurus, date }) => ({
      id,
      kind: 'transfer' as const,
      amountKurus,
      date,
    })),
  ];
  const near = lines.map((line) =>
    candidates.filter(
      (item) =>
        item.kind === line.kind &&
        item.amountKurus === line.amountKurus &&
        Math.abs(daysBetween(item.date, line.date)) <= MATCH_DAYS
    )
  );

  const matches: LineMatch[] = lines.map(() => ({ kind: 'missing' }));
  const taken = new Set<string>();
  const settled = new Set<number>();
  const settle = (index: number, recordId: string) => {
    matches[index] = { kind: 'known', recordId };
    taken.add(recordId);
    settled.add(index);
  };
  const free = (index: number) => near[index].filter(({ id }) => !taken.has(id));

  // Önce aynı gündekiler: günü de tutan kayıt, üç gün uzaktakinden daha kesindir.
  lines.forEach((line, index) => {
    const sameDay = free(index).filter(({ date }) => date === line.date);
    const rivals = lines.filter(
      (other) => other.kind === line.kind && other.amountKurus === line.amountKurus && other.date === line.date
    );
    // Aynı günde aynı tutarda eşit sayıda satır ve kayıt varsa hangisinin hangisi olduğu fark etmez.
    if (sameDay.length > 0 && (sameDay.length === 1 || rivals.length >= sameDay.length)) {
      settle(index, sameDay[0].id);
    }
  });
  // Bir satır kaydını alınca başka bir satırın tek adayı kalabilir; değişiklik bitene kadar sürer.
  for (let changed = true; changed; ) {
    changed = false;
    lines.forEach((_, index) => {
      if (settled.has(index)) return;
      const options = free(index);
      if (options.length !== 1) return;
      settle(index, options[0].id);
      changed = true;
    });
  }

  // Kalan satır sayısı kalan kayıttan az değilse hepsinin karşılığı vardır; tarih sırasıyla eşlenir.
  const waiting = lines.map((_, index) => index).filter((index) => !settled.has(index));
  for (const index of waiting.sort((a, b) => lines[a].date.localeCompare(lines[b].date))) {
    if (settled.has(index)) continue;
    const { kind, amountKurus } = lines[index];
    const twins = waiting.filter(
      (other) => !settled.has(other) && lines[other].kind === kind && lines[other].amountKurus === amountKurus
    );
    const options = new Map(twins.flatMap(free).map((item) => [item.id, item]));
    if (twins.length < options.size) continue;
    const [earliest] = free(index).sort((a, b) => a.date.localeCompare(b.date));
    if (earliest) settle(index, earliest.id);
  }

  lines.forEach((line, index) => {
    if (settled.has(index)) return;
    const recordIds = free(index).map(({ id }) => id);
    const whole = wholePurchase(line, candidates, taken);
    if (recordIds.length > 0) matches[index] = { kind: 'ask', recordIds };
    else if (whole) matches[index] = { kind: 'ask', recordIds: [whole.id] };
    else {
      const regular = closestRecurring(line, candidates, taken);
      if (!regular) return;
      taken.add(regular.id);
      matches[index] = { kind: 'ask', recordIds: [regular.id] };
    }
  });
  return matches;
}

/** Kendiliğinden eklenen maaş ya da fatura, bankaya biraz farklı bir tutarla düşmüş olabilir. */
function closestRecurring(
  { kind, amountKurus, date }: StatementLine,
  candidates: readonly Candidate[],
  taken: ReadonlySet<string>
): Candidate | undefined {
  const gap = (item: Candidate) => Math.abs(item.amountKurus - amountKurus);
  return candidates
    .filter(
      (item) =>
        item.recurring &&
        item.kind === kind &&
        !taken.has(item.id) &&
        gap(item) <= item.amountKurus * RECURRING_DRIFT &&
        Math.abs(daysBetween(item.date, date)) <= MATCH_DAYS
    )
    .sort((a, b) => gap(a) - gap(b))
    .at(0);
}

/** Kullanıcı taksitli alışverişin tamamını alışveriş günü tek kayıt olarak yazmış olabilir. */
function wholePurchase(
  { kind, amountKurus, date, installment }: StatementLine,
  candidates: readonly Candidate[],
  taken: ReadonlySet<string>
): Candidate | undefined {
  if (kind !== 'expense' || !installment || installment.count < 2) return undefined;
  const total = amountKurus * installment.count;
  return candidates.find(
    (item) =>
      item.kind === 'expense' &&
      !taken.has(item.id) &&
      // Bankalar kuruş farkını taksitlerden birine ekler.
      Math.abs(item.amountKurus - total) <= installment.count &&
      daysBetween(item.date, date) >= -MATCH_DAYS &&
      daysBetween(item.date, date) <= installment.number * 31 + MATCH_DAYS
  );
}
