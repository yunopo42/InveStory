import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ThemeColor } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

import { ThemedView } from './themed-view';

interface ProgressBarProps {
  /** Ekran okuyucunun söylediği ad, örneğin "Market bütçesi". */
  label: string;
  /** 0 ile 100 arası; dışındaysa kırpılır. */
  percent: number;
  themeColor?: ThemeColor;
}

export function ProgressBar({ label, percent, themeColor = 'primary' }: ProgressBarProps) {
  const theme = useTheme();
  const value = Math.round(Math.min(100, Math.max(0, percent)));
  const shown = useSharedValue(0);

  useEffect(() => {
    shown.set(withTiming(value, { duration: 700 }));
  }, [shown, value]);
  const fill = useAnimatedStyle(() => ({ width: `${shown.get()}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: value }}>
      <ThemedView type="backgroundSelected" style={styles.track}>
        {value > 0 && (
          <Animated.View style={[styles.fill, { backgroundColor: theme[themeColor] }, fill]}>
            <View style={styles.shine} />
          </Animated.View>
        )}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    // Çok küçük yüzdeler de görünsün.
    minWidth: 10,
    borderRadius: 7,
  },
  shine: {
    height: 3,
    marginTop: 3,
    marginHorizontal: 6,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
});
