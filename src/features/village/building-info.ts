import type { BuildingType } from '@/shared/types';

export const buildingInfo: Record<BuildingType, { name: string; description: string }> = {
  bank: { name: 'Banka', description: 'Net birikimin hedeflerine yaklaştıkça büyür.' },
  investment: { name: 'Yatırım', description: 'Yatırımlarını temsil eder.' },
  market: { name: 'Market', description: 'Market harcamalarını temsil eder.' },
  restaurant: { name: 'Restoran', description: 'Restoran harcamalarını temsil eder.' },
  transport: { name: 'Ulaşım', description: 'Ulaşım harcamalarını temsil eder.' },
};
