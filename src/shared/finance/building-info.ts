import type { BuildingType, GoalStructure } from '@/shared/types';

interface BuildingInfo {
  name: string;
  /** Binanın parada karşılığı. */
  meaning: string;
}

export const buildingInfo: Record<BuildingType, BuildingInfo> = {
  castle: { name: 'Kale', meaning: 'Genel durumun' },
  bank: { name: 'Banka', meaning: 'Nakit ve banka hesapların' },
  treasury: { name: 'Hazine', meaning: 'Net varlığın' },
  investment: { name: 'Ejderha Mağarası', meaning: 'Yatırımların' },
  farm: { name: 'Çiftlik', meaning: 'Gelirlerin' },
  market: { name: 'Pazar', meaning: 'Market harcamaların' },
  restaurant: { name: 'Han', meaning: 'Restoran harcamaların' },
  housing: { name: 'Ev', meaning: 'Ev harcamaların' },
  transport: { name: 'Ahır', meaning: 'Ulaşım harcamaların' },
  education: { name: 'Atölye', meaning: 'Eğitim harcamaların' },
  entertainment: { name: 'Şenlik Çadırı', meaning: 'Eğlence harcamaların' },
};

export const structureNames: Record<GoalStructure, string> = {
  ship: 'Keşif gemisi',
  tower: 'Gözcü kulesi',
  statue: 'Altın ejderha heykeli',
};
