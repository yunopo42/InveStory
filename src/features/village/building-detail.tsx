import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/shared/theme/theme';
import type { BuildingState } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { buildingInfo } from './building-info';

const LEVELS = [1, 2, 3, 4, 5];

export function BuildingDetail({ building }: { building: BuildingState | null }) {
  if (!building) {
    return (
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Ayrıntılarını görmek için bir binaya dokun.
        </ThemedText>
      </ThemedView>
    );
  }

  const { name, description } = buildingInfo[building.type];

  return (
    <ThemedView type="backgroundElement" style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.header}>
        <ThemedText type="smallBold">{name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {`Seviye ${building.level} / 5`}
        </ThemedText>
      </View>
      <View style={styles.levels}>
        {LEVELS.map((level) => (
          <ThemedView
            key={level}
            type="backgroundSelected"
            style={[styles.level, level <= building.level && styles.levelReached]}
          />
        ))}
      </View>
      <ThemedText type="small">{description}</ThemedText>
      {building.condition === 'neglected' && (
        <ThemedText type="small">Bu bina şu an bakımsız.</ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    // Seçim değişince harita yerinden oynamasın.
    minHeight: 124,
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  levels: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  level: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  levelReached: {
    backgroundColor: '#D6AA3C',
  },
});
