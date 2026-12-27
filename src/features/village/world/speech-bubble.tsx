import { StyleSheet, View as NativeView } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { project, type GroundPoint, type Size, type View } from './camera';

const WIDTH = 236;
/** Balonun ekran kenarına ve karakterin başına uzaklığı. */
const EDGE = Spacing.two;
const GAP = 10;
const TAIL = 12;

interface SpeechBubbleProps {
  text: string;
  /** Karakterin başının üstü. Köyde değilse `null`. */
  at: SharedValue<Required<GroundPoint> | null>;
  view: SharedValue<View>;
  size: Size;
}

/** Karakterin söylediği söz. Karakter yürürken onunla gider, ekranın kenarından taşmaz. */
export function SpeechBubble({ text, at, view, size }: SpeechBubbleProps) {
  const theme = useTheme();
  const { width, height } = size;

  const box = useAnimatedStyle(() => {
    const point = at.get();
    if (!point) return { opacity: 0 };
    const { left, top } = project(point, view.get(), { width, height });
    const start = Math.min(Math.max(left - WIDTH / 2, EDGE), width - WIDTH - EDGE);
    return { opacity: 1, transform: [{ translateX: start }, { translateY: top - GAP }] };
  });
  // Balon kenarda durunca ucu yine karakteri gösterir.
  const tail = useAnimatedStyle(() => {
    const point = at.get();
    if (!point) return {};
    const { left } = project(point, view.get(), { width, height });
    const start = Math.min(Math.max(left - WIDTH / 2, EDGE), width - WIDTH - EDGE);
    const inside = Math.min(Math.max(left - start, TAIL * 1.5), WIDTH - TAIL * 1.5);
    return { transform: [{ translateX: inside - TAIL / 2 }, { rotate: '45deg' }] };
  });
  const color = { backgroundColor: theme.backgroundElement, borderColor: theme.border };

  return (
    <Animated.View style={[styles.anchor, box]}>
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(160)} style={styles.bubble}>
        <ThemedView type="backgroundElement" style={[styles.box, { borderColor: theme.border }]}>
          <ThemedText type="small" accessibilityLiveRegion="polite" style={styles.text}>
            {text}
          </ThemedText>
        </ThemedView>
        <NativeView style={styles.tailLine}>
          <Animated.View style={[styles.tail, color, tail]} />
        </NativeView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: WIDTH,
    height: 0,
    pointerEvents: 'none',
  },
  bubble: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingBottom: TAIL / 2,
  },
  box: {
    paddingHorizontal: Spacing.two + Spacing.one,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
  },
  text: {
    textAlign: 'center',
  },
  tailLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: TAIL,
  },
  tail: {
    width: TAIL,
    height: TAIL,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
});
