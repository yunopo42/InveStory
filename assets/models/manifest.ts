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
  health: {
    1: require('./health_lv1.glb'),
    2: require('./health_lv2.glb'),
    3: require('./health_lv3.glb'),
    4: require('./health_lv4.glb'),
    5: require('./health_lv5.glb'),
  },
  clothing: {
    1: require('./clothing_lv1.glb'),
    2: require('./clothing_lv2.glb'),
    3: require('./clothing_lv3.glb'),
    4: require('./clothing_lv4.glb'),
    5: require('./clothing_lv5.glb'),
  },
  fuel: {
    1: require('./fuel_lv1.glb'),
    2: require('./fuel_lv2.glb'),
    3: require('./fuel_lv3.glb'),
    4: require('./fuel_lv4.glb'),
    5: require('./fuel_lv5.glb'),
  },
  repair: {
    1: require('./repair_lv1.glb'),
    2: require('./repair_lv2.glb'),
    3: require('./repair_lv3.glb'),
    4: require('./repair_lv4.glb'),
    5: require('./repair_lv5.glb'),
  },
  insurance: {
    1: require('./insurance_lv1.glb'),
    2: require('./insurance_lv2.glb'),
    3: require('./insurance_lv3.glb'),
    4: require('./insurance_lv4.glb'),
    5: require('./insurance_lv5.glb'),
  },
  tolls: {
    1: require('./tolls_lv1.glb'),
    2: require('./tolls_lv2.glb'),
    3: require('./tolls_lv3.glb'),
    4: require('./tolls_lv4.glb'),
    5: require('./tolls_lv5.glb'),
  },
  child: {
    1: require('./child_lv1.glb'),
    2: require('./child_lv2.glb'),
    3: require('./child_lv3.glb'),
    4: require('./child_lv4.glb'),
    5: require('./child_lv5.glb'),
  },
  school: {
    1: require('./school_lv1.glb'),
    2: require('./school_lv2.glb'),
    3: require('./school_lv3.glb'),
    4: require('./school_lv4.glb'),
    5: require('./school_lv5.glb'),
  },
  support: {
    1: require('./support_lv1.glb'),
    2: require('./support_lv2.glb'),
    3: require('./support_lv3.glb'),
    4: require('./support_lv4.glb'),
    5: require('./support_lv5.glb'),
  },
  gifts: {
    1: require('./gifts_lv1.glb'),
    2: require('./gifts_lv2.glb'),
    3: require('./gifts_lv3.glb'),
    4: require('./gifts_lv4.glb'),
    5: require('./gifts_lv5.glb'),
  },
  // Posta Kulesi seviye almaz.
  post: {
    1: require('./post.glb'),
    2: require('./post.glb'),
    3: require('./post.glb'),
    4: require('./post.glb'),
    5: require('./post.glb'),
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
  health: require('./health_new.glb'),
  clothing: require('./clothing_new.glb'),
  fuel: require('./fuel_new.glb'),
  repair: require('./repair_new.glb'),
  insurance: require('./insurance_new.glb'),
  tolls: require('./tolls_new.glb'),
  child: require('./child_new.glb'),
  school: require('./school_new.glb'),
  support: require('./support_new.glb'),
  gifts: require('./gifts_new.glb'),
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
