import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import type { Picture } from '@/assets/images/places/manifest';
import { Spacing } from '@/shared/theme/theme';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { LevelGems } from '@/shared/ui/level-gems';
import { Stars } from '@/shared/ui/stars';
import { ThemedText } from '@/shared/ui/themed-text';
import { Thumbnail } from '@/shared/ui/thumbnail';

import type { Stat } from './building-stats';

interface PlacePanelProps {
  title: string;
  meaning: string;
  picture?: Picture;
  level?: number;
  /** Tamamlanan hedef sayısı. */
  stars?: number;
  onClose: () => void;
  children: ReactNode;
}

/** Köyde dokunulan yerin kartı. */
export function PlacePanel({ title, meaning, picture, level, stars = 0, onClose, children }: PlacePanelProps) {
  return (
    <Animated.View key={title} entering={FadeInDown.duration(240)}>
      <Card style={styles.card} accessibilityLiveRegion="polite">
        <View style={styles.header}>
          {picture && <Thumbnail picture={picture} size={64} />}
          <View style={styles.titles}>
            <ThemedText type="heading" accessibilityRole="header">
              {title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {meaning}
            </ThemedText>
            {level !== undefined && (
              <View style={styles.levels}>
                <LevelGems level={level} />
                <Stars count={stars} />
              </View>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kartı kapat"
            onPress={onClose}
            hitSlop={8}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
            <Icon name="close" size={22} themeColor="textSecondary" />
          </Pressable>
        </View>
        {children}
      </Card>
    </Animated.View>
  );
}

export function StatRows({ stats }: { stats: readonly Stat[] }) {
  return (
    <View style={styles.stats}>
      {stats.map(({ label, value }) => (
        <View key={label} style={styles.stat}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
            {label}
          </ThemedText>
          <ThemedText type="smallBold">{value}</ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    boxShadow: '0 6px 20px rgba(8, 32, 52, 0.25)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  titles: {
    flex: 1,
  },
  levels: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.half,
    paddingVertical: Spacing.one,
  },
  close: {
    alignSelf: 'flex-start',
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  stats: {
    gap: Spacing.one,
  },
  stat: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  label: {
    flexShrink: 1,
  },
});
