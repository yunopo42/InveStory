import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ISLAND_BUILDINGS } from '@/engine';
import { buildingInfo } from '@/shared/finance/building-info';
import { missingPlan } from '@/shared/finance/building-need';
import { pictureOf } from '@/shared/finance/pictures';
import { Radius, Spacing } from '@/shared/theme/theme';
import type { BuildingType, VillageState } from '@/shared/types';

import { LevelGems } from './level-gems';
import { Stars } from './stars';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface BuildingGridProps {
  village: VillageState;
  /** Seviyenin altındaki kısa bilgi. */
  detail?: (type: BuildingType) => string | undefined;
}

/** Açık adalardaki binaların verilen köydeki hâli ve seviyesi. Seviyesi olmayan Posta Kulesi görünmez. */
export function BuildingGrid({ village, detail }: BuildingGridProps) {
  return (
    <View style={styles.grid}>
      {village.islands.flatMap((island) => ISLAND_BUILDINGS[island]).filter((type) => type !== 'post').map((type) => {
        const state = village.buildings[type];
        const missing = missingPlan(state);
        const text = detail?.(type);
        return (
          <ThemedView key={type} type="background" style={styles.building}>
            <Image source={pictureOf(state).source} accessible={false} style={styles.picture} />
            <ThemedText type="label" style={styles.text}>
              {buildingInfo[type].name}
            </ThemedText>
            {missing ? (
              <ThemedText type="label" themeColor="textSecondary" style={styles.text}>
                {missing === 'Bütçe koy' ? 'Bütçe yok' : 'Hedef yok'}
              </ThemedText>
            ) : (
              <LevelGems level={state.level} size={8} />
            )}
            <Stars count={state.stars} />
            {text && (
              <ThemedText type="label" themeColor="textSecondary" style={styles.text}>
                {text}
              </ThemedText>
            )}
          </ThemedView>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  building: {
    flexGrow: 1,
    flexBasis: '30%',
    maxWidth: 200,
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
    paddingBottom: Spacing.two + Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  picture: {
    width: 84,
    height: 84,
  },
  text: {
    textAlign: 'center',
  },
});
