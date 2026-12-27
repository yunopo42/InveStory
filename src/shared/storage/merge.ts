import type { Account, Recurring } from '@/shared/types';

import { isSame } from './document';
import type { Snapshot, VillageDocument } from './types';

/**
 * İki cihazda ayrı ayrı değişen köyü birleştirir. `base` ikisinin de son gördüğü hâldir.
 * Yalnızca bir yanda eklenen, değişen ya da silinen kayıt öyle kalır. Aynı kaydı ikisi de
 * değiştirdiyse bu cihazdaki (`mine`) kalır; birinin değiştirdiğini öteki sildiyse kayıt silinmez.
 */
export function mergeDocuments(
  base: VillageDocument,
  mine: VillageDocument,
  theirs: VillageDocument
): VillageDocument {
  const names = Object.keys(theirs.snapshot) as (keyof Snapshot)[];
  const snapshot = Object.fromEntries(
    names.map((name) => [
      name,
      mergeRecords<{ id: string }>(base.snapshot[name], mine.snapshot[name], theirs.snapshot[name]),
    ])
  ) as unknown as Snapshot;

  return {
    preferences: mergeFields(base.preferences, mine.preferences, theirs.preferences),
    snapshot: {
      ...snapshot,
      recurring: withLatestMonth(snapshot.recurring, [...mine.snapshot.recurring, ...theirs.snapshot.recurring]),
      accounts: withUsedAccounts(snapshot, [...mine.snapshot.accounts, ...theirs.snapshot.accounts]),
    },
  };
}

function mergeRecords<T extends { id: string }>(base: readonly T[], mine: readonly T[], theirs: readonly T[]): T[] {
  const before = new Map(base.map((item) => [item.id, item]));
  const here = new Map(mine.map((item) => [item.id, item]));
  const there = new Set(theirs.map(({ id }) => id));
  const changed = (id: string, now: T) => {
    const was = before.get(id);
    return was === undefined || !isSame(was, now);
  };

  const kept = theirs.flatMap((item) => {
    const own = here.get(item.id);
    if (own) return [changed(item.id, own) ? own : item];
    // Burada silinmiş; öteki cihaz o sırada değiştirdiyse geri gelir.
    return changed(item.id, item) ? [item] : [];
  });
  const added = mine.filter((item) => !there.has(item.id) && changed(item.id, item));
  return [...kept, ...added];
}

function mergeFields<T extends object>(base: T, mine: T, theirs: T): T {
  const fields = Object.keys(theirs) as (keyof T)[];
  return Object.fromEntries(
    fields.map((field) => [field, isSame(base[field], mine[field]) ? theirs[field] : mine[field]])
  ) as unknown as T;
}

/** Bir cihazın eklediği ayı, tutarı değiştiren öteki cihaz yeniden eklemesin. */
function withLatestMonth(kept: readonly Recurring[], all: readonly Recurring[]): Recurring[] {
  return kept.map((item) => ({
    ...item,
    lastMonth: all
      .filter(({ id }) => id === item.id)
      .reduce((max, { lastMonth }) => (lastMonth > max ? lastMonth : max), item.lastMonth),
  }));
}

/** Bir cihazın sildiği hesaba öteki cihaz kayıt eklediyse hesap geri gelir; para sahipsiz kalmaz. */
function withUsedAccounts(snapshot: Snapshot, known: readonly Account[]): Account[] {
  const { accounts, transactions, transfers, investments, drafts, statements, recurring, sales } = snapshot;
  const used = new Set<string | undefined>([
    ...[...transactions, ...investments, ...drafts, ...statements, ...recurring, ...sales].map(({ accountId }) => accountId),
    ...sales.map(({ paidFromAccountId }) => paidFromAccountId),
    ...transfers.flatMap(({ fromAccountId, toAccountId }) => [fromAccountId, toAccountId]),
  ]);
  const present = new Set(accounts.map(({ id }) => id));
  const lost = new Map(known.filter(({ id }) => used.has(id) && !present.has(id)).map((item) => [item.id, item]));
  return [...accounts, ...lost.values()];
}
