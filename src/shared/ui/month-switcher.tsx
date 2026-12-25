import { Pressable, StyleSheet, View } from 'react-native';

import { addMonths } from '@/engine';
import { formatMonth } from '@/shared/format/date';
import { Radius } from '@/shared/theme/theme';
import type { MonthString } from '@/shared/types';

import { tapFeedback } from './haptics';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface MonthSwitcherProps {
  month: MonthString;
  /** Bundan sonrasına geçilemez. */
  latest: MonthString;
  onChange: (month: MonthString) => void;
}

export function MonthSwitcher({ month, latest, onChange }: MonthSwitcherProps) {
  return (
    <View style={styles.row}>
      <Arrow icon="previous" label="Önceki ay" onPress={() => onChange(addMonths(month, -1))} />
      <ThemedText type="heading" accessibilityLiveRegion="polite">
        {formatMonth(month)}
      </ThemedText>
      <Arrow
        icon="next"
        label="Sonraki ay"
        disabled={month >= latest}
        onPress={() => onChange(addMonths(month, 1))}
      />
    </View>
  );
}

interface ArrowProps {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}

function Arrow({ icon, label, disabled, onPress }: ArrowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => (disabled || pressed) && styles.faint}>
      <ThemedView type="backgroundSelected" style={styles.button}>
        <Icon name={icon} />
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small,
    borderCurve: 'continuous',
  },
  faint: {
    opacity: 0.4,
  },
});
