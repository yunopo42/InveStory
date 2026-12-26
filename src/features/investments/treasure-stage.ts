import { apexDragonPictures, dragonPictures, pilePictures } from '@/assets/images/places/manifest';
import type { BuildingLevel, Investment } from '@/shared/types';
import type { StageItem } from '@/shared/ui/isle-stage';

import { treasurePiles, type PileSize } from './treasure';

/** Ejderha, köydeki mağaranın seviyesiyle birlikte büyür; 5. seviyede zirve ejderhasına dönüşür. */
const DRAGON_SCALES: Record<BuildingLevel, number> = { 1: 1.4, 2: 1.6, 3: 1.8, 4: 2, 5: 2.1 };
const PILE_SCALES: Record<PileSize, number> = { 1: 0.32, 2: 0.39, 3: 0.46, 4: 0.53, 5: 0.6 };
/** Yığınlar ejderhanın önünde yarım daire dizilir. */
const PILE_SPOTS = [
  { right: -1.2, depth: -0.9 },
  { right: 1.2, depth: -0.9 },
  { right: 0, depth: -1.7 },
  { right: -1.95, depth: 0.35 },
  { right: 1.95, depth: 0.35 },
  { right: 1.35, depth: 1.6 },
];

/** Yatırımların hazine olarak görünüşü. Yatırım yoksa hazine boştur ve ejderha uyur. */
export function treasureStage(investments: readonly Investment[], level: BuildingLevel): StageItem[] {
  const piles = treasurePiles(investments);
  const dragon = level === 5 ? apexDragonPictures : dragonPictures;
  return [
    {
      picture: piles.length === 0 ? dragon.asleep : dragon.awake,
      depth: 0.4,
      scale: DRAGON_SCALES[level],
    },
    ...piles.map(({ kind, size }, index) => ({
      picture: pilePictures[kind],
      ...PILE_SPOTS[index],
      scale: PILE_SCALES[size],
    })),
  ];
}
