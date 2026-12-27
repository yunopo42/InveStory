import { useIsFocused } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATAR_BUTTON_SIZE, AvatarButton } from '@/shared/avatar/avatar-button';
import { MaxColumnsWidth, MaxContentWidth, Radius, Spacing } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';
import { useTheme } from '@/shared/theme/use-theme';

import { DriftingClouds, useDrift, type CloudSpot } from './drifting-clouds';
import { Icon } from './icon';
import { IsleStage, type StageItem } from './isle-stage';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';
import { useContentWidth, useTabInset } from './use-layout';

/** Hızlı işlem düğmesi son satırın üstünü kapatmasın. */
const QUICK_ACTION_SPACE = 88;
/** Bu genişlikten sonra yazı ile ada yan yana durur. */
const WIDE = 720;

const FAR_CLOUDS: readonly CloudSpot[] = [
  { shape: 1, size: 150, left: '4%', top: '44%', opacity: 0.85 },
  { shape: 2, size: 110, left: '88%', top: '22%', opacity: 0.8 },
  { shape: 0, size: 170, left: '97%', top: '58%', opacity: 0.9 },
];
/** Adanın altını saran, içeriğin arasından yükseldiği bulutlar. */
const NEAR_CLOUDS: readonly CloudSpot[] = [
  { shape: 0, size: 280, left: '6%', top: '93%' },
  { shape: 2, size: 220, left: '94%', top: '94%' },
  { shape: 1, size: 240, left: '34%', top: '99%' },
  { shape: 0, size: 250, left: '68%', top: '100%' },
];

interface SceneScreenProps {
  title: string;
  /** Başlığın altındaki büyük bilgi, çoğunlukla ekranın ana tutarı. */
  hero?: ReactNode;
  note?: string;
  /** Sekme olmayan sayfalarda geri düğmesi. */
  onBack?: () => void;
  /** Değişince sayfa başa döner; aynı ekranda başka bir kayda geçmek için. */
  subject?: string;
  /** Adanın üstündeki yapılar. */
  stage: readonly StageItem[];
  children: ReactNode;
  /** Geniş ekranda sağdaki sütun. Dar ekranda içeriğin altına, `asideFirst` ise üstüne gelir. */
  aside?: ReactNode;
  asideFirst?: boolean;
}

/** Köy dışındaki sekmelerin ortak düzeni: üstte yüzen adalı gökyüzü, altında bulutlardan çıkan içerik. */
export function SceneScreen({
  title,
  hero,
  note,
  onBack,
  subject,
  stage,
  children,
  aside,
  asideFirst = false,
}: SceneScreenProps) {
  const theme = useTheme();
  const night = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  // Geri düğmesi olan sayfa sekmelerin üstüne açılır, yanında menü yoktur.
  const { width, columns } = useContentWidth(onBack !== undefined);
  const tabInset = useTabInset();
  const focused = useIsFocused();
  const wide = width >= WIDE;
  const twoColumns = columns && Boolean(aside);
  const maxWidth = twoColumns ? MaxColumnsWidth : MaxContentWidth;
  const drift = useDrift(focused);
  const enter = useSharedValue(0);
  const apart = useSharedValue(1);
  const scroll = useSharedValue(0);
  const scroller = useRef<Animated.ScrollView>(null);

  useEffect(() => {
    if (subject !== undefined) scroller.current?.scrollTo({ y: 0, animated: true });
  }, [subject]);

  useEffect(() => {
    if (!focused) return;
    // Sekmeye her gelişte ada yeniden yükselir, bulutlar iki yandan kapanır.
    enter.set(0);
    apart.set(1);
    enter.set(withSpring(1, { damping: 15, stiffness: 90 }));
    apart.set(withSpring(0, { damping: 20, stiffness: 60 }));
  }, [focused, enter, apart]);

  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scroll.set(contentOffset.y));
  const texts = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, 1 - scroll.get() / 220)),
    transform: [{ translateY: Math.max(0, scroll.get()) * 0.35 }],
  }));
  const isle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get() * 2),
    transform: [
      { translateY: (1 - enter.get()) * 90 + (drift.get() - 0.5) * 7 + Math.max(0, scroll.get()) * 0.2 },
    ],
  }));

  return (
    <ThemedView style={styles.fill}>
      <Animated.ScrollView
        ref={scroller}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}>
        <ThemedView type="sky" style={[styles.sky, { paddingTop: insets.top + Spacing.three }]}>
          {/* Yukarı çekince göğün devamı görünür. */}
          <ThemedView type="sky" style={styles.beyond} />
          <View style={[StyleSheet.absoluteFill, styles.scenery, night && styles.night]}>
            <DriftingClouds spots={FAR_CLOUDS} drift={drift} apart={apart} />
          </View>
          <View style={[styles.head, { maxWidth }, wide && styles.wideHead]}>
            <Animated.View style={[styles.texts, wide && styles.wideTexts, texts]}>
              <View style={[styles.title, styles.besideAvatar]}>
                {onBack && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Geri"
                    onPress={onBack}
                    style={({ pressed }) => pressed && styles.pressed}>
                    <ThemedView type="backgroundElement" style={styles.back}>
                      <Icon name="previous" />
                    </ThemedView>
                  </Pressable>
                )}
                <ThemedText
                  type="title"
                  accessibilityRole="header"
                  themeColor="onSky"
                  style={styles.titleText}>
                  {title}
                </ThemedText>
              </View>
              {hero}
              {note && (
                <ThemedText type="small" themeColor="onSky">
                  {note}
                </ThemedText>
              )}
            </Animated.View>
            <Animated.View style={[styles.isle, wide && styles.wideIsle, night && styles.night, isle]}>
              <IsleStage items={stage} width={Math.min(width * 0.8, 320)} enter={enter} />
            </Animated.View>
          </View>
          <View style={[StyleSheet.absoluteFill, styles.scenery, night && styles.night]}>
            <DriftingClouds spots={NEAR_CLOUDS} drift={drift} apart={apart} distance={80} />
          </View>
          <View style={[styles.avatar, { top: insets.top + Spacing.one }]}>
            <AvatarButton />
          </View>
        </ThemedView>
        <ThemedView style={[styles.sheet, { paddingBottom: tabInset + QUICK_ACTION_SPACE }]}>
          {twoColumns ? (
            <View style={[styles.columns, { maxWidth }]}>
              <View style={[styles.column, styles.main]}>{children}</View>
              <View style={[styles.column, styles.aside]}>{aside}</View>
            </View>
          ) : (
            <View style={[styles.column, { maxWidth }]}>
              {asideFirst && aside}
              {children}
              {!asideFirst && aside}
            </View>
          )}
        </ThemedView>
      </Animated.ScrollView>
      {/* Kayan içerik saatin ve pilin altına girmesin. */}
      <View style={[styles.statusBar, { height: insets.top, backgroundColor: theme.sky }]} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  sky: {
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Radius.large + Spacing.four,
    overflow: 'visible',
  },
  beyond: {
    position: 'absolute',
    top: -800,
    left: 0,
    right: 0,
    height: 800,
  },
  scenery: {
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  night: {
    filter: [{ brightness: 0.74 }],
  },
  head: {
    width: '100%',
    alignItems: 'center',
  },
  wideHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  texts: {
    alignSelf: 'stretch',
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  titleText: {
    flexShrink: 1,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  pressed: {
    opacity: 0.6,
  },
  wideTexts: {
    flex: 1,
    alignSelf: 'center',
  },
  avatar: {
    position: 'absolute',
    right: Spacing.three,
  },
  besideAvatar: {
    paddingRight: AVATAR_BUTTON_SIZE + Spacing.two,
  },
  isle: {
    marginTop: -Spacing.two,
    pointerEvents: 'none',
  },
  wideIsle: {
    marginTop: 0,
  },
  sheet: {
    flexGrow: 1,
    alignItems: 'center',
    marginTop: -Radius.large,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    borderCurve: 'continuous',
  },
  column: {
    width: '100%',
    gap: Spacing.three,
  },
  columns: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.four,
  },
  main: {
    flex: 3,
  },
  aside: {
    flex: 2,
  },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
