import type { BuildingType, GoalStructure, IslandId } from '@/shared/types';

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
  health: { name: 'Şifahane', meaning: 'Sağlık harcamaların' },
  clothing: { name: 'Terzi', meaning: 'Giyim ve internet alışverişin' },
  post: { name: 'Posta Kulesi', meaning: 'Onayını bekleyen kayıtlar' },
  fuel: { name: 'Yakıt Kuyusu', meaning: 'Benzin, dizel, LPG ve elektrik' },
  repair: { name: 'Tamirhane', meaning: 'Bakım, lastik, muayene ve yıkama' },
  insurance: { name: 'Mühür Evi', meaning: 'Sigorta, kasko ve araç vergisi' },
  tolls: { name: 'Köprü Kapısı', meaning: 'Otopark, köprü ve otoyol' },
  child: { name: 'Oyun Evi', meaning: 'Çocuk harcamaların' },
  school: { name: 'Küçük Okul', meaning: 'Kreş ve okul ücreti' },
  support: { name: 'Büyükler Evi', meaning: 'Ailene verdiğin destek' },
  gifts: { name: 'Hediye Dükkânı', meaning: 'Hediye ve özel günler' },
};

export const islandNames: Record<IslandId, string> = {
  home: 'Ana Köy',
  dragon: 'Ejderha Adası',
  car: 'Araba Adası',
  family: 'Aile Adası',
};

export const structureNames: Record<GoalStructure, string> = {
  ship: 'Keşif gemisi',
  tower: 'Gözcü kulesi',
  statue: 'Altın ejderha heykeli',
};
