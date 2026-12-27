import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import { Icon } from '@/shared/ui/icon';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { project, type Size, type View } from './camera';
import { showsTag, TAG_ASIDE, tagPoint, type Place } from './places';

/** Etiketin ortalandığı kutu; kısa adlarda kenarları boştur, dokunmayı engellemez. */
const WIDTH = 210;

interface PlaceTagProps {
  place: Place;
  name: string;
  /** Seviye ya da ilerleme. */
  detail?: string;
  /** Bulutların altındaki bölge. */
  clouded?: boolean;
  /** Ekran okuyucunun söylediği tam metin. */
  label: string;
  warning?: 'warning' | 'danger';
  view: SharedValue<View>;
  /** Karakterin önünde durduğu bina. */
  occupied: SharedValue<string | null>;
  size: Size;
  /** Etiketin genişliği yazıya göre değişir. */
  onWidth: (width: number) => void;
  onPress: () => void;
}

/** Binanın önündeki isim levhası. Ekran okuyucu ve klavye için köyün düğmesi de budur. */
export function PlaceTag({
  place,
  name,
  detail,
  clouded,
  label,
  warning,
  view,
  occupied,
  size,
  onWidth,
  onPress,
}: PlaceTagProps) {
  const theme = useTheme();
  const { id, x, y, half } = place;
  const { width, height } = size;

  const aside = useDerivedValue(() => withTiming(occupied.get() === id ? TAG_ASIDE : 0));
  const position = useAnimatedStyle(() => {
    const current = view.get();
    const { left, top } = project(tagPoint({ x, y, half }), current, { width, height });
    return {
      opacity: showsTag(place, current.zoom) ? 1 : 0,
      transform: [{ translateX: left - WIDTH / 2 }, { translateY: top - 13 + aside.get() }],
    };
  });

  return (
    <Animated.View style={[styles.anchor, position]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onLayout={({ nativeEvent }) => onWidth(nativeEvent.layout.width)}>
        <ThemedView
          type="backgroundElement"
          style={[styles.tag, { borderColor: warning ? theme[warning] : theme.border }]}>
          <ThemedText type="label" numberOfLines={1} style={styles.name}>
            {name}
          </ThemedText>
          {clouded && <Icon name="cloud" size={16} themeColor="textSecondary" />}
          {detail !== undefined && (
            <ThemedText type="label" numberOfLines={1} themeColor={warning ?? 'accent'}>
              {detail}
            </ThemedText>
          )}
        </ThemedView>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: WIDTH,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  tag: {
    maxWidth: WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderRadius: Radius.small,
  },
  name: {
    maxWidth: 124,
    flexShrink: 1,
  },
});
