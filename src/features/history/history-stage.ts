import { buildingPicture } from '@/shared/finance/pictures';
import type { BuildingType, VillageState } from '@/shared/types';
import type { StageItem } from '@/shared/ui/isle-stage';

/** Binaların adadaki yeri: kale ortada, diğerleri çevresinde. */
const SPOTS: readonly [type: BuildingType, right: number, depth: number, scale: number][] = [
  ['castle', 0, 0.9, 0.42],
  ['investment', -1.35, 1.5, 0.34],
  ['treasury', 1.35, 1.5, 0.32],
  ['bank', 1.75, 0.1, 0.34],
  ['farm', -1.8, 0.1, 0.32],
  ['market', -1.15, -1, 0.32],
  ['restaurant', 1.15, -1, 0.32],
  ['housing', 0, -0.75, 0.32],
  ['transport', -0.65, -2.05, 0.3],
  ['education', 0.65, -2.05, 0.3],
  ['entertainment', 0, -3, 0.3],
];

/** Köyün verilen dönemdeki hâli, adanın üstünde küçük bir maket. */
export function historyStage(village: VillageState): StageItem[] {
  return SPOTS.map(([type, right, depth, scale]) => ({
    picture: buildingPicture(type, village),
    right,
    depth,
    scale,
  }));
}
