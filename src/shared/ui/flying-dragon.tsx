import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { dragonFlight } from '@/assets/images/places/manifest';

const { source, frames } = dragonFlight;

/** Kanat çırpan ejderha. Hareket azaltılmışsa kanatları açık durur. */
export function FlyingDragon({ size }: { size: number }) {
  const time = useSharedValue(0);

  useEffect(() => {
    time.set(withRepeat(withTiming(frames, { duration: 900, easing: Easing.linear }), -1));
  }, [time]);
  const strip = useAnimatedStyle(() => ({
    transform: [{ translateX: -(Math.floor(time.get()) % frames) * size }],
  }));

  return (
    <View style={[styles.window, { width: size, height: size }]}>
      <Animated.View style={[{ width: size * frames, height: size }, strip]}>
        <Image source={source} accessible={false} contentFit="fill" style={styles.fill} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
});
