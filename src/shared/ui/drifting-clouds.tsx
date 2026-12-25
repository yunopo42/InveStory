import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { cloudImages } from '@/assets/images/places/manifest';

export interface CloudSpot {
  shape: 0 | 1 | 2;
  size: number;
  /** Bulutun ortasının yeri. */
  left: DimensionValue;
  top: DimensionValue;
  opacity?: number;
}

/** Bulutların usulca gidip gelmesi. Ekran arkadayken durur. */
export function useDrift(active: boolean): SharedValue<number> {
  const drift = useSharedValue(0);

  useEffect(() => {
    if (!active) return;
    drift.set(withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => drift.set(drift.get());
  }, [drift, active]);
  return drift;
}

interface DriftingCloudsProps {
  spots: readonly CloudSpot[];
  drift: SharedValue<number>;
  /** 0 yerinde, 1 ekranın dışında; ortanın solundakiler sola, sağındakiler sağa gider. */
  apart: SharedValue<number>;
  distance?: number;
  /** Bütün bulutların boy çarpanı. */
  scale?: number;
}

export function DriftingClouds({
  spots,
  drift,
  apart,
  distance = 160,
  scale = 1,
}: DriftingCloudsProps) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      {spots.map((spot, index) => (
        <Cloud
          key={index}
          spot={{ ...spot, size: spot.size * scale }}
          order={index}
          drift={drift}
          apart={apart}
          distance={distance}
        />
      ))}
    </View>
  );
}

interface CloudProps extends Omit<DriftingCloudsProps, 'spots' | 'scale'> {
  spot: CloudSpot;
  order: number;
  distance: number;
}

function Cloud({ spot: { shape, size, left, top, opacity }, order, drift, apart, distance }: CloudProps) {
  const side = parseFloat(String(left)) < 50 ? -1 : 1;
  const sway = (order % 2 === 0 ? 1 : -1) * (6 + (order % 3) * 4);
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateX: (drift.get() - 0.5) * 2 * sway + side * apart.get() * distance },
      { scale: 1 + apart.get() * 0.25 },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.cloud,
        { left, top, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, opacity },
        move,
      ]}>
      <Image source={cloudImages[shape]} accessible={false} style={styles.image} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: {
    pointerEvents: 'none',
  },
  cloud: {
    position: 'absolute',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
