import { dragonStages, type DragonStage } from '@/assets/images/dragons/manifest';
import { pilePictures } from '@/assets/images/places/manifest';
import type { Investment } from '@/shared/types';
import type { StageItem } from '@/shared/ui/isle-stage';

import { dragonStage, treasurePiles, type PileSize } from './treasure';

const DRAGON_SCALES: Record<DragonStage, number> = {
  egg: 3,
  hatchling: 3.2,
  baby: 3.2,
  young: 3.2,
  strong: 2.8,
};
const PILE_SCALES: Record<PileSize, number> = { 1: 0.32, 2: 0.39, 3: 0.46, 4: 0.53, 5: 0.6 };
/** Yığınlar ejderhanın önünde yarım daire dizilir. */
const PILE_SPOTS = [
  { right: -1.2, depth: -0.9 },
  { right: 1.2, depth: -0.9 },
  { right: 0, depth: -1.7 },
  { right: -1.95, depth: 0.35 },
  { right: 1.95, depth: 0.35 },
  { right: -1.6, depth: 1.6 },
];

/** Yatırımların hazine olarak görünüşü: yatırdıkça büyüyen ejderha ve önündeki yığınlar. */
export function treasureStage(investments: readonly Investment[]): StageItem[] {
  const stage = dragonStage(investments);
  return [
    { picture: dragonStages[stage], depth: 0.4, scale: DRAGON_SCALES[stage] },
    ...treasurePiles(investments).map(({ kind, size }, index) => ({
      picture: pilePictures[kind],
      ...PILE_SPOTS[index],
      scale: PILE_SCALES[size],
    })),
  ];
}
