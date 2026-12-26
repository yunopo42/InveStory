import { Pressable, StyleSheet, View } from 'react-native';

import { addPeriods } from '@/engine';
import { formatPeriod } from '@/shared/format/date';
import { Radius } from '@/shared/theme/theme';
import type { PeriodKey } from '@/shared/types';

import { tapFeedback } from './haptics';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface PeriodSwitcherProps {
  period: PeriodKey;
  startDay: number;
  /** Bundan öncesine geçilemez. */
  earliest?: PeriodKey;
  /** Bundan sonrasına geçilemez. */
  latest: PeriodKey;
  onChange: (period: PeriodKey) => void;
}

export function PeriodSwitcher({ period, startDay, earliest, latest, onChange }: PeriodSwitcherProps) {
  return (
    <View style={styles.row}>
      <Arrow
        icon="previous"
        label="Önceki dönem"
        disabled={earliest !== undefined && period <= earliest}
        onPress={() => onChange(addPeriods(period, -1))}
      />
      <ThemedText type="heading" accessibilityLiveRegion="polite" style={styles.name}>
        {formatPeriod(period, startDay)}
      </ThemedText>
      <Arrow
        icon="next"
        label="Sonraki dönem"
        disabled={period >= latest}
        onPress={() => onChange(addPeriods(period, 1))}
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
  name: {
    flexShrink: 1,
    textAlign: 'center',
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
