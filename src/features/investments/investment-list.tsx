import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/shared/theme/theme';
import type { Investment } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { formatDate } from './date';
import { kindLabels } from './kind-info';
import { formatTl } from './money';
import { newestFirst } from './treasure';

interface InvestmentListProps {
  investments: readonly Investment[];
  onSelect: (investment: Investment) => void;
}

export function InvestmentList({ investments, onSelect }: InvestmentListProps) {
  return (
    <View style={styles.list}>
      <ThemedText type="small" themeColor="textSecondary">
        Düzenlemek ya da silmek için bir yatırıma dokun.
      </ThemedText>
      {newestFirst(investments).map((investment) => (
        <Pressable
          key={investment.id}
          accessibilityRole="button"
          onPress={() => onSelect(investment)}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundElement" style={styles.row}>
            <View style={styles.name}>
              <ThemedText type="smallBold">{investment.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {`${kindLabels[investment.kind]} · ${formatDate(investment.purchasedAt)}`}
              </ThemedText>
            </View>
            <View style={styles.amounts}>
              <ThemedText type="smallBold">{formatTl(investment.currentValueKurus)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {`Ödenen ${formatTl(investment.costKurus)}`}
              </ThemedText>
            </View>
          </ThemedView>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  name: {
    flexShrink: 1,
  },
  amounts: {
    alignItems: 'flex-end',
  },
  pressed: {
    opacity: 0.7,
  },
});
