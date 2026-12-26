import { StyleSheet, View } from 'react-native';

import type { PeriodFlow } from '@/engine';
import { Radius, Spacing, type ThemeColor } from '@/shared/theme/theme';
import type { Kurus } from '@/shared/types';

import { CountUp } from './count-up';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

/** Dönemin geliri ve gideri yan yana. */
export function FlowTiles({ incomeKurus, expenseKurus }: PeriodFlow) {
  return (
    <View style={styles.flows}>
      <Flow icon="income" label="Gelir" kurus={incomeKurus} color="good" />
      <Flow icon="expense" label="Gider" kurus={expenseKurus} color="text" />
    </View>
  );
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
      <View style={styles.label}>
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
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
