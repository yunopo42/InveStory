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

import type { Frames } from '@/assets/images/places/manifest';

interface FrameLoopProps {
  /** Karelerin hepsi tek resimde, soldan sağa ve yukarıdan aşağıya. */
  source: number;
  frames: Frames;
  /** Tek karenin ekrandaki boyu. */
  width: number;
  height: number;
}

/** Tek resimdeki kareleri sırayla gösterir. Hareket azaltılmışsa ilk karede durur. */
export function FrameLoop({ source, frames, width, height }: FrameLoopProps) {
  const { count, columns, rows, duration } = frames;
  const time = useSharedValue(0);

  useEffect(() => {
    time.set(0);
    time.set(withRepeat(withTiming(count, { duration, easing: Easing.linear }), -1));
  }, [time, count, duration]);
  const sheet = useAnimatedStyle(() => {
    const frame = Math.floor(time.get()) % count;
    return {
      transform: [
        { translateX: -(frame % columns) * width },
        { translateY: -Math.floor(frame / columns) * height },
      ],
    };
  });

  return (
    <View style={[styles.window, { width, height }]}>
      <Animated.View style={[{ width: width * columns, height: height * rows }, sheet]}>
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
