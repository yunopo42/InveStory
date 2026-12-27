import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { isleBase, type Picture } from '@/assets/images/places/manifest';

import { FrameLoop } from './frame-loop';

export interface StageItem {
  picture: Picture;
  /** Adanın ortasından sağa ve arkaya uzaklık, köydeki birimle. Ada 2,7 birim yarıçapındadır. */
  right?: number;
  depth?: number;
  scale?: number;
}

/** Kamera yandan 30 derece yukarıdan bakar: derinlik ekranda yarıya iner. */
const DEPTH_ON_SCREEN = 0.5;
/** Adanın resminde kayalığın bittiği yer. */
const BASE_BOTTOM = 0.66;

interface IsleStageProps {
  items: readonly StageItem[];
  width: number;
  /** 0 gizli, 1 yerinde; yaylandığı için 1'i biraz geçebilir. */
  enter: SharedValue<number>;
}

/** Bulutların arasında yüzen ada ve üstündeki yapılar. Süstür; bilgiyi ekrandaki yazılar verir. */
export function IsleStage({ items, width, enter }: IsleStageProps) {
  const unit = width / isleBase.span;
  const groundInBase = width * isleBase.ground;
  const boxes = items
    .map(({ picture, right = 0, depth = 0, scale = 1 }) => {
      // Hareketli resimde kareler birbirine taşmasın diye boy tam sayıdır.
      const exact = picture.span * scale * unit;
      const size = picture.frames ? Math.round(exact) : exact;
      return {
        picture,
        depth,
        size,
        left: width / 2 + right * unit - size / 2,
        /** Ada zemininin ortasına göre üst kenar. */
        top: -depth * DEPTH_ON_SCREEN * unit - size * picture.ground,
      };
    })
    .sort((a, b) => b.depth - a.depth);
  // Yüksek yapı adanın resminin üstüne taşar; sahne o kadar uzar.
  const ground = Math.max(groundInBase * 0.75, ...boxes.map(({ top }) => -top * 0.94));

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width, height: ground - groundInBase + width * BASE_BOTTOM }}>
      <Image
        source={isleBase.source}
        accessible={false}
        style={[styles.image, { width, height: width, top: ground - groundInBase }]}
      />
      {boxes.map(({ picture, size, left, top }, index) => (
        <StagePiece
          key={index}
          picture={picture}
          order={index}
          enter={enter}
          box={{ left, top: ground + top, width: size, height: size }}
        />
      ))}
    </View>
  );
}

interface StagePieceProps {
  picture: Picture;
  order: number;
  enter: SharedValue<number>;
  box: { left: number; top: number; width: number; height: number };
}

/** Yapılar ada yerine gelirken arkadan öne, zeminden büyüyerek belirir. */
function StagePiece({ picture, order, enter, box }: StagePieceProps) {
  const { ground, frames } = picture;
  const { height } = box;
  const grow = useAnimatedStyle(() => {
    const start = Math.min(0.25 + order * 0.08, 0.6);
    const scale = interpolate(enter.get(), [0, start, 1], [0, 0, 1]);
    return { transform: [{ translateY: (1 - scale) * height * (ground - 0.5) }, { scale }] };
  });

  return (
    <Animated.View style={[styles.image, box, grow]}>
      {frames ? (
        <FrameLoop source={picture.source} frames={frames} width={box.width} height={height} />
      ) : (
        <Image source={picture.source} accessible={false} style={styles.fill} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  image: {
    position: 'absolute',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
});
