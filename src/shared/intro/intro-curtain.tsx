import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { HeadingFont, Spacing } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';
import { useTheme } from '@/shared/theme/use-theme';
import { DriftingClouds, useDrift, type CloudSpot } from '@/shared/ui/drifting-clouds';
import { FlyingDragon } from '@/shared/ui/flying-dragon';
import { ThemedText } from '@/shared/ui/themed-text';

const OPEN_MS = 1500;
/** Bulutlar telefon genişliğine göre dizildi; geniş ekranda bu orana göre büyür. */
const PHONE_WIDTH = 460;
const TITLE = "Dragon's Haven";

const BACK_CLOUDS: readonly CloudSpot[] = [
  { shape: 1, size: 300, left: '16%', top: '14%', opacity: 0.75 },
  { shape: 0, size: 340, left: '88%', top: '20%', opacity: 0.8 },
  { shape: 2, size: 240, left: '6%', top: '48%', opacity: 0.8 },
  { shape: 1, size: 260, left: '97%', top: '52%', opacity: 0.8 },
];
/** Ekranın altını dolduran bulut denizi. */
const FRONT_CLOUDS: readonly CloudSpot[] = [
  { shape: 0, size: 460, left: '8%', top: '80%' },
  { shape: 1, size: 420, left: '92%', top: '82%' },
  { shape: 2, size: 380, left: '49%', top: '88%' },
  { shape: 1, size: 460, left: '22%', top: '96%' },
  { shape: 0, size: 500, left: '76%', top: '97%' },
  { shape: 2, size: 460, left: '51%', top: '104%' },
];

interface IntroCurtainProps {
  opening: boolean;
  onSkip: () => void;
  onOpened: () => void;
}

export function IntroCurtain({ opening, onSkip, onOpened }: IntroCurtainProps) {
  const theme = useTheme();
  const night = useColorScheme() === 'dark';
  const still = useReducedMotion();
  const [scale, setScale] = useState(1);
  const drift = useDrift(true);
  const enter = useSharedValue(0);
  const open = useSharedValue(0);

  useEffect(() => {
    // Telefonun kendi açılış resmi aynı renk ve aynı ejderhadır, geçiş fark edilmez.
    SplashScreen.hideAsync().catch(() => {});
    enter.set(withDelay(150, withSpring(1, { damping: 14, stiffness: 80 })));
  }, [enter]);

  useEffect(() => {
    if (!opening) return;
    open.set(
      withTiming(1, { duration: OPEN_MS, easing: Easing.inOut(Easing.cubic) }, () => {
        scheduleOnRN(onOpened);
      })
    );
  }, [opening, open, onOpened]);

  const sky = useAnimatedStyle(() => ({ opacity: interpolate(open.get(), [0, 0.45, 1], [1, 0, 0]) }));
  const clouds = useAnimatedStyle(() => ({ opacity: interpolate(open.get(), [0, 0.7, 1], [1, 1, 0]) }));
  /** Ejderha köye doğru uçup gözden kaybolur. */
  const dragon = useAnimatedStyle(() => ({
    opacity: interpolate(open.get(), [0, 0.6, 0.75], [1, 1, 0], 'clamp'),
    transform: [
      { translateY: (drift.get() - 0.5) * 22 - open.get() * 260 },
      { scale: 1 - open.get() * 0.65 },
    ],
  }));
  const title = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get()) * interpolate(open.get(), [0, 0.3], [1, 0], 'clamp'),
    transform: [{ translateY: (1 - enter.get()) * 26 }, { scale: 0.86 + enter.get() * 0.14 }],
  }));

  return (
    <View
      onLayout={({ nativeEvent }) => setScale(Math.max(1, nativeEvent.layout.width / PHONE_WIDTH))}
      style={[StyleSheet.absoluteFill, styles.curtain, opening && styles.passing]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${TITLE} açılıyor. Geçmek için dokun.`}
        onPress={onSkip}
        style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.sky }, sky]} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.scene, night && styles.night, clouds]}>
          <DriftingClouds
            spots={BACK_CLOUDS}
            scale={Math.sqrt(scale)}
            drift={drift}
            apart={open}
            distance={still ? 0 : 520 * scale}
          />
        </Animated.View>
        <View style={styles.center}>
          <Animated.View style={[night && styles.night, dragon]}>
            <FlyingDragon size={230} />
          </Animated.View>
          <Animated.View style={[styles.words, title]}>
            <ThemedText themeColor="onSky" style={styles.title}>
              {TITLE}
            </ThemedText>
            <ThemedText themeColor="onSky">Paranı yönet, köyünü büyüt</ThemedText>
          </Animated.View>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scene, night && styles.night, clouds]}>
          <DriftingClouds
            spots={FRONT_CLOUDS}
            scale={scale * 0.8 + 0.2}
            drift={drift}
            apart={open}
            distance={still ? 0 : 640 * scale}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  curtain: {
    zIndex: 10,
    overflow: 'hidden',
  },
  /** Bulutlar ayrılırken köy artık kullanılabilir. */
  passing: {
    pointerEvents: 'none',
  },
  scene: {
    pointerEvents: 'none',
  },
  night: {
    filter: [{ brightness: 0.74 }],
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    // Yazı ile ejderha, bulut denizinin üstünde kalan göğün ortasında durur.
    paddingBottom: '38%',
    pointerEvents: 'none',
  },
  words: {
    alignItems: 'center',
    marginTop: -Spacing.three,
  },
  title: {
    fontFamily: HeadingFont,
    fontSize: 46,
    lineHeight: 60,
    textAlign: 'center',
  },
});
