import {
  buildingPictures,
  goalPictures,
  newBuildingPictures,
  type Picture,
} from '@/assets/images/places/manifest';
import { goalProgress } from '@/engine';
import type {
  BuildingState,
  BuildingType,
  Contribution,
  Goal,
  TransactionCategory,
  VillageState,
} from '@/shared/types';

/** Binanın verilen durumdaki hâli. Bütçesi olmayan harcama binası hurda değil, küçük görünür. */
export function pictureOf({ type, level, status }: Pick<BuildingState, 'type' | 'level' | 'status'>): Picture {
  const unplanned = status === 'no-budget' ? newBuildingPictures[type] : undefined;
  return unplanned ?? buildingPictures[type][level - 1];
}

/** Binanın köydeki şu anki hâli. */
export function buildingPicture(type: BuildingType, village: VillageState | null): Picture {
  return pictureOf(village?.buildings[type] ?? { type, level: 1, status: 'on-track' });
}

/** Binası olmayan "Diğer" harcaması kaleye gider. */
export function categoryPicture(category: TransactionCategory, village: VillageState | null): Picture {
  return buildingPicture(category === 'other' ? 'castle' : category, village);
}

/** Hedefin köydeki yapısının şu anki aşaması. */
export function goalPicture(goal: Goal, contributions: readonly Contribution[]): Picture {
  return goalPictures[goal.structure ?? 'statue'][goalProgress(goal, contributions).stage];
}
