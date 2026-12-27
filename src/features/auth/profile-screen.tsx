import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatPeriod } from '@/shared/format/date';
import { PlanSheet } from '@/shared/plan/plan-sheet';
import { useVillageName } from '@/shared/preferences/preferences-provider';
import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { BuildingGrid } from '@/shared/ui/building-grid';
import { Card } from '@/shared/ui/card';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { AccountCard } from './account-card';
import { DataCard } from './data-card';
import { VillageNameForm } from './village-name-form';

export function ProfileScreen() {
  const router = useRouter();
  const { records, village, period, startDay } = useFinance();
  const name = useVillageName();
  const [naming, setNaming] = useState(false);
  const [planning, setPlanning] = useState(false);

  if (!records || !village) return <LoadStatus />;

  return (
    <SceneScreen
      title="Profil"
      hero={
        <ThemedText type="hero" themeColor="onSky">
          {name}
        </ThemedText>
      }
      note={`Kalen ${village.buildings.castle.level}. seviyede. Harcama binaların her dönem yenilenir, birikimin büyümeye devam eder.`}
      stage={[{ picture: buildingPicture('castle', village), depth: 0.1, scale: 0.92 }]}
      aside={
        <>
          <Appear order={3}>
            <AccountCard />
          </Appear>
          <Appear order={4}>
            <DataCard />
          </Appear>
          <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
            {`InveStory ${Constants.expoConfig?.version ?? ''}`}
          </ThemedText>
        </>
      }>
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
          <View>
            <ThemedText type="small" themeColor="textSecondary">
              İçinde bulunduğun dönem
            </ThemedText>
            <ThemedText type="heading">{formatPeriod(period, startDay)}</ThemedText>
          </View>
          <View style={styles.buttons}>
            <ActionButton label="Dönem ve hedefler" icon="calendar" onPress={() => setPlanning(true)} />
            <ActionButton
              label="Geçmiş dönemler"
              icon="history"
              onPress={() => router.navigate('/history')}
            />
          </View>
        </Card>
      </Appear>
      <Appear order={2}>
        <Card style={styles.collection}>
          <ThemedText type="heading">Binaların</ThemedText>
          <BuildingGrid village={village} />
        </Card>
      </Appear>
      {planning && <PlanSheet onClose={() => setPlanning(false)} />}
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
  version: {
    textAlign: 'center',
  },
});
