import type { AvatarId, BuildingLevel, BuildingType, GoalStructure } from '@/shared/types';

/**
 * Köyün 3D modelleri. Harcama binalarında 5 sağlam, 1 hurdadır. Dosyaları `tools/models` üretir, elle değiştirilmez.
 * Metro yalnızca sabit yazılmış `require` yollarını bulur; yolu değişkenle kurma.
 */
export const buildingModels: Record<BuildingType, Record<BuildingLevel, number>> = {
  castle: {
    1: require('./castle_lv1.glb'),
    2: require('./castle_lv2.glb'),
    3: require('./castle_lv3.glb'),
    4: require('./castle_lv4.glb'),
    5: require('./castle_lv5.glb'),
  },
  bank: {
    1: require('./bank_lv1.glb'),
    2: require('./bank_lv2.glb'),
    3: require('./bank_lv3.glb'),
    4: require('./bank_lv4.glb'),
    5: require('./bank_lv5.glb'),
  },
  treasury: {
    1: require('./treasury_lv1.glb'),
    2: require('./treasury_lv2.glb'),
    3: require('./treasury_lv3.glb'),
    4: require('./treasury_lv4.glb'),
    5: require('./treasury_lv5.glb'),
  },
  investment: {
    1: require('./investment_lv1.glb'),
    2: require('./investment_lv2.glb'),
    3: require('./investment_lv3.glb'),
    4: require('./investment_lv4.glb'),
    5: require('./investment_lv5.glb'),
  },
  farm: {
    1: require('./farm_lv1.glb'),
    2: require('./farm_lv2.glb'),
    3: require('./farm_lv3.glb'),
    4: require('./farm_lv4.glb'),
    5: require('./farm_lv5.glb'),
  },
  market: {
    1: require('./market_lv1.glb'),
    2: require('./market_lv2.glb'),
    3: require('./market_lv3.glb'),
    4: require('./market_lv4.glb'),
    5: require('./market_lv5.glb'),
  },
  restaurant: {
    1: require('./restaurant_lv1.glb'),
    2: require('./restaurant_lv2.glb'),
    3: require('./restaurant_lv3.glb'),
    4: require('./restaurant_lv4.glb'),
    5: require('./restaurant_lv5.glb'),
  },
  housing: {
    1: require('./housing_lv1.glb'),
    2: require('./housing_lv2.glb'),
    3: require('./housing_lv3.glb'),
    4: require('./housing_lv4.glb'),
    5: require('./housing_lv5.glb'),
  },
  transport: {
    1: require('./transport_lv1.glb'),
    2: require('./transport_lv2.glb'),
    3: require('./transport_lv3.glb'),
    4: require('./transport_lv4.glb'),
    5: require('./transport_lv5.glb'),
  },
  education: {
    1: require('./education_lv1.glb'),
    2: require('./education_lv2.glb'),
    3: require('./education_lv3.glb'),
    4: require('./education_lv4.glb'),
    5: require('./education_lv5.glb'),
  },
  entertainment: {
    1: require('./entertainment_lv1.glb'),
    2: require('./entertainment_lv2.glb'),
    3: require('./entertainment_lv3.glb'),
    4: require('./entertainment_lv4.glb'),
    5: require('./entertainment_lv5.glb'),
  },
};

/** Bütçe konmamış harcama binası: küçük ama sağlam. Yıpranmayı bütçe ölçer. */
export const newBuildingModels: Partial<Record<BuildingType, number>> = {
  market: require('./market_new.glb'),
  restaurant: require('./restaurant_new.glb'),
  housing: require('./housing_new.glb'),
  transport: require('./transport_new.glb'),
  education: require('./education_new.glb'),
  entertainment: require('./entertainment_new.glb'),
};

/** İnşaat aşamaları: %0, 25, 50, 75 ve 100. */
export const goalModels: Record<GoalStructure, readonly number[]> = {
  ship: [
    require('./goal_ship_1.glb'),
    require('./goal_ship_2.glb'),
    require('./goal_ship_3.glb'),
    require('./goal_ship_4.glb'),
    require('./goal_ship_5.glb'),
  ],
  tower: [
    require('./goal_tower_1.glb'),
    require('./goal_tower_2.glb'),
    require('./goal_tower_3.glb'),
    require('./goal_tower_4.glb'),
    require('./goal_tower_5.glb'),
  ],
  statue: [
    require('./goal_statue_1.glb'),
    require('./goal_statue_2.glb'),
    require('./goal_statue_3.glb'),
    require('./goal_statue_4.glb'),
    require('./goal_statue_5.glb'),
  ],
};

/** Köyün çevresindeki adalar; anahtarlar `layout.json` içindeki bölgelerle aynıdır. */
export const regionModels: Record<string, number> = {
  peak: require('./isle_peak.glb'),
  crystals: require('./isle_crystals.glb'),
  forest: require('./isle_forest.glb'),
  lighthouse: require('./isle_lighthouse.glb'),
  ruins: require('./isle_ruins.glb'),
};

export const cloudsModel: number = require('./clouds.glb');
/** Martı, yelkenli, değirmen kanadı ve duman. */
export const lifeModel: number = require('./life.glb');
export const islandModel: number = require('./island.glb');
export const dragonModel: number = require('./dragon.glb');
export const villagerModel: number = require('./villager.glb');
/** Seçilen karakterin köyde yürüyen hâli. */
export const characterModels: Record<AvatarId, number> = {
  skater: require('./character_skater.glb'),
  maker: require('./character_maker.glb'),
  rambler: require('./character_rambler.glb'),
  fan: require('./character_fan.glb'),
  city: require('./character_city.glb'),
};
/** Karakterin elinde taşıdıkları ve bindiği at. */
export const heldModel: number = require('./held.glb');
