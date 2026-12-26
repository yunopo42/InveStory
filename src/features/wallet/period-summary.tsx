import { StyleSheet, View } from 'react-native';

import { periodFlow } from '@/engine';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { Kurus, PeriodKey, Transaction } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { FlowTiles } from '@/shared/ui/flow-tiles';
import { PeriodSwitcher } from '@/shared/ui/period-switcher';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';
import { Thumbnail } from '@/shared/ui/thumbnail';

import { spendingByCategory } from './ledger';

interface PeriodSummaryProps {
  transactions: readonly Transaction[];
  period: PeriodKey;
  latest: PeriodKey;
  onChange: (period: PeriodKey) => void;
}

/** Seçilen dönemin geliri, gideri ve paranın hangi binalara gittiği. */
export function PeriodSummary({ transactions, period, latest, onChange }: PeriodSummaryProps) {
  const { village, startDay } = useFinance();
  const { incomeKurus, expenseKurus } = periodFlow(transactions, period, startDay);
  const spending = spendingByCategory(transactions, period, startDay);

  return (
    <Card style={styles.card}>
      <PeriodSwitcher period={period} startDay={startDay} latest={latest} onChange={onChange} />
      <FlowTiles incomeKurus={incomeKurus} expenseKurus={expenseKurus} />
      {(incomeKurus > 0 || expenseKurus > 0) && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.balance}>
          {balanceText(incomeKurus - expenseKurus)}
        </ThemedText>
      )}
      {spending.length > 0 && (
        <View style={styles.spending}>
          <ThemedText type="smallBold">Nereye gitti</ThemedText>
          {spending.map(({ category, spentKurus, percent }) => (
            <View key={category} style={styles.row}>
              <Thumbnail picture={categoryPicture(category, village)} size={44} />
              <View style={styles.bar}>
                <View style={styles.line}>
                  <ThemedText type="small">{categoryLabels[category]}</ThemedText>
                  <ThemedText type="smallBold">{formatTl(spentKurus)}</ThemedText>
                </View>
                <ProgressBar label={`${categoryLabels[category]} payı`} percent={percent} />
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

function balanceText(leftKurus: Kurus): string {
  if (leftKurus > 0) return `Bu dönemden ${formatTl(leftKurus)} kaldı.`;
  if (leftKurus === 0) return 'Bu dönem gelir ile gider eşit.';
  return `Bu dönem gider, gelirden ${formatTl(-leftKurus)} fazla.`;
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  balance: {
    marginTop: -Spacing.two,
  },
  spending: {
    gap: Spacing.two + Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  bar: {
    flex: 1,
    gap: Spacing.one,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
});
