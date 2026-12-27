import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { islandNames } from '@/shared/finance/building-info';
import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import type { IslandId, OptionalIslandId } from '@/shared/types';
import { tapFeedback } from '@/shared/ui/haptics';
import { Icon } from '@/shared/ui/icon';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

/** Kaydırma durunca bu kadar milisaniye sonra ortadaki ada seçilir. */
const SETTLE = 110;
/** En dar düğmenin yarısı; baştaki ve sondaki ada da ortaya gelebilsin. */
const EDGE = 44;
const GAP = Spacing.one;
const BORDER = 1;

interface IslandStripProps {
  /** Açık adalar, geçiş sırasıyla. */
  islands: readonly IslandId[];
  /** Kameranın baktığı ada. */
  current: IslandId;
  onSelect: (island: IslandId) => void;
  /** Kapatılabilen adaya bakarken adının yanındaki düğme. */
  onDetails: (island: OptionalIslandId) => void;
}

/** Açık adaların adları. Kaydırınca ortaya gelen, dokununca dokunulan adaya geçilir. */
export function IslandStrip({ islands, current, onSelect, onDetails }: IslandStripProps) {
  const theme = useTheme();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const settling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Şeridin kendiliğinden kaydığı yer. Parmak ya da tekerlek araya girince boşalır. */
  const aim = useRef<number | null>(null);
  const [width, setWidth] = useState(0);
  const [widths, setWidths] = useState<Partial<Record<IslandId, number>>>({});
  const known = islands.every((island) => widths[island] !== undefined);
  /** Bütün adların toplam eni, kenarlarıyla. */
  const total = islands.reduce<number>((sum, island) => sum + (widths[island] ?? 0) + GAP, GAP) + BORDER * 2;
  // Hepsi sığıyorsa kaydırmaya gerek yok, şerit adların eni kadar olur.
  const fits = known && total <= width;
  const edge = fits ? GAP : Math.max(0, width / 2 - EDGE);
  // Yer değişince ölçüm haber vermeyebilir, bu yüzden ortalar genişliklerden hesaplanır.
  const middles = new Map<IslandId, number>();
  let left = edge;
  for (const island of islands) {
    const own = widths[island] ?? 0;
    middles.set(island, left + own / 2);
    left += own + GAP;
  }
  const middle = widths[current] ? middles.get(current) : undefined;

  useEffect(() => {
    if (width === 0 || middle === undefined || fits) return;
    const x = Math.max(0, middle - width / 2);
    aim.current = x;
    scroller.current?.scrollTo({ x, animated: true });
  }, [current, middle, width, fits]);
  useEffect(() => () => clearTimeout(settling.current), []);

  const settle = (offset: number) => {
    clearTimeout(settling.current);
    if (aim.current !== null) {
      if (Math.abs(offset - aim.current) < 1) aim.current = null;
      return;
    }
    settling.current = setTimeout(() => {
      const gap = (island: IslandId) => Math.abs((middles.get(island) ?? Infinity) - offset - width / 2);
      const nearest = islands.reduce((best, next) => (gap(next) < gap(best) ? next : best));
      if (nearest !== current) onSelect(nearest);
      else if (middle !== undefined) scroller.current?.scrollTo({ x: middle - width / 2, animated: true });
    }, SETTLE);
  };

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={styles.place}>
      <ScrollView
        ref={scroller}
        horizontal
        accessibilityRole="tablist"
        accessibilityLabel="Adalar"
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!fits}
        style={[
          styles.strip,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          fits && { width: total },
        ]}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScrollBeginDrag={() => (aim.current = null)}
        onScroll={({ nativeEvent }) => settle(nativeEvent.contentOffset.x)}
        contentContainerStyle={[styles.content, { paddingHorizontal: edge }]}>
        {islands.map((island) => {
          const selected = island === current;
          const details = island === 'car' || island === 'family' ? island : null;
          return (
            <ThemedView
              key={island}
              type={selected ? 'primary' : 'backgroundElement'}
              onLayout={({ nativeEvent }) => {
                const own = nativeEvent.layout.width;
                setWidths((known) => (known[island] === own ? known : { ...known, [island]: own }));
              }}
              style={styles.chip}>
              <Pressable
                accessibilityRole="tab"
                aria-selected={selected}
                onPress={() => {
                  tapFeedback();
                  onSelect(island);
                }}
                style={({ pressed }) => [styles.name, pressed && styles.pressed]}>
                <ThemedText type="smallBold" themeColor={selected ? 'onPrimary' : 'text'}>
                  {islandNames[island]}
                </ThemedText>
              </Pressable>
              {selected && details && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${islandNames[island]} ayarları`}
                  onPress={() => onDetails(details)}
                  style={({ pressed }) => [styles.details, pressed && styles.pressed]}>
                  <Icon name="edit" size={18} themeColor="onPrimary" />
                </Pressable>
              )}
            </ThemedView>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  place: {
    // Geniş ekranda bütün genişliği kaplayıp haritayı kapatmaz.
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    pointerEvents: 'box-none',
  },
  strip: {
    width: '100%',
    flexGrow: 0,
    alignSelf: 'center',
    borderWidth: BORDER,
    borderBottomWidth: 4,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    boxShadow: '0 4px 14px rgba(8, 32, 52, 0.2)',
  },
  content: {
    alignItems: 'center',
    gap: GAP,
    paddingVertical: Spacing.one,
  },
  chip: {
    flexDirection: 'row',
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  name: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  details: {
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
});
