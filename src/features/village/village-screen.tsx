import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { periodStart } from '@/engine';
import { useAvatar } from '@/shared/avatar/use-avatar';
import { VillageAvatar } from '@/shared/avatar/village-avatar';
import { useHideQuickActions } from '@/shared/entry/entry-provider';
import { useFinance } from '@/shared/finance/finance-provider';
import { useIntro } from '@/shared/intro/intro-provider';
import { PlanSheet } from '@/shared/plan/plan-sheet';
import { usePreferences, useVillageName } from '@/shared/preferences/preferences-provider';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';
import { LoadStatus } from '@/shared/ui/load-status';
import { ThemedView } from '@/shared/ui/themed-view';

import { BuildingList } from './building-list';
import { BuildingPanel } from './building-panel';
import { dragonText } from './dragon-text';
import { GoalPanel } from './goal-panel';
import { NewPeriodCard } from './new-period-card';
import { RegionPanel } from './region-panel';
import { TourCard } from './tour-card';
import { setupPlace, tourSteps } from './tour-steps';
import { VillageHeader } from './village-header';
import { VillageTags } from './village-tags';
import { WorldBoundary } from './world-boundary';
import { canRender3D } from './world/can-render';
import { buildingPlaces, placeGoals, type Place } from './world/places';
import { regionPlaces } from './world/regions';
import { VillageMap } from './world/village-map';

/** Açılan kart ekranın altını kapladığı için seçilen bina bu kadar yukarıda durur. */
const PANEL_LIFT = 120;

const ignore = () => {};

export function VillageScreen() {
  const { records, summary, village, period, startDay } = useFinance();
  const focused = useIsFocused();
  const night = useColorScheme() === 'dark';
  const still = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listWanted, setListWanted] = useState(false);
  const [mapFailed, setMapFailed] = useState(() => !canRender3D());
  const { phase, villageReady } = useIntro();
  const { preferences, update } = usePreferences();
  const villageName = useVillageName();
  const avatar = useAvatar();
  /** Profil ekranı tanıtımı `?tour=1` ile yeniden başlatır. */
  const { tour: tourAsked } = useLocalSearchParams<{ tour?: string }>();
  const [tourStep, setTourStep] = useState(0);

  const goals = useMemo(
    () => (records ? placeGoals(records.goals, records.contributions) : []),
    [records]
  );
  const failMap = useCallback(() => setMapFailed(true), []);
  const select = useCallback((place: Place | null) => setSelectedId(place?.id ?? null), []);

  const building = buildingPlaces.find(({ id }) => id === selectedId) ?? null;
  const goal = goals.find(({ id }) => id === selectedId) ?? null;
  const region = regionPlaces.find(({ id }) => id === selectedId) ?? null;
  const empty = records?.transactions.length === 0 && records.investments.length === 0;
  const touring = phase === 'done' && (tourAsked !== undefined || (empty && preferences?.tourDone === false));
  // Dönem, bütçe ve hedefler bir kez sorulur: yeni kullanıcıya tanıtımdan sonra, eski kullanıcıya açılışta.
  const planning = phase === 'done' && !touring && preferences?.planDone === false;
  const currentStart = periodStart(period, startDay);
  const renewed =
    phase === 'done' &&
    !touring &&
    preferences?.planDone === true &&
    preferences.seenPeriodStart !== currentStart;
  const selected = touring
    ? (tourSteps[tourStep] ?? { place: setupPlace }).place
    : (building ?? goal ?? region);
  const cardOpen = touring || renewed || selected !== null;
  useHideQuickActions(focused && cardOpen);

  const list = mapFailed || (listWanted && !touring);
  useEffect(() => {
    if (list) villageReady();
  }, [list, villageReady]);

  if (!records || !summary || !village) return <LoadStatus />;

  const finishTour = () => {
    setTourStep(0);
    setSelectedId(null);
    if (tourAsked !== undefined) router.setParams({ tour: undefined });
    // Yazılamazsa tanıtım bir sonraki açılışta yeniden görünür, başka zararı olmaz.
    update({ tourDone: true }).catch(() => {});
  };
  const header = (
    <VillageHeader
      villageName={villageName}
      freeKurus={summary.freeKurus}
      message={
        empty
          ? 'Hoş geldin! İlk gelirini ya da giderini ekle, köy hareketlensin.'
          : dragonText(village.dragon, records.goals)
      }
      period={period}
      startDay={startDay}
      list={list}
      onToggle={mapFailed ? undefined : () => setListWanted(!listWanted)}
    />
  );
  const close = () => setSelectedId(null);
  const panel = touring ? (
    <TourCard step={tourStep} onStep={setTourStep} onFinish={finishTour} />
  ) : renewed ? (
    <NewPeriodCard
      // Yazılamazsa kart sonraki açılışta yeniden görünür, başka zararı olmaz.
      onClose={() => update({ seenPeriodStart: currentStart }).catch(() => {})}
    />
  ) : building ? (
    <BuildingPanel building={village.buildings[building.id]} onClose={close} />
  ) : goal ? (
    <GoalPanel goal={goal.goal} onClose={close} />
  ) : region ? (
    <RegionPanel name={region.name} onClose={close} />
  ) : null;

  return (
    <ThemedView style={styles.fill}>
      {list ? (
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
          <ScrollView contentContainerStyle={styles.list}>
            {header}
            <BuildingList village={village} goals={goals} onSelect={setSelectedId} />
          </ScrollView>
        </SafeAreaView>
      ) : (
        <>
          <WorldBoundary onError={failMap}>
            <VillageMap
              village={village}
              goals={goals}
              avatar={avatar?.id ?? null}
              selected={selected}
              onSelect={touring ? ignore : select}
              active={focused}
              night={night}
              still={still}
              lift={PANEL_LIFT}
              entering={phase === 'opening'}
              onReady={villageReady}
              onError={failMap}>
              {(tags) => <VillageTags village={village} goals={goals} {...tags} />}
            </VillageMap>
          </WorldBoundary>
          {phase !== 'curtain' && (
            <SafeAreaView edges={['top', 'left', 'right']} style={styles.header}>
              <Animated.View entering={FadeInUp.duration(500).delay(700)}>{header}</Animated.View>
            </SafeAreaView>
          )}
          {!cardOpen && <VillageAvatar />}
        </>
      )}
      {panel && (
        <KeyboardAvoidingView behavior="padding" style={styles.panel}>
          {panel}
        </KeyboardAvoidingView>
      )}
      {planning && <PlanSheet first onClose={ignore} />}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    maxWidth: 440,
    padding: Spacing.two,
    pointerEvents: 'box-none',
  },
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
    paddingBottom: BottomTabInset + 320,
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: BottomTabInset,
    maxWidth: 520,
    width: '100%',
    marginHorizontal: 'auto',
    padding: Spacing.two,
    pointerEvents: 'box-none',
  },
});
