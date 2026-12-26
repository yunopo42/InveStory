import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/shared/theme/theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/** Binanın tamamladığı hedefler. Hiç yoksa yer kaplamaz. */
export function Stars({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <View accessible accessibilityLabel={`${count} hedef tamamlandı`} style={styles.row}>
      <Icon name="star" size={16} themeColor="gold" />
      <ThemedText type="smallBold">{count}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
  },
});
