import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/shared/theme/theme';
import type { BuildingLevel, Investment } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';

import { caveWallImage, dragonImages, pileImages } from './images';
import { kindLabels } from './kind-info';
import { formatTl } from '@/shared/format/money';
import { treasurePiles, type Pile, type PileSize } from './treasure';

/** Ejderha ve yığın çizimlerinin en/boy oranları, README'de anlatılır. */
const DRAGON_RATIO = 240 / 200;
const PILE_RATIO = 120 / 100;

const DRAGON_HEIGHTS: Record<BuildingLevel, number> = { 1: 130, 2: 105, 3: 130, 4: 155, 5: 180 };
const PILE_HEIGHTS: Record<PileSize, number> = { 1: 34, 2: 46, 3: 58, 4: 70, 5: 84 };

const DRAGON_AREA_HEIGHT = 200;
/** Ejderhanın ayakları duvarın önüne, zeminin üstüne basar. */
const WALL_HEIGHT = 178;

interface TreasureLairProps {
  investments: readonly Investment[];
  /** Köydeki yatırım binasının seviyesi; ejderha onunla birlikte büyür. */
  level: BuildingLevel;
}

/** Yatırımların hazine olarak görünüşü. Yatırım yoksa in boştur ve ejderha uyur. */
export function TreasureLair({ investments, level }: TreasureLairProps) {
  const piles = treasurePiles(investments);
  const dragonHeight = DRAGON_HEIGHTS[level];

  // Aynı bilgiyi yazılar verdiği için çizimler ekran okuyucuya kapalı.
  return (
    <View style={styles.scene}>
      <Image
        source={caveWallImage}
        accessible={false}
        contentFit="cover"
        contentPosition="bottom"
        style={styles.wall}
      />
      <View style={styles.dragonArea}>
        <Image
          source={dragonImages[piles.length === 0 ? 'sleeping' : 'awake']}
          accessible={false}
          contentFit="contain"
          style={{ height: dragonHeight, width: dragonHeight * DRAGON_RATIO }}
        />
      </View>
      <ThemedText style={[styles.onScene, styles.level]}>{`Ejderha · Seviye ${level} / 5`}</ThemedText>
      {piles.length > 0 && (
        <View style={styles.piles}>
          {piles.map((pile) => (
            // Dört yığın 3 + 1 yerine 2 + 2 dizilir.
            <PileView key={pile.kind} pile={pile} width={piles.length === 4 ? '50%' : '33.33%'} />
          ))}
        </View>
      )}
    </View>
  );
}

function PileView({ pile, width }: { pile: Pile; width: '50%' | '33.33%' }) {
  const height = PILE_HEIGHTS[pile.size];

  return (
    <View style={[styles.pile, { width }]}>
      <View style={styles.pileGround}>
        <Image
          source={pileImages[pile.kind]}
          accessible={false}
          contentFit="contain"
          style={{ height, width: height * PILE_RATIO }}
        />
      </View>
      <ThemedText style={styles.onScene}>{kindLabels[pile.kind]}</ThemedText>
      <ThemedText style={[styles.onScene, styles.pileValue]}>{formatTl(pile.valueKurus)}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: Spacing.three,
    paddingBottom: Spacing.three,
    // Mağara açık temada da karanlıktır, renkleri temadan gelmez.
    backgroundColor: '#54465F',
  },
  wall: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: WALL_HEIGHT,
  },
  dragonArea: {
    height: DRAGON_AREA_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  level: {
    marginTop: Spacing.two,
  },
  piles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: Spacing.three,
    marginTop: Spacing.two,
  },
  pile: {
    alignItems: 'center',
  },
  pileGround: {
    // Küçük ve büyük yığınlar aynı zemine otursun.
    height: PILE_HEIGHTS[5],
    justifyContent: 'flex-end',
    marginBottom: Spacing.one,
  },
  onScene: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 600,
    textAlign: 'center',
    color: '#FFFFFF',
  },
  pileValue: {
    color: '#E6DDF0',
  },
});
