import { useOpenEntry } from '@/shared/entry/entry-provider';
import { categoryLabels, incomeSourceLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { formatDay } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import type { Account, Transaction, Transfer } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

import type { LedgerDay } from './ledger';

interface LedgerListProps {
  days: readonly LedgerDay[];
  accounts: readonly Account[];
}

export function LedgerList({ days, accounts }: LedgerListProps) {
  return days.map((day) => (
    <Card key={day.date}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {formatDay(day.date)}
      </ThemedText>
      {day.items.map((item) =>
        item.kind === 'transaction' ? (
          <TransactionRow key={item.id} transaction={item.transaction} />
        ) : (
          <TransferRow key={item.id} transfer={item.transfer} accounts={accounts} />
        )
      )}
    </Card>
  ));
}

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const openEntry = useOpenEntry();
  const { village } = useFinance();
  const { type, refund, installment, recurringId, category, incomeSource, note, amountKurus } = transaction;
  const isIncome = type === 'income';
  const label = isIncome ? incomeSourceLabels[incomeSource ?? 'other'] : categoryLabels[category];
  const details = [
    note !== undefined && label,
    refund && 'İade',
    recurringId && 'Her ay',
    installment && `${installment.number}/${installment.count} taksit`,
  ].filter(Boolean);
  const comesIn = isIncome || refund;

  return (
    <ListRow
      title={note ?? label}
      detail={details.length > 0 ? details.join(' · ') : undefined}
      picture={isIncome ? buildingPicture('farm', village) : categoryPicture(category, village)}
      onPress={() => openEntry({ kind: type, transaction })}
      trailing={
        <ThemedText type="smallBold" themeColor={comesIn ? 'good' : 'text'}>
          {`${comesIn ? '+' : '−'}${formatTl(amountKurus)}`}
        </ThemedText>
      }
    />
  );
}

function TransferRow({ transfer, accounts }: { transfer: Transfer; accounts: readonly Account[] }) {
  const openEntry = useOpenEntry();
  const { village } = useFinance();
  const nameOf = (id: string) => accounts.find((item) => item.id === id)?.name ?? 'Silinmiş hesap';

  return (
    <ListRow
      title="Transfer"
      picture={buildingPicture('bank', village)}
      detail={`${nameOf(transfer.fromAccountId)} → ${nameOf(transfer.toAccountId)}`}
      onPress={() => openEntry({ kind: 'transfer', transfer })}
      trailing={
        <ThemedText type="smallBold" themeColor="textSecondary">
          {formatTl(transfer.amountKurus)}
        </ThemedText>
      }
    />
  );
}
