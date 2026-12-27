import { DEFAULT_ACCOUNT_ID, MATCH_DAYS, matchLines, type StatementLine } from '@/engine';
import { merchantKey } from '@/shared/entry/merchants';
import { addDays, formatPeriod } from '@/shared/format/date';
import type { Snapshot } from '@/shared/storage';
import type { DateString, Draft, DraftKind, Statement, StatementSource, Transaction, Transfer } from '@/shared/types';

import type { ReadLine, StatementReading } from './reading/read-statement';

export interface ImportPlan {
  statement: Statement;
  drafts: Draft[];
  /** Ekstrede olup zaten yazılmış kayıtlar. */
  knownIds: string[];
  /** Bunlardan ekstrenin hesabından farklı hesaba yazılmış giderler. */
  otherAccountIds: string[];
}

type Records = Pick<Snapshot, 'transactions' | 'transfers' | 'drafts' | 'merchantRules'>;

interface ImportInput {
  reading: StatementReading;
  contentId: string;
  source: StatementSource;
  accountId: string;
  records: Records;
  today: DateString;
  /** Verilmezse ekstrenin son gününden bulunur. */
  title?: string;
}

const lineKinds: Record<DraftKind, StatementLine['kind']> = {
  expense: 'expense',
  refund: 'refund',
  income: 'income',
  'card-payment': 'transfer',
  cash: 'transfer',
};

const toLine = ({ kind, amountKurus, date, installment }: ReadLine): StatementLine => ({
  kind: lineKinds[kind],
  amountKurus,
  date,
  installment,
});

/** Onay bekleyen taslak da kayıt gibi karşılaştırılır: alışveriş maili ile ekstre aynı harcamayı iki kez açmaz. */
function withDrafts({ transactions, transfers, drafts }: Records): {
  transactions: Transaction[];
  transfers: Transfer[];
} {
  const isTransfer = ({ kind }: Draft) => lineKinds[kind] === 'transfer';
  return {
    transactions: [
      ...transactions,
      ...drafts
        .filter((draft) => !isTransfer(draft))
        .map(({ id, kind, amountKurus, category, date }): Transaction => ({
          id,
          type: kind === 'income' ? 'income' : 'expense',
          ...(kind === 'refund' && { refund: true }),
          amountKurus,
          category,
          date,
        })),
    ],
    transfers: [
      ...transfers,
      ...drafts
        .filter(isTransfer)
        .map(({ id, amountKurus, date }) => ({ id, fromAccountId: '', toAccountId: '', amountKurus, date })),
    ],
  };
}

/** Okunan ekstreyi kayıtlarla karşılaştırır. Yalnızca eksikler ve belirsizler taslak olur. */
export function prepareImport({
  reading,
  contentId,
  source,
  accountId,
  records,
  today,
  title,
}: ImportInput): ImportPlan {
  const { lines, card, incomplete } = reading;
  const existing = withDrafts(records);
  const matches = matchLines(lines.map(toLine), existing);
  const knownIds = matches.flatMap((match) => (match.kind === 'known' ? [match.recordId] : []));

  const drafts = lines.flatMap((line, index): Draft[] => {
    const match = matches[index];
    if (match.kind === 'known') return [];
    const candidates = match.kind === 'ask' ? match.recordIds : sentToOwnAccount(line, existing.transfers, knownIds);
    const rule = records.merchantRules.find(({ merchant }) => merchant === merchantKey(line.title));
    return [
      {
        id: `${contentId}-${index}`,
        statementId: contentId,
        kind: line.kind,
        amountKurus: line.amountKurus,
        date: line.date,
        title: line.title,
        category: rule?.category ?? line.category,
        accountId,
        ...(line.installment && { installment: line.installment }),
        doubts: rule ? line.doubts.filter((doubt) => doubt !== 'category') : line.doubts,
        candidates,
      },
    ];
  });

  const latest = lines.reduce((max, { date }) => (date > max ? date : max), lines[0]?.date ?? today);
  return {
    statement: {
      id: contentId,
      title: title ?? `${formatPeriod(latest.slice(0, 7), 1)} ${card ? 'kart ekstresi' : 'hesap dökümü'}`,
      source,
      accountId,
      receivedOn: today,
      lineCount: lines.length,
      knownCount: knownIds.length,
      ...(incomplete && { incomplete: true }),
    },
    drafts,
    knownIds,
    otherAccountIds: records.transactions
      .filter((item) => item.type === 'expense' && knownIds.includes(item.id))
      .filter((item) => (item.accountId ?? DEFAULT_ACCOUNT_ID) !== accountId)
      .map(({ id }) => id),
  };
}

/** "EFT" satırı harcama değil, kullanıcının transfer olarak yazdığı kayıt olabilir. */
function sentToOwnAccount(line: ReadLine, transfers: readonly Transfer[], knownIds: readonly string[]): string[] {
  if (!line.doubts.includes('kind')) return [];
  return transfers
    .filter(
      ({ id, amountKurus, date }) =>
        amountKurus === line.amountKurus &&
        !knownIds.includes(id) &&
        date >= addDays(line.date, -MATCH_DAYS) &&
        date <= addDays(line.date, MATCH_DAYS)
    )
    .map(({ id }) => id);
}

/** Kullanıcının cevabı olmadan topluca onaylanmayan taslak. */
export const needsAnswer = ({ candidates, doubts }: Draft) => candidates.length > 0 || doubts.includes('kind');
