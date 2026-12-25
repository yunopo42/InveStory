import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildingPictures } from '@/assets/images/places/manifest';
import { buildingInfo } from '@/shared/finance/building-info';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { useVillageName } from '@/shared/preferences/preferences-provider';
import { Radius, Spacing } from '@/shared/theme/theme';
import type { BuildingType } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { LevelGems } from '@/shared/ui/level-gems';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { DataCard } from './data-card';
import { VillageNameForm } from './village-name-form';

const types = Object.keys(buildingInfo) as BuildingType[];
const MAX_LEVELS = types.length * 5;

export function ProfileScreen() {
  const router = useRouter();
  const { records, village } = useFinance();
  const name = useVillageName();
  const [naming, setNaming] = useState(false);

  if (!records || !village) return <LoadStatus />;

  const levels = types.reduce((sum, type) => sum + village.buildings[type].level, 0);

  return (
    <SceneScreen
      title="Profil"
      hero={
        <ThemedText type="hero" themeColor="onSky">
          {name}
        </ThemedText>
      }
      note={`11 binada toplam ${levels} / ${MAX_LEVELS} seviye. Kazandığın seviye geri düşmez.`}
      stage={[{ picture: buildingPicture('castle', village), depth: 0.1, scale: 0.92 }]}>
      <Appear order={0}>
        <View style={styles.buttons}>
          <ActionButton label="Adını değiştir" icon="edit" onPress={() => setNaming(true)} />
          <ActionButton
            label="Tanıtımı izle"
            icon="play"
            onPress={() => router.navigate('/?tour=1')}
          />
        </View>
      </Appear>
      <Appear order={1}>
        <Card style={styles.collection}>
          <ThemedText type="heading">Binaların</ThemedText>
          <View style={styles.grid}>
            {types.map((type) => {
              const { level } = village.buildings[type];
              return (
                <ThemedView key={type} type="background" style={styles.building}>
                  <Image
                    source={buildingPictures[type][level - 1].source}
                    accessible={false}
                    style={styles.picture}
                  />
                  <ThemedText type="label" style={styles.name}>
                    {buildingInfo[type].name}
                  </ThemedText>
                  <LevelGems level={level} size={8} />
                </ThemedView>
              );
            })}
          </View>
        </Card>
      </Appear>
      <Appear order={2}>
        <DataCard />
      </Appear>
      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        {`Dragon's Haven ${Constants.expoConfig?.version ?? ''}\nHesap açma ve cihazlar arası eşitleme henüz yok.`}
      </ThemedText>
      {naming && <VillageNameForm onClose={() => setNaming(false)} />}
    </SceneScreen>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  collection: {
    gap: Spacing.three,
  },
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
  name: {
    textAlign: 'center',
  },
  version: {
    textAlign: 'center',
  },
});
