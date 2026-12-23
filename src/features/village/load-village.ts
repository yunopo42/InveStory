import { mockVillage } from '@/shared/mock';
import { storage } from '@/shared/storage';
import type { VillageState } from '@/shared/types';

/** Motor henüz köy kaydetmediği için kayıt yoksa örnek köy döner. */
export async function loadVillage(): Promise<VillageState> {
  return (await storage.village.get()) ?? mockVillage;
}
