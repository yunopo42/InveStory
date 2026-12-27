import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFinance } from '@/shared/finance/finance-provider';
import { formatDay } from '@/shared/format/date';
import { Spacing } from '@/shared/theme/theme';
import type { Statement } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

interface StatementRowProps {
  statement: Statement;
  accountName: string;
  /** Onay bekleyen taslak sayısı. */
  waiting: number;
  busy: boolean;
  onAccount: (accountId: string) => void;
  onForget: () => void;
}

/** Okunmuş ekstre. Dokununca hesabı değiştirilir ya da unutulur. */
export function StatementRow({ statement, accountName, waiting, busy, onAccount, onForget }: StatementRowProps) {
  const { balances } = useFinance();
  const [asking, setAsking] = useState(false);
  const { title, source, accountId, lineCount, knownCount, incomplete, receivedOn } = statement;
  const details = [
    source === 'mail' && 'Mailden geldi',
    accountName,
    `${lineCount} satır`,
    knownCount > 0 && `${knownCount} kayıt zaten vardı`,
    waiting > 0 && `${waiting} onay bekliyor`,
    incomplete && 'eksik okunmuş olabilir',
  ].filter(Boolean);
  const accounts = balances.map(({ account }) => ({ value: account.id, label: account.name }));
  // Henüz açılmamış kart hesabı da seçili görünsün.
  if (!accounts.some(({ value }) => value === accountId)) accounts.push({ value: accountId, label: accountName });

  return (
    <View style={styles.statement}>
      <ListRow
        title={title}
        detail={details.join(' · ')}
        onPress={() => setAsking(!asking)}
        trailing={
          <ThemedText type="small" themeColor="textSecondary">
            {formatDay(receivedOn)}
          </ThemedText>
        }
      />
      {asking && (
        <>
          {waiting > 0 && accounts.length > 1 && (
            <ChipPicker
              label="Hangi hesabının?"
              options={accounts}
              selected={accountId}
              onSelect={onAccount}
              hint="Onay bekleyen satırları bu hesaba yazılır."
            />
          )}
          <ThemedText type="small" themeColor="textSecondary">
            Unutursam bekleyen satırları silinir ve ekstreyi yeniden okutabilirsin. Onayladıkların kalır.
          </ThemedText>
          <View style={styles.buttons}>
            <ActionButton label="Vazgeç" disabled={busy} onPress={() => setAsking(false)} />
            <ActionButton label="Unut" icon="remove" disabled={busy} onPress={onForget} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  statement: {
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
