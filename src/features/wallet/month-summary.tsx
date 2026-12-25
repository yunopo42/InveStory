import { StyleSheet, View } from 'react-native';

import { monthlyFlow } from '@/engine';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { Radius, Spacing, type ThemeColor } from '@/shared/theme/theme';
import type { Kurus, MonthString, Transaction } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { CountUp } from '@/shared/ui/count-up';
import { Icon, type IconName } from '@/shared/ui/icon';
import { MonthSwitcher } from '@/shared/ui/month-switcher';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';
import { Thumbnail } from '@/shared/ui/thumbnail';

import { spendingByCategory } from './ledger';

interface MonthSummaryProps {
  transactions: readonly Transaction[];
  month: MonthString;
  latest: MonthString;
  onChange: (month: MonthString) => void;
}

/** Seçilen ayın geliri, gideri ve paranın hangi binalara gittiği. */
export function MonthSummary({ transactions, month, latest, onChange }: MonthSummaryProps) {
  const { village } = useFinance();
  const { incomeKurus, expenseKurus } = monthlyFlow(transactions, month);
  const spending = spendingByCategory(transactions, month);

  return (
    <Card style={styles.card}>
      <MonthSwitcher month={month} latest={latest} onChange={onChange} />
      <View style={styles.flows}>
        <Flow icon="income" label="Gelir" kurus={incomeKurus} color="good" />
        <Flow icon="expense" label="Gider" kurus={expenseKurus} color="text" />
      </View>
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
  if (leftKurus > 0) return `Bu aydan ${formatTl(leftKurus)} kaldı.`;
  if (leftKurus === 0) return 'Bu ay gelir ile gider eşit.';
  return `Bu ay gider, gelirden ${formatTl(-leftKurus)} fazla.`;
}

interface FlowProps {
  icon: IconName;
  label: string;
  kurus: Kurus;
  color: ThemeColor;
}

function Flow({ icon, label, kurus, color }: FlowProps) {
  return (
    <ThemedView type="background" style={styles.flow}>
      <View style={styles.flowLabel}>
        <Icon name={icon} size={18} themeColor={color} />
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
      </View>
      <CountUp type="heading" kurus={kurus} themeColor={color} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  flows: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flow: {
    flex: 1,
    padding: Spacing.two + Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  flowLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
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
