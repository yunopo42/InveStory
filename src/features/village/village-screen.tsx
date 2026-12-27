import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { periodStart } from '@/engine';
import { useAvatar } from '@/shared/avatar/use-avatar';
import { VillageAvatar } from '@/shared/avatar/village-avatar';
import { useHideQuickActions } from '@/shared/entry/entry-provider';
import { useFinance } from '@/shared/finance/finance-provider';
import { useIntro } from '@/shared/intro/intro-provider';
import { PlanSheet } from '@/shared/plan/plan-sheet';
import { usePreferences, useVillageName } from '@/shared/preferences/preferences-provider';
import { MaxContentWidth, Spacing } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';
import { LoadStatus } from '@/shared/ui/load-status';
import { ThemedView } from '@/shared/ui/themed-view';
import { useTabInset } from '@/shared/ui/use-layout';
import type { IslandId } from '@/shared/types';

import { BuildingList } from './building-list';
import { BuildingPanel } from './building-panel';
import { CarHintCard } from './car-hint-card';
import { dragonText, dueText } from './dragon-text';
import { GoalPanel } from './goal-panel';
import { suggestsCar } from './island-moves';
import { IslandStrip } from './island-strip';
import { NewPeriodCard } from './new-period-card';
import { RegionPanel } from './region-panel';
import { residentLines } from './resident-text';
import { TourCard } from './tour-card';
import { setupPlace, tourSteps } from './tour-steps';
import { VillageHeader } from './village-header';
import { VillageTags } from './village-tags';
import { WorldBoundary } from './world-boundary';
import { canRender3D } from './world/can-render';
import { buildingPlaces, placeGoals, type Place } from './world/places';
import { regionPlaces } from './world/regions';
import { SpeechBubble } from './world/speech-bubble';
import { VillageMap, type MapHandle } from './world/village-map';

/** Açılan kart ekranın altını kapladığı için seçilen bina bu kadar yukarıda durur. */
const PANEL_LIFT = 120;

/** Sağdaki hızlı işlem düğmesinin kapladığı yer; şerit onun soluna sığar. */
const QUICK_ACTION_SPACE = 60 + Spacing.three + Spacing.two;

/** Karakterin sözü bu kadar milisaniye ekranda kalır. */
const SPEECH_MS = 5000;

const regionOf = (island: IslandId) => regionPlaces.find((place) => place.island === island)?.id ?? null;
const ignore = () => {};

export function VillageScreen() {
  const { records, summary, village, islands, period, startDay, today } = useFinance();
  const insets = useSafeAreaInsets();
  const tabInset = useTabInset();
  const focused = useIsFocused();
  const night = useColorScheme() === 'dark';
  const still = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listWanted, setListWanted] = useState(false);
  const map = useRef<MapHandle>(null);
  /** Karakterin sıradaki sözü; `null` ise susar. */
  const [speech, setSpeech] = useState<{ index: number; text: string } | null>(null);
  const spoken = useRef(0);
  const [island, setIsland] = useState<IslandId>('home');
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

  const building =
    buildingPlaces.find(({ id, island: at }) => id === selectedId && islands.includes(at)) ?? null;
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
  const carHint =
    phase === 'done' &&
    !touring &&
    !renewed &&
    preferences?.planDone === true &&
    !preferences.carIslandHinted &&
    !islands.includes('car') &&
    suggestsCar(records?.transactions ?? [], period, startDay);
  const cardOpen = touring || renewed || carHint || selected !== null;
  useHideQuickActions(focused && cardOpen);

  useEffect(() => {
    if (!speech) return;
    const timer = setTimeout(() => setSpeech(null), SPEECH_MS);
    return () => clearTimeout(timer);
  }, [speech]);
  const freeKurus = summary?.freeKurus ?? 0;
  const speak = useCallback(() => {
    if (!records) return;
    const { transactions, drafts } = records;
    const lines = residentLines({ transactions, drafts: drafts.length, freeKurus, period, startDay, today });
    const index = spoken.current;
    spoken.current += 1;
    setSpeech({ index, text: lines[index % lines.length] });
  }, [records, freeKurus, period, startDay, today]);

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
          : (dueText(records.payments, today) ?? dragonText(village.dragon, records.goals))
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
  ) : carHint ? (
    <CarHintCard
      onShow={() => {
        setSelectedId(regionOf('car'));
        update({ carIslandHinted: true }).catch(() => {});
      }}
      onClose={() => update({ carIslandHinted: true }).catch(() => {})}
    />
  ) : building ? (
    <BuildingPanel building={village.buildings[building.id]} onClose={close} />
  ) : goal ? (
    <GoalPanel goal={goal.goal} onClose={close} />
  ) : region ? (
    <RegionPanel region={region} onClose={close} />
  ) : null;

  return (
    <ThemedView style={styles.fill}>
      {list ? (
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
          <ScrollView contentContainerStyle={[styles.list, { paddingBottom: tabInset + 320 }]}>
            {header}
            <BuildingList
              village={village}
              goals={goals}
              drafts={records.drafts.length}
              onSelect={setSelectedId}
            />
          </ScrollView>
        </SafeAreaView>
      ) : (
        <>
          <WorldBoundary onError={failMap}>
            <VillageMap
              ref={map}
              village={village}
              goals={goals}
              avatar={avatar?.id ?? null}
              selected={selected}
              onSelect={touring ? ignore : select}
              onResident={speak}
              onIsland={setIsland}
              active={focused}
              night={night}
              still={still}
              lift={PANEL_LIFT}
              entering={phase === 'opening'}
              onReady={villageReady}
              onError={failMap}>
              {(tags) => (
                <>
                  <VillageTags village={village} goals={goals} drafts={records.drafts.length} {...tags} />
                  {speech && (
                    <SpeechBubble
                      key={speech.index}
                      text={speech.text}
                      at={tags.resident}
                      view={tags.view}
                      size={tags.size}
                    />
                  )}
                </>
              )}
            </VillageMap>
          </WorldBoundary>
          {phase !== 'curtain' && (
            <SafeAreaView edges={['top', 'left', 'right']} style={styles.header}>
              <Animated.View entering={FadeInUp.duration(500).delay(700)}>{header}</Animated.View>
            </SafeAreaView>
          )}
          {!cardOpen && <VillageAvatar />}
          {!cardOpen && phase === 'done' && (
            <View style={[styles.strip, { bottom: tabInset + insets.bottom + Spacing.two }]}>
              <IslandStrip
                islands={islands}
                current={island}
                onSelect={(next) => map.current?.goTo(next)}
                onDetails={(next) => setSelectedId(regionOf(next))}
              />
            </View>
          )}
        </>
      )}
      {panel && (
        <KeyboardAvoidingView behavior="padding" style={[styles.panel, { bottom: tabInset }]}>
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
  },
  strip: {
    position: 'absolute',
    left: Spacing.two,
    right: QUICK_ACTION_SPACE,
    pointerEvents: 'box-none',
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    maxWidth: 520,
    width: '100%',
    marginHorizontal: 'auto',
    padding: Spacing.two,
    pointerEvents: 'box-none',
  },
});
