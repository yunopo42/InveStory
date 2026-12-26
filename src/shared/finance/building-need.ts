import type { BuildingState } from '@/shared/types';

/** Binanın ölçülebilmesi için eksik olan. Eksikse seviye yerine bu gösterilir. */
export function missingPlan({ type, status, percent }: BuildingState): 'Bütçe koy' | 'Hedef koy' | null {
  if (status === 'no-budget') return 'Bütçe koy';
  return percent === null && (type === 'bank' || type === 'investment') ? 'Hedef koy' : null;
}
