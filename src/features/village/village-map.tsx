import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { buildingImages } from '@/assets/buildings/manifest';
import { Spacing } from '@/shared/theme/theme';
import type { BuildingState, BuildingType, VillageState } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { buildingInfo } from './building-info';
import {
  buildingCells,
  buildingsBackToFront,
  cellCenter,
  groundCells,
  percentOfHeight,
  percentOfWidth,
  SCENE_HEIGHT,
  SCENE_WIDTH,
} from './layout';

/** Görsel ölçüleri README'de anlatılır: 512x512 tuval, zemin merkezi (256, 365), zemin genişliği 420. */
const IMAGE_SIZE = 512 / 420;
const IMAGE_ANCHOR_X = (256 / 512) * IMAGE_SIZE;
const IMAGE_ANCHOR_Y = (365 / 512) * IMAGE_SIZE;

/** 45 derece dönünce bir karo genişliğine gelen karenin kenarı. */
const TILE_SIDE = Math.SQRT1_2;
/** Karolar arasında ince çizgi kalmasın diye küçük bir taşma. */
const TILE_DRAWN_SIDE = TILE_SIDE * 1.01;
/** Dokunma alanı binayı ve etiketi kaplar; komşu alanlarla çakışmaz. */
const TOUCH_TOP = -0.45;
const TOUCH_HEIGHT = 0.95;
const LABEL_TOP = 0.16;
const NEGLECTED_TINT = '#8E8E86';

interface VillageMapProps {
  village: VillageState;
  selected: BuildingType | null;
  onSelect: (type: BuildingType) => void;
}

export function VillageMap({ village, selected, onSelect }: VillageMapProps) {
  return (
    <View style={styles.scene}>
      {groundCells.map((cell) => {
        const { x, y } = cellCenter(cell);
        return (
          <View
            key={`${cell.col}-${cell.row}`}
            style={[
              styles.tile,
              (cell.col + cell.row) % 2 === 1 && styles.tileAlternate,
              {
                left: percentOfWidth(x - TILE_DRAWN_SIDE / 2),
                top: percentOfHeight(y - TILE_DRAWN_SIDE / 2),
              },
            ]}
          />
        );
      })}
      {buildingsBackToFront.map((type) => (
        <BuildingImage key={type} building={village.buildings[type]} />
      ))}
      {buildingsBackToFront.map((type) => (
        <BuildingButton
          key={type}
          building={village.buildings[type]}
          selected={type === selected}
          onPress={() => onSelect(type)}
        />
      ))}
    </View>
  );
}

function BuildingImage({ building }: { building: BuildingState }) {
  const { x, y } = cellCenter(buildingCells[building.type]);
  const source = buildingImages[building.type][building.level];
  const position = {
    left: percentOfWidth(x - IMAGE_ANCHOR_X),
    top: percentOfHeight(y - IMAGE_ANCHOR_Y),
  };

  // Aynı bilgiyi etiket okuduğu için görseller ekran okuyucuya kapalı.
  return (
    <>
      <Image source={source} accessible={false} style={[styles.image, position]} />
      {building.condition === 'neglected' && (
        <Image
          source={source}
          accessible={false}
          tintColor={NEGLECTED_TINT}
          style={[styles.image, styles.neglectedOverlay, position]}
        />
      )}
    </>
  );
}

interface BuildingButtonProps {
  building: BuildingState;
  selected: boolean;
  onPress: () => void;
}

function BuildingButton({ building, selected, onPress }: BuildingButtonProps) {
  const { x, y } = cellCenter(buildingCells[building.type]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.touchArea,
        { left: percentOfWidth(x - 0.5), top: percentOfHeight(y + TOUCH_TOP) },
      ]}>
      <ThemedView type={selected ? 'backgroundSelected' : 'background'} style={styles.label}>
        <ThemedText style={styles.labelText}>{buildingInfo[building.type].name}</ThemedText>
        <ThemedText style={styles.labelText} themeColor="textSecondary">
          {`Seviye ${building.level}${building.condition === 'neglected' ? ' · Bakımsız' : ''}`}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scene: {
    width: '100%',
    aspectRatio: SCENE_WIDTH / SCENE_HEIGHT,
  },
  tile: {
    position: 'absolute',
    width: percentOfWidth(TILE_DRAWN_SIDE),
    aspectRatio: 1,
    backgroundColor: '#A9C98B',
    transform: [{ scaleY: 0.5 }, { rotate: '45deg' }],
  },
  tileAlternate: {
    backgroundColor: '#B7D39B',
  },
  image: {
    position: 'absolute',
    width: percentOfWidth(IMAGE_SIZE),
    aspectRatio: 1,
  },
  neglectedOverlay: {
    opacity: 0.6,
  },
  touchArea: {
    position: 'absolute',
    width: percentOfWidth(1),
    height: percentOfHeight(TOUCH_HEIGHT),
    alignItems: 'center',
  },
  label: {
    position: 'absolute',
    top: `${((LABEL_TOP - TOUCH_TOP) / TOUCH_HEIGHT) * 100}%`,
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.two,
  },
  labelText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: 600,
  },
});
