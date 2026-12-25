import { StyleSheet, View } from 'react-native';

import { ThemedView } from './themed-view';

const LEVELS = [1, 2, 3, 4, 5];

/** Binanın 5 üzerinden seviyesi. */
export function LevelGems({ level, size = 10 }: { level: number; size?: number }) {
  return (
    <View accessible accessibilityLabel={`Seviye ${level}, en çok 5`} style={styles.row}>
      {LEVELS.map((item) => (
        <ThemedView
          key={item}
          type={item <= level ? 'gold' : 'backgroundSelected'}
          style={[styles.gem, { width: size, height: size }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 4,
  },
  gem: {
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
  },
});
