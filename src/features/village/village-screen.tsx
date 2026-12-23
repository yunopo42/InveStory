import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset, Spacing } from '@/shared/theme/theme';
import type { BuildingType } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { BuildingDetail } from './building-detail';
import { useVillage } from './use-village';
import { VillageMap } from './village-map';

export function VillageScreen() {
  const { village, failed } = useVillage();
  const [selected, setSelected] = useState<BuildingType | null>(null);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Köyüm</ThemedText>
          {failed && <ThemedText>Köy yüklenemedi. Sekmeyi yeniden açmayı dene.</ThemedText>}
          {village && (
            <View style={styles.village}>
              <VillageMap village={village} selected={selected} onSelect={setSelected} />
              <BuildingDetail building={selected && village.buildings[selected]} />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    // Web'de sekme çubuğu içeriğin üstünde durur.
    paddingTop: Platform.select({ web: Spacing.six + Spacing.three, default: Spacing.three }),
    paddingBottom: BottomTabInset + Spacing.three,
  },
  village: {
    width: '100%',
    maxWidth: 560,
    gap: Spacing.three,
  },
});
