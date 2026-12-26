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

import { AVATAR_RATIO, avatarSheet, type Avatar } from '@/assets/images/avatars/manifest';

const { frames, columns, rows } = avatarSheet;

interface AnimatedAvatarProps {
  avatar: Avatar;
  /** 4'ün katı olmalı, yoksa kareler birbirine taşar. */
  height: number;
}

/** Hareket eden karakter. Hareket azaltılmışsa ilk karede durur. */
export function AnimatedAvatar({ avatar, height }: AnimatedAvatarProps) {
  const width = height * AVATAR_RATIO;
  const time = useSharedValue(0);

  useEffect(() => {
    time.set(0);
    time.set(withRepeat(withTiming(frames, { duration: avatar.duration, easing: Easing.linear }), -1));
  }, [time, avatar.duration]);
  const sheet = useAnimatedStyle(() => {
    const frame = Math.floor(time.get()) % frames;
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
        <Image source={avatar.sheet} accessible={false} contentFit="fill" style={styles.fill} />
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
