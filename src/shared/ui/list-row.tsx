import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Picture } from '@/assets/images/places/manifest';
import { Spacing } from '@/shared/theme/theme';

import { ThemedText } from './themed-text';
import { Thumbnail } from './thumbnail';

interface ListRowProps {
  title: string;
  detail?: string;
  picture?: Picture;
  /** Satırın sağı, çoğunlukla tutar. */
  trailing: ReactNode;
  onPress: () => void;
}

/** Dokununca açılan kayıt satırı. */
export function ListRow({ title, detail, picture, trailing, onPress }: ListRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {picture && <Thumbnail picture={picture} />}
      <View style={styles.text}>
        <ThemedText type="smallBold">{title}</ThemedText>
        {detail && (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        )}
      </View>
      <View style={styles.trailing}>{trailing}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  text: {
    flex: 1,
  },
  trailing: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  pressed: {
    opacity: 0.6,
  },
});
