import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/shared/theme/theme';
import type { Investment } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { formatTl } from './money';
import { treasureTotals } from './treasure';

export function TreasureSummary({ investments }: { investments: readonly Investment[] }) {
  const { costKurus, valueKurus, profitKurus } = treasureTotals(investments);

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.totals}>
        <Total label="Yatırılan para" value={formatTl(costKurus)} />
        <Total label="Bugünkü değer" value={formatTl(valueKurus)} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {profitText(profitKurus)}
      </ThemedText>
    </ThemedView>
  );
}

function profitText(profitKurus: number): string {
  if (profitKurus === 0) return 'Henüz kâr ya da zarar yok.';
  return `${profitKurus > 0 ? 'Kâr' : 'Zarar'}: ${formatTl(Math.abs(profitKurus))}`;
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.total}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText style={styles.value}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  total: {
    // Uzun tutar bölünmesin, sığmazsa alt satıra insin.
    flexGrow: 1,
    minWidth: 130,
  },
  value: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 700,
  },
});
