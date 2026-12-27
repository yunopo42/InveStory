import type { Account, DateString, Kurus, Statement, Transaction } from '@/shared/types';

import type { AccountBalance } from './accounts';
import { daysBetween } from './period';
import { expenseOf } from './spending';

/** Aylık ekstre bu kadar gün gelmezse gecikmiş sayılır. */
const STATEMENT_DAYS = 35;

export interface CardGap {
  account: Account;
  /** Kartın borcundan fazla ödenen para: ödemesi yazılmış, harcaması yazılmamış. */
  hiddenKurus: Kurus;
  /** Son ekstrenin üstünden bir aydan çok geçti. */
  late: boolean;
}

/** Harcaması eksik görünen kartlar. Hiç ekstresi okunmamış kart yalnızca açığı varsa listelenir. */
export function cardGaps(
  balances: readonly AccountBalance[],
  statements: readonly Statement[],
  today: DateString
): CardGap[] {
  return balances.flatMap(({ account, balanceKurus }) => {
    if (account.kind !== 'card') return [];
    const last = statements
      .filter(({ accountId }) => accountId === account.id)
      .reduce<DateString | null>((max, { receivedOn }) => (max && max > receivedOn ? max : receivedOn), null);
    const late = last !== null && daysBetween(last, today) > STATEMENT_DAYS;
    const hiddenKurus = Math.max(0, balanceKurus);
    return hiddenKurus > 0 || late ? [{ account, hiddenKurus, late }] : [];
  });
}

/**
 * Tek kayıt olarak yazılmış kart harcamasını, ekstreden gelen gerçek satırlar kadar küçültür. Kayıt kendi
 * gününe kadarki harcamaların yerine durur; sonraki satırlar ona dokunmaz. Boşalan kayıt silinir.
 */
export function settlePlaceholders(
  transactions: readonly Transaction[],
  arrived: readonly Transaction[]
): Transaction[] {
  const left = arrived.map((item) => ({ ...item, open: Math.max(0, expenseOf(item)) }));
  const byDate = transactions
    .filter(({ placeholder }) => placeholder)
    .sort((a, b) => a.date.localeCompare(b.date));
  const amounts = new Map<string, Kurus>();
  for (const { id, accountId, date, amountKurus } of byDate) {
    let rest = amountKurus;
    for (const line of left) {
      if (line.accountId !== accountId || line.date > date) continue;
      const used = Math.min(rest, line.open);
      line.open -= used;
      rest -= used;
    }
    amounts.set(id, rest);
  }
  return transactions.flatMap((item) => {
    const amountKurus = amounts.get(item.id);
    if (amountKurus === undefined || amountKurus === item.amountKurus) return [item];
    return amountKurus > 0 ? [{ ...item, amountKurus }] : [];
  });
}
