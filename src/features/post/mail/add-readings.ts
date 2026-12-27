import { DEFAULT_ACCOUNT_ID } from '@/engine';
import type { Snapshot } from '@/shared/storage';
import type { Account, DateString, Draft, Statement } from '@/shared/types';

import { NEW_CARD_ID } from '../approve';
import { prepareImport } from '../prepare-import';
import type { OpenedReading } from './read-incoming';

export interface Added {
  /** Yeni bir şey yoksa boş. */
  changes: Partial<Pick<Snapshot, 'statements' | 'drafts'>>;
  statements: Statement[];
  drafts: Draft[];
}

/**
 * Mailden okunanları taslağa çevirir. Hesaba, bakiyeye ve köye dokunmaz.
 * Hesap tahmin edilir; kullanıcı ekstrenin satırından değiştirebilir.
 */
export function addReadings(readings: readonly OpenedReading[], records: Snapshot, today: DateString): Added {
  const seen = new Set(records.statements.map(({ id }) => id));
  const statements: Statement[] = [];
  const drafts: Draft[] = [];

  for (const opened of readings) {
    if (seen.has(opened.contentId)) continue;
    seen.add(opened.contentId);
    const accountId = accountFor(opened, records.accounts);
    const { statement, drafts: missing, knownIds } = prepareImport({
      ...opened,
      source: 'mail',
      accountId,
      // Aynı anda gelen alışveriş maili ve ekstre de birbiriyle karşılaştırılır.
      records: { ...records, drafts: [...records.drafts, ...drafts] },
      today,
    });
    const isExpense = (id: string) => records.transactions.some((item) => item.id === id && item.type === 'expense');
    const matchedIds = knownIds.filter(isExpense);
    statements.push({
      ...statement,
      ...(matchedIds.length > 0 && { matchedIds }),
      ...(accountId === NEW_CARD_ID &&
        opened.reading.previousDebtKurus !== null && {
          cardDebtKurus: Math.max(0, opened.reading.previousDebtKurus),
        }),
    });
    drafts.push(...missing);
  }

  return {
    changes:
      statements.length > 0
        ? { statements: [...records.statements, ...statements], drafts: [...records.drafts, ...drafts] }
        : {},
    statements,
    drafts,
  };
}

function accountFor({ reading, paidByCard }: OpenedReading, accounts: readonly Account[]): string {
  const card = accounts.find(({ kind }) => kind === 'card')?.id;
  if (reading.card) return card ?? NEW_CARD_ID;
  const other = accounts.find(({ kind }) => kind !== 'card')?.id ?? DEFAULT_ACCOUNT_ID;
  return paidByCard ? (card ?? other) : other;
}
