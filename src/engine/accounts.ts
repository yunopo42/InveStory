import type { Account, Investment, Kurus, Transaction, Transfer } from '@/shared/types';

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
}

export interface AccountBalance {
  account: Account;
  balanceKurus: Kurus;
}

/**
 * Her hesabın bugünkü bakiyesi: açılış + gelir − gider ± transfer − o hesaptan ödenen yatırım.
 * Silinmiş bir hesaba ait kayıtlar varsayılan hesaba sayılır, para kaybolmaz.
 */
export function accountBalances({
  accounts,
  transactions,
  transfers,
  investments,
}: AccountRecords): AccountBalance[] {
  const all = withDefaultAccount(accounts);
  const balances = new Map(all.map((account) => [account.id, account.openingBalanceKurus]));
  const add = (accountId: string | undefined, amount: Kurus) => {
    const id = accountId !== undefined && balances.has(accountId) ? accountId : DEFAULT_ACCOUNT_ID;
    balances.set(id, (balances.get(id) ?? 0) + amount);
  };

  for (const item of transactions) {
    add(item.accountId, item.type === 'income' ? item.amountKurus : -item.amountKurus);
  }
  for (const item of transfers) {
    add(item.fromAccountId, -item.amountKurus);
    add(item.toAccountId, item.amountKurus);
  }
  for (const item of investments) {
    if (item.accountId !== undefined) add(item.accountId, -item.costKurus);
  }
  return all.map((account) => ({ account, balanceKurus: balances.get(account.id) ?? 0 }));
}

/** Kaydı olan hesap silinemez; geçmiş kayıtların hesabı belirsiz kalmasın. */
export function isAccountInUse(
  accountId: string,
  { transactions, transfers, investments }: Omit<AccountRecords, 'accounts'>
): boolean {
  return (
    transactions.some((item) => item.accountId === accountId) ||
    transfers.some((item) => item.fromAccountId === accountId || item.toAccountId === accountId) ||
    investments.some((item) => item.accountId === accountId)
  );
}
