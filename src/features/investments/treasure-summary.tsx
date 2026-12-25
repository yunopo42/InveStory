import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { pilePictures } from '@/assets/images/places/manifest';
import { formatTl } from '@/shared/format/money';
import { Radius, Spacing } from '@/shared/theme/theme';
import type { BuildingLevel, Investment } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { LevelGems } from '@/shared/ui/level-gems';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { kindLabels } from './kind-info';
import { treasurePiles, treasureTotals } from './treasure';

interface TreasureSummaryProps {
  investments: readonly Investment[];
  level: BuildingLevel;
}

export function TreasureSummary({ investments, level }: TreasureSummaryProps) {
  const { costKurus, profitKurus } = treasureTotals(investments);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="heading">Ejderhanın hazinesi</ThemedText>
        <LevelGems level={level} size={12} />
      </View>
      <View style={styles.piles}>
        {treasurePiles(investments).map(({ kind, valueKurus }) => (
          <ThemedView key={kind} type="background" style={styles.pile}>
            <Image source={pilePictures[kind].source} accessible={false} style={styles.picture} />
            <View style={styles.pileText}>
              <ThemedText type="small" themeColor="textSecondary">
                {kindLabels[kind]}
              </ThemedText>
              <ThemedText type="smallBold">{formatTl(valueKurus)}</ThemedText>
            </View>
          </ThemedView>
        ))}
      </View>
      <View style={styles.header}>
        <ThemedText type="small">Yatırılan para</ThemedText>
        <ThemedText type="smallBold">{formatTl(costKurus)}</ThemedText>
      </View>
      <View style={styles.header}>
        <ThemedText type="small">{profitLabel(profitKurus)}</ThemedText>
        <ThemedText type="smallBold" themeColor={profitKurus > 0 ? 'good' : 'text'}>
          {formatTl(Math.abs(profitKurus))}
        </ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Bugünkü değeri sen girersin. Satmadığın sürece kâr ve zarar nakit sayılmaz.
      </ThemedText>
    </Card>
  );
}

function profitLabel(profitKurus: number): string {
  if (profitKurus === 0) return 'Kâr ya da zarar';
  return profitKurus > 0 ? 'Satılmamış kâr' : 'Satılmamış zarar';
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two + Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  piles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  pile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 145,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  picture: {
    width: 52,
    height: 52,
  },
  pileText: {
    flexShrink: 1,
  },
});
