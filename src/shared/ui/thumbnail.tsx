import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import type { Picture } from '@/assets/images/places/manifest';

import { ThemedView } from './themed-view';

/** Satır başındaki küçük resim. Anlamı yanındaki yazı verdiği için ekran okuyucuya kapalıdır. */
export function Thumbnail({ picture, size = 48 }: { picture: Picture; size?: number }) {
  return (
    <ThemedView
      type="backgroundSelected"
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3 }]}>
      <Image
        source={picture.source}
        accessible={false}
        contentFit="contain"
        style={{ width: size * 1.04, height: size * 1.04 }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
});
