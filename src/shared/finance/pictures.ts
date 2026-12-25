import { buildingPictures, goalPictures, type Picture } from '@/assets/images/places/manifest';
import { goalProgress } from '@/engine';
import type { BuildingType, Contribution, DateString, Goal, TransactionCategory, VillageState } from '@/shared/types';

/** Binanın köydeki şu anki hâli. */
export function buildingPicture(type: BuildingType, village: VillageState | null): Picture {
  return buildingPictures[type][(village?.buildings[type].level ?? 1) - 1];
}

/** Binası olmayan "Diğer" harcaması kaleye gider. */
export function categoryPicture(category: TransactionCategory, village: VillageState | null): Picture {
  return buildingPicture(category === 'other' ? 'castle' : category, village);
}

/** Hedefin köydeki yapısının şu anki aşaması. */
export function goalPicture(goal: Goal, contributions: readonly Contribution[], today: DateString): Picture {
  return goalPictures[goal.structure ?? 'statue'][goalProgress(goal, contributions, today).stage];
}
