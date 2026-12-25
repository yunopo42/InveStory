import { Pressable, StyleSheet, View } from 'react-native';

import type { SpendingSummary } from '@/engine';
import { budgetColors, budgetText, usedPercent } from '@/shared/finance/budget-text';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { TransactionCategory } from '@/shared/types';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';
import { Thumbnail } from '@/shared/ui/thumbnail';

interface BudgetRowProps {
  category: TransactionCategory;
  summary: SpendingSummary;
  onPress: () => void;
}

export function BudgetRow({ category, summary, onPress }: BudgetRowProps) {
  const { spentKurus, budgetKurus, status } = summary;
  const { village } = useFinance();
  const name = categoryLabels[category];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Bütçeyi değiştirir"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Thumbnail picture={categoryPicture(category, village)} size={56} />
      <View style={styles.info}>
        <View style={styles.line}>
          <ThemedText type="smallBold">{name}</ThemedText>
          <ThemedText type="small">
            {budgetKurus === null
              ? formatTl(spentKurus)
              : `${formatTl(spentKurus)} / ${formatTl(budgetKurus)}`}
          </ThemedText>
        </View>
        {budgetKurus !== null && (
          <ProgressBar
            label={`${name} bütçesi`}
            percent={usedPercent(summary)}
            themeColor={budgetColors[status]}
          />
        )}
        <ThemedText type="small" themeColor={budgetColors[status]}>
          {budgetText(summary)}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  info: {
    flex: 1,
    gap: Spacing.one,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  pressed: {
    opacity: 0.6,
  },
});
