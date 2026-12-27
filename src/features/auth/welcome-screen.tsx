import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildingPictures, goalPictures, pilePictures, type Picture } from '@/assets/images/places/manifest';
import { useAccount } from '@/shared/account/account-provider';
import { HeadingFont, Radius, Spacing } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';
import { DriftingClouds, useDrift, type CloudSpot } from '@/shared/ui/drifting-clouds';
import { IsleStage, type StageItem } from '@/shared/ui/isle-stage';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { SignInCard } from './sign-in-card';

/** Bu genişlikten sonra tanıtım ile form yan yana durur. */
const WIDE = 900;

const CLOUDS: readonly CloudSpot[] = [
  { shape: 1, size: 260, left: '6%', top: '12%', opacity: 0.8 },
  { shape: 2, size: 210, left: '95%', top: '9%', opacity: 0.85 },
  { shape: 0, size: 340, left: '2%', top: '58%', opacity: 0.85 },
  { shape: 1, size: 300, left: '99%', top: '52%', opacity: 0.85 },
  { shape: 0, size: 480, left: '14%', top: '98%' },
  { shape: 2, size: 420, left: '52%', top: '102%' },
  { shape: 1, size: 500, left: '88%', top: '98%' },
];

/** Uygulamanın ne yaptığını gösteren küçük köy. */
const STAGE: readonly StageItem[] = [
  { picture: buildingPictures.castle[4], depth: 0.55, scale: 0.74 },
  { picture: buildingPictures.market[4], right: -1.55, depth: -0.75, scale: 0.5 },
  { picture: goalPictures.ship[goalPictures.ship.length - 1], right: 1.6, depth: -0.75, scale: 0.5 },
];

const PROMISES: readonly { picture: Picture; title: string; text: string }[] = [
  {
    picture: buildingPictures.market[4],
    title: 'Harcaman köyde görünür',
    text: 'Bütçeni aştıkça bina yıpranır, her dönem yenilenir.',
  },
  {
    picture: pilePictures.gold,
    title: 'Birikimin büyür',
    text: 'Yatırımların ejderhanın hazinesine dönüşür.',
  },
  {
    picture: buildingPictures.post[4],
    title: 'Yazmayı unutsan da olur',
    text: 'Ekstreni okur, eksikleri bulur, sana sorar.',
  },
];

/** Uygulamanın kapısı: giriş, hesap açma ya da hesapsız devam etme. */
export function WelcomeScreen() {
  const { stage } = useAccount();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const night = useColorScheme() === 'dark';
  const drift = useDrift(true);
  const apart = useSharedValue(1);
  const enter = useSharedValue(0);
  // Sayfa önce sunucuda çizilir; ekranın genişliği orada bilinmez, yerleşim tarayıcıda oturur.
  const [mounted, setMounted] = useState(false);
  const wide = mounted && width >= WIDE;

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Yalnızca ilk çizimden sonra bir kez.
    setMounted(true);
    enter.set(withSpring(1, { damping: 15, stiffness: 90 }));
    apart.set(withSpring(0, { damping: 20, stiffness: 60 }));
  }, [enter, apart]);

  const rise = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get() * 2),
    transform: [{ translateY: (1 - enter.get()) * 40 + (drift.get() - 0.5) * 8 }],
  }));

  const stageWidth = wide ? Math.min(width * 0.4, height * 0.55, 480) : Math.min(width * 0.66, height * 0.32, 280);

  return (
    <ThemedView type="sky" style={styles.fill}>
      <View style={[StyleSheet.absoluteFill, styles.scenery, night && styles.night]}>
        <DriftingClouds spots={CLOUDS} drift={drift} apart={apart} scale={wide ? 1.35 : 0.8} distance={220} />
      </View>
      {mounted && (
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              { paddingTop: insets.top + Spacing.four, paddingBottom: insets.bottom + Spacing.four },
            ]}>
            <View style={[styles.columns, wide && styles.wideColumns]}>
              <View style={[styles.story, wide && styles.wideStory]}>
                <Animated.View style={[styles.isle, night && styles.night, rise]}>
                  <IsleStage items={STAGE} width={stageWidth} enter={enter} />
                </Animated.View>
                <ThemedText
                  accessibilityRole="header"
                  themeColor="onSky"
                  style={[styles.brand, wide && styles.wideBrand]}>
                  InveStory
                </ThemedText>
                <ThemedText themeColor="onSky" type={wide ? 'heading' : 'default'} style={styles.motto}>
                  Paranı yönet, köyünü büyüt
                </ThemedText>
                {wide && (
                  <View style={styles.promises}>
                    {PROMISES.map(({ picture, title, text }) => (
                      <ThemedView key={title} type="backgroundElement" style={styles.promise}>
                        <Image source={picture.source} accessible={false} style={styles.picture} />
                        <View style={styles.fill}>
                          <ThemedText type="smallBold">{title}</ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">
                            {text}
                          </ThemedText>
                        </View>
                      </ThemedView>
                    ))}
                  </View>
                )}
              </View>
              <View style={styles.form}>{stage !== 'loading' && <SignInCard />}</View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  scenery: {
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  night: {
    filter: [{ brightness: 0.74 }],
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  columns: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.three,
  },
  wideColumns: {
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.six,
  },
  story: {
    alignItems: 'center',
  },
  wideStory: {
    flex: 1,
    alignItems: 'flex-start',
  },
  isle: {
    alignSelf: 'center',
    pointerEvents: 'none',
  },
  brand: {
    fontFamily: HeadingFont,
    fontSize: 44,
    lineHeight: 54,
  },
  wideBrand: {
    fontSize: 72,
    lineHeight: 84,
  },
  motto: {
    marginTop: -Spacing.one,
  },
  promises: {
    alignSelf: 'stretch',
    marginTop: Spacing.four,
    gap: Spacing.two,
  },
  promise: {
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  picture: {
    width: 48,
    height: 48,
  },
  form: {
    width: '100%',
    maxWidth: 420,
  },
});
