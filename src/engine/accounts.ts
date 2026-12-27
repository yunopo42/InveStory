import type { Account, DateString, Investment, InvestmentSale, Kurus, Recurring, Transaction, Transfer } from '@/shared/types';

import { dayAfter } from './period';
import { expenseOf } from './spending';

/** Hesabı yazılmamış kayıtlar bu hesaba sayılır. Silinemez, adı değiştirilebilir. */
export const DEFAULT_ACCOUNT_ID = 'account-default';

const DEFAULT_ACCOUNT: Account = {
  id: DEFAULT_ACCOUNT_ID,
  name: 'Ana hesap',
  kind: 'bank',
  openingBalanceKurus: 0,
};

/** Varsayılan hesabı her zaman içeren liste. */
export function withDefaultAccount(accounts: readonly Account[]): Account[] {
  return accounts.some(({ id }) => id === DEFAULT_ACCOUNT_ID)
    ? [...accounts]
    : [DEFAULT_ACCOUNT, ...accounts];
}

export interface AccountRecords {
  accounts: readonly Account[];
  transactions: readonly Transaction[];
  transfers: readonly Transfer[];
  investments: readonly Investment[];
  /** Satılmış yatırımlar. */
  sales: readonly InvestmentSale[];
}

export interface AccountBalance {
  account: Account;
  balanceKurus: Kurus;
}

interface Movement {
  account: Account;
  date: DateString;
  amountKurus: Kurus;
}

/** Kayıtların hesaplara etkisi. Silinmiş hesabın kayıtları varsayılan hesaba sayılır, para kaybolmaz. */
function movements(
  accounts: readonly Account[],
  { transactions, transfers, investments, sales }: Omit<AccountRecords, 'accounts'>
): Movement[] {
  const known = new Map(accounts.map((account) => [account.id, account]));
  const fallback = known.get(DEFAULT_ACCOUNT_ID) ?? DEFAULT_ACCOUNT;
  const move = (accountId: string | undefined, date: DateString, amountKurus: Kurus): Movement => ({
    account: (accountId !== undefined && known.get(accountId)) || fallback,
    date,
    amountKurus,
  });
  return [
    ...transactions.map((item) =>
      move(item.accountId, item.date, item.type === 'income' ? item.amountKurus : -expenseOf(item))
    ),
    ...transfers.flatMap(({ fromAccountId, toAccountId, date, amountKurus }) => [
      move(fromAccountId, date, -amountKurus),
      move(toAccountId, date, amountKurus),
    ]),
    ...investments.flatMap(({ accountId, purchasedAt, costKurus }) =>
      accountId === undefined ? [] : [move(accountId, purchasedAt, -costKurus)]
    ),
    // Satılan parçanın alışı da burada durur; yoksa satınca eski ödeme geri gelmiş görünürdü.
    ...sales.flatMap(({ paidFromAccountId, purchasedAt, costKurus, accountId, soldOn, proceedsKurus }) => [
      ...(paidFromAccountId === undefined ? [] : [move(paidFromAccountId, purchasedAt, -costKurus)]),
      move(accountId, soldOn, proceedsKurus),
    ]),
  ];
}

/** Kayıt, açılış parası sayılmadan önceye aitse o paranın içindedir. */
const isInOpening = ({ account, date }: Movement) =>
  account.openingDate !== undefined && date < account.openingDate;

/**
 * Her hesabın bugünkü bakiyesi: açılış + gelir − gider + iade ± transfer − o hesaptan ödenen yatırım
 * + o hesaba giren satış.
 * Açılış gününden eski kayıtlar açılış parasının içindedir. Kredi kartında eksi bakiye borçtur.
 */
export function accountBalances(records: AccountRecords): AccountBalance[] {
  const all = withDefaultAccount(records.accounts);
  const balances = new Map(all.map(({ id, openingBalanceKurus }) => [id, openingBalanceKurus]));
  for (const item of movements(all, records)) {
    if (isInOpening(item)) continue;
    balances.set(item.account.id, (balances.get(item.account.id) ?? 0) + item.amountKurus);
  }
  return all.map((account) => ({ account, balanceKurus: balances.get(account.id) ?? 0 }));
}

/**
 * Hesapların geçmiş bir gündeki açılışı. Açılış günü daha sonraysa o günkü para, arada olanlar geri
 * alınarak bulunur; böylece geçmiş dönemler de doğru bakiyeyle görünür.
 */
export function accountsAsOf(records: AccountRecords, day: DateString): Account[] {
  if (!records.accounts.some(({ openingDate }) => openingDate !== undefined && openingDate > day)) {
    return [...records.accounts];
  }
  const between = new Map<string, Kurus>();
  for (const item of movements(withDefaultAccount(records.accounts), records)) {
    if (!isInOpening(item) || item.date <= day) continue;
    between.set(item.account.id, (between.get(item.account.id) ?? 0) + item.amountKurus);
  }
  return records.accounts.map((account) =>
    account.openingDate === undefined || account.openingDate <= day
      ? account
      : {
          ...account,
          openingBalanceKurus: account.openingBalanceKurus - (between.get(account.id) ?? 0),
          openingDate: dayAfter(day),
        }
  );
}

/** Kaydı olan hesap silinemez; geçmiş kayıtların hesabı belirsiz kalmasın. */
export function isAccountInUse(
  accountId: string,
  { transactions, transfers, investments, sales, recurring }: Omit<AccountRecords, 'accounts'> & {
    recurring: readonly Recurring[];
  }
): boolean {
  return (
    transactions.some((item) => item.accountId === accountId) ||
    transfers.some((item) => item.fromAccountId === accountId || item.toAccountId === accountId) ||
    investments.some((item) => item.accountId === accountId) ||
    sales.some((item) => item.accountId === accountId || item.paidFromAccountId === accountId) ||
    recurring.some((item) => item.accountId === accountId)
  );
}
