import { TARGET_PERCENTS_FOR_LEVELS } from '@/engine';
import type { BuildingState, TargetBuildingType } from '@/shared/types';

export const targetLabels: Record<TargetBuildingType, { title: string; field: string; amount: string }> = {
  bank: { title: 'Banka hedefin', field: 'Bankada biriktirmek istediğin (TL)', amount: 'Bankada' },
  investment: { title: 'Yatırım hedefin', field: 'Yatırmak istediğin toplam (TL)', amount: 'Yatırımda' },
};

/** Banka ve Ejderha Mağarası için sonraki adım. Kural `src/engine/README.md` içinde. */
export function targetHint({ percent, level }: Pick<BuildingState, 'percent' | 'level'>): string {
  if (percent === null) return 'Bir hedef koy; para biriktikçe bina 1. seviyeden büyüsün.';
  if (percent >= 100) {
    return 'Hedefine ulaştın! Paran yerinde kalır, yeni hedef koyunca bina 1. seviyeden yeniden büyür.';
  }
  return `Hedefin %${percent} tamam. %${TARGET_PERCENTS_FOR_LEVELS[level - 1]} olunca ${level + 1}. seviyeye çıkar.`;
}
