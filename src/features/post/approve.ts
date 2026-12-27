import { categoryOnOpenIsland, settlePlaceholders } from '@/engine';
import { merchantKey } from '@/shared/entry/merchants';
import { guessCategory } from '@/shared/entry/parse-sentence';
import { fold } from '@/shared/format/text';
import type { Snapshot } from '@/shared/storage';
import type {
  Account,
  AccountKind,
  Draft,
  IncomeSource,
  IslandId,
  Kurus,
  MerchantRule,
  Transaction,
  Transfer,
} from '@/shared/types';

type Records = Pick<
  Snapshot,
  'accounts' | 'transactions' | 'transfers' | 'drafts' | 'statements' | 'merchantRules'
>;

/** Kullanıcının kart hesabı yokken gelen kart kayıtlarının hesabı. İlk onayda açılır. */
export const NEW_CARD_ID = 'acc-card-auto';

const CARD_NAME = 'Kredi kartı';

/** Hesaplar ve `used` içinde geçiyorsa henüz açılmamış kart hesabı. */
export function withNewCard(records: CardRecords, used: readonly { accountId: string }[]): Account[] {
  const { accounts } = records;
  const needed = used.some(({ accountId }) => accountId === NEW_CARD_ID);
  if (!needed || accounts.some(({ id }) => id === NEW_CARD_ID)) return [...accounts];
  return [...accounts, newCard(records)];
}

type CardRecords = Pick<Records, 'accounts' | 'statements' | 'drafts'>;

/** Kart, ekstresinde yazan devreden borçla açılır; hangi satır önce onaylanırsa onaylansın aynı borçtur. */
function newCard({ statements, drafts }: CardRecords): Account {
  const written = statements.find(
    ({ accountId, cardDebtKurus }) => accountId === NEW_CARD_ID && cardDebtKurus !== undefined
  )?.cardDebtKurus;
  return {
    id: NEW_CARD_ID,
    name: CARD_NAME,
    kind: 'card',
    openingBalanceKurus: 0 - (written ?? debtBeforePayment(drafts)),
  };
}

/** Devreden borç bilinmiyorsa: ilk kart ödemesi kadar borç zaten vardı, yoksa ödeme para gibi görünür. */
export function debtBeforePayment(drafts: readonly Draft[]): Kurus {
  const payments = drafts.filter(({ kind }) => kind === 'card-payment');
  return payments.sort((a, b) => a.date.localeCompare(b.date)).at(0)?.amountKurus ?? 0;
}

/** Onaylanan taslak. `readAs`: ekstreden okunan ad; kullanıcı adı değiştirse de işyeri bununla hatırlanır. */
export interface Approved {
  draft: Draft;
  readAs?: string;
}

const sources: readonly [IncomeSource, RegExp][] = [
  ['salary', /maas|ucret odeme/],
  ['scholarship', /\bburs|\bkyk\b/],
  ['rent', /\bkira/],
  ['dividend', /temettu/],
];
const sourceOf = (title: string): IncomeSource =>
  sources.find(([, pattern]) => pattern.test(fold(title)))?.[0] ?? 'other';

/** Kart ödemesinin ve nakit çekmenin karşı hesabı. Yoksa onaylanınca bu hesap açılır. */
export function otherAccount(draft: Draft, accounts: readonly Account[]): { account: Account; isNew: boolean } {
  const own = accounts.find(({ id }) => id === draft.accountId);
  const kind: AccountKind = draft.kind === 'cash' ? 'cash' : own?.kind === 'card' ? 'bank' : 'card';
  const found = accounts.find((item) => item.kind === kind && item.id !== draft.accountId);
  if (found) return { account: found, isNew: false };
  if (kind === 'bank') {
    const fallback = accounts.find((item) => item.id !== draft.accountId && item.kind !== 'card');
    if (fallback) return { account: fallback, isNew: false };
  }
  const names: Partial<Record<AccountKind, string>> = { cash: 'Nakit', card: CARD_NAME, bank: 'Banka hesabı' };
  const id = kind === 'card' ? NEW_CARD_ID : `acc-${kind}-auto`;
  return {
    account: { id, name: names[kind] ?? 'Hesap', kind, openingBalanceKurus: 0 },
    isNew: true,
  };
}

/** Taslakları kayda çevirir. Yalnızca değişen listeleri verir; `replace` hepsini tek seferde yazar. */
export function approveDrafts(
  approved: readonly Approved[],
  records: Records,
  islands: readonly IslandId[]
): Partial<Snapshot> {
  // Onaylanan satır listeden düşmüş ya da formda düzeltilmiş olabilir; borç hepsine bakarak bulunur.
  const known = { ...records, drafts: [...approved.map(({ draft }) => draft), ...records.drafts] };
  const accounts = withNewCard(known, approved.map(({ draft }) => draft));
  const transactions: Transaction[] = [];
  const transfers: Transfer[] = [];
  const rules = new Map(records.merchantRules.map((rule) => [rule.merchant, rule]));

  for (const { draft, readAs } of approved) {
    const { id, kind, amountKurus, date, title, accountId, installment } = draft;
    if (kind === 'card-payment' || kind === 'cash') {
      const { account: other, isNew } = otherAccount(draft, accounts);
      const account = isNew ? opened(other, draft, known) : other;
      if (isNew) accounts.push(account);
      // Kart ödemesi karta girer: kart ekstresinde bankadan gelir, banka dökümünde karta gider.
      const comesIn = kind === 'card-payment' && accounts.find((item) => item.id === accountId)?.kind === 'card';
      transfers.push({
        id: `trf-${id}`,
        fromAccountId: comesIn ? account.id : accountId,
        toAccountId: comesIn ? accountId : account.id,
        amountKurus,
        date,
      });
      continue;
    }
    const category = categoryOnOpenIsland(draft.category, islands);
    transactions.push({
      id: `tx-${id}`,
      type: kind === 'income' ? 'income' : 'expense',
      amountKurus,
      category: kind === 'income' ? 'other' : category,
      ...(kind === 'income' && { incomeSource: sourceOf(title) }),
      ...(kind === 'refund' && { refund: true }),
      ...(kind === 'expense' && installment && { installment }),
      accountId,
      ...(title !== '' && { note: title }),
      date,
    });
    const rule = kind === 'income' ? null : ruleFor(draft, readAs ?? title, islands);
    if (rule) rules.set(rule.merchant, rule);
  }

  const done = new Set(approved.map(({ draft }) => draft.id));
  const added = new Set([...transactions, ...transfers].map(({ id }) => id));
  return {
    ...(accounts.length > records.accounts.length && { accounts }),
    transactions: [
      ...settlePlaceholders(records.transactions.filter(({ id }) => !added.has(id)), transactions),
      ...transactions,
    ],
    transfers: [...records.transfers.filter(({ id }) => !added.has(id)), ...transfers],
    merchantRules: [...rules.values()],
    drafts: records.drafts.filter(({ id }) => !done.has(id)),
  };
}

/**
 * Satır zaten yazılmış: taslak kapanır. Karşılığı kendiliğinden eklenen bir kayıtsa bankadaki tutar
 * doğrudur, kayıt ona göre düzelir.
 */
export function confirmSame(draft: Draft, records: Records): Partial<Snapshot> {
  const [only, ...others] = draft.candidates;
  const { amountKurus, date, accountId } = draft;
  return {
    drafts: records.drafts.filter(({ id }) => id !== draft.id),
    transactions: records.transactions.map((item) =>
      item.id === only && others.length === 0 && item.recurringId ? { ...item, amountKurus, date, accountId } : item
    ),
  };
}

/** Ödeme ya da nakit çekme yüzünden açılan hesabın başlangıcı. */
function opened(account: Account, draft: Draft, records: CardRecords): Account {
  if (account.id === NEW_CARD_ID) return newCard(records);
  // Bankadaki para bugün sayıldıysa, daha önce çekilen nakit şimdi yeni para gibi eklenmesin.
  const openingDate = records.accounts.find(({ id }) => id === draft.accountId)?.openingDate;
  return { ...account, ...(openingDate && { openingDate }) };
}

/** Kullanıcının seçtiği kategori, okuyucunun kendi bulduğundan farklıysa hatırlanır. */
function ruleFor(
  { category, doubts }: Draft,
  title: string,
  islands: readonly IslandId[]
): MerchantRule | null {
  const merchant = merchantKey(title);
  if (merchant === '' || doubts.includes('category')) return null;
  const guess = guessCategory(title);
  // Adası kapalı olduğu için değişen kategori, kullanıcının seçimi değildir.
  if (guess !== null && (guess === category || categoryOnOpenIsland(guess, islands) === category)) return null;
  return { id: `rule-${merchant.replaceAll(' ', '-')}`, merchant, category };
}
