import type { BuildingType, GoalStructure, InvestmentKind } from '@/shared/types';

/**
 * 3D modellerin resimleri. Elle çizilmez: `tools/models/render/render.mjs` bunları köydeki kamerayla
 * çeker, bu yüzden ekranlardaki yapılar köydekilerin aynısıdır.
 */
export interface Picture {
  /** Tek resim ya da `frames` varsa bütün kareler. */
  source: number;
  /** Resmin eninin köydeki karşılığı (birim). */
  span: number;
  /** Zeminin ortasının resimdeki yeri, yukarıdan aşağıya oran. */
  ground: number;
  /** Hareketli resmin kareleri. */
  frames?: Frames;
}

/** Tek resimde soldan sağa, yukarıdan aşağıya dizilen kareler. */
export interface Frames {
  count: number;
  columns: number;
  rows: number;
  /** Hareketin bir turu (ms). */
  duration: number;
}

const at =
  (span: number, ground = 0.7) =>
  (source: number): Picture => ({ source, span, ground });

/** Her binanın 1-5 arası seviyeleri, sırayla. */
export const buildingPictures: Record<BuildingType, readonly Picture[]> = {
  castle: [
    require('./castle_1.webp'),
    require('./castle_2.webp'),
    require('./castle_3.webp'),
    require('./castle_4.webp'),
    require('./castle_5.webp'),
  ].map(at(5.6)),
  bank: [
    require('./bank_1.webp'),
    require('./bank_2.webp'),
    require('./bank_3.webp'),
    require('./bank_4.webp'),
    require('./bank_5.webp'),
  ].map(at(3.8)),
  treasury: [
    require('./treasury_1.webp'),
    require('./treasury_2.webp'),
    require('./treasury_3.webp'),
    require('./treasury_4.webp'),
    require('./treasury_5.webp'),
  ].map(at(3.8)),
  investment: [
    require('./investment_1.webp'),
    require('./investment_2.webp'),
    require('./investment_3.webp'),
    require('./investment_4.webp'),
    require('./investment_5.webp'),
  ].map(at(5.6)),
  farm: [
    require('./farm_1.webp'),
    require('./farm_2.webp'),
    require('./farm_3.webp'),
    require('./farm_4.webp'),
    require('./farm_5.webp'),
  ].map(at(4.8)),
  market: [
    require('./market_1.webp'),
    require('./market_2.webp'),
    require('./market_3.webp'),
    require('./market_4.webp'),
    require('./market_5.webp'),
  ].map(at(3.8)),
  restaurant: [
    require('./restaurant_1.webp'),
    require('./restaurant_2.webp'),
    require('./restaurant_3.webp'),
    require('./restaurant_4.webp'),
    require('./restaurant_5.webp'),
  ].map(at(3.8)),
  housing: [
    require('./housing_1.webp'),
    require('./housing_2.webp'),
    require('./housing_3.webp'),
    require('./housing_4.webp'),
    require('./housing_5.webp'),
  ].map(at(3.8)),
  transport: [
    require('./transport_1.webp'),
    require('./transport_2.webp'),
    require('./transport_3.webp'),
    require('./transport_4.webp'),
    require('./transport_5.webp'),
  ].map(at(3.8)),
  education: [
    require('./education_1.webp'),
    require('./education_2.webp'),
    require('./education_3.webp'),
    require('./education_4.webp'),
    require('./education_5.webp'),
  ].map(at(3.8)),
  entertainment: [
    require('./entertainment_1.webp'),
    require('./entertainment_2.webp'),
    require('./entertainment_3.webp'),
    require('./entertainment_4.webp'),
    require('./entertainment_5.webp'),
  ].map(at(3.8)),
  health: [
    require('./health_1.webp'),
    require('./health_2.webp'),
    require('./health_3.webp'),
    require('./health_4.webp'),
    require('./health_5.webp'),
  ].map(at(3.8)),
  clothing: [
    require('./clothing_1.webp'),
    require('./clothing_2.webp'),
    require('./clothing_3.webp'),
    require('./clothing_4.webp'),
    require('./clothing_5.webp'),
  ].map(at(3.8)),
  fuel: [
    require('./fuel_1.webp'),
    require('./fuel_2.webp'),
    require('./fuel_3.webp'),
    require('./fuel_4.webp'),
    require('./fuel_5.webp'),
  ].map(at(3.8)),
  repair: [
    require('./repair_1.webp'),
    require('./repair_2.webp'),
    require('./repair_3.webp'),
    require('./repair_4.webp'),
    require('./repair_5.webp'),
  ].map(at(3.8)),
  insurance: [
    require('./insurance_1.webp'),
    require('./insurance_2.webp'),
    require('./insurance_3.webp'),
    require('./insurance_4.webp'),
    require('./insurance_5.webp'),
  ].map(at(3.8)),
  tolls: [
    require('./tolls_1.webp'),
    require('./tolls_2.webp'),
    require('./tolls_3.webp'),
    require('./tolls_4.webp'),
    require('./tolls_5.webp'),
  ].map(at(3.8)),
  child: [
    require('./child_1.webp'),
    require('./child_2.webp'),
    require('./child_3.webp'),
    require('./child_4.webp'),
    require('./child_5.webp'),
  ].map(at(3.8)),
  school: [
    require('./school_1.webp'),
    require('./school_2.webp'),
    require('./school_3.webp'),
    require('./school_4.webp'),
    require('./school_5.webp'),
  ].map(at(3.8)),
  support: [
    require('./support_1.webp'),
    require('./support_2.webp'),
    require('./support_3.webp'),
    require('./support_4.webp'),
    require('./support_5.webp'),
  ].map(at(3.8)),
  gifts: [
    require('./gifts_1.webp'),
    require('./gifts_2.webp'),
    require('./gifts_3.webp'),
    require('./gifts_4.webp'),
    require('./gifts_5.webp'),
  ].map(at(3.8)),
  // Posta Kulesi seviye almaz.
  post: Array.from({ length: 5 }, () => at(4.4)(require('./post.webp'))),
};

/** Bütçe konmamış harcama binası: küçük ama sağlam. */
export const newBuildingPictures: Partial<Record<BuildingType, Picture>> = {
  market: at(3.8)(require('./market_new.webp')),
  restaurant: at(3.8)(require('./restaurant_new.webp')),
  housing: at(3.8)(require('./housing_new.webp')),
  transport: at(3.8)(require('./transport_new.webp')),
  education: at(3.8)(require('./education_new.webp')),
  entertainment: at(3.8)(require('./entertainment_new.webp')),
  health: at(3.8)(require('./health_new.webp')),
  clothing: at(3.8)(require('./clothing_new.webp')),
  fuel: at(3.8)(require('./fuel_new.webp')),
  repair: at(3.8)(require('./repair_new.webp')),
  insurance: at(3.8)(require('./insurance_new.webp')),
  tolls: at(3.8)(require('./tolls_new.webp')),
  child: at(3.8)(require('./child_new.webp')),
  school: at(3.8)(require('./school_new.webp')),
  support: at(3.8)(require('./support_new.webp')),
  gifts: at(3.8)(require('./gifts_new.webp')),
};

/** Hedef yapılarının inşaat aşamaları: %0, 25, 50, 75, 100. */
export const goalPictures: Record<GoalStructure, readonly Picture[]> = {
  ship: [
    require('./goal_ship_1.webp'),
    require('./goal_ship_2.webp'),
    require('./goal_ship_3.webp'),
    require('./goal_ship_4.webp'),
    require('./goal_ship_5.webp'),
  ].map(at(3.8)),
  tower: [
    require('./goal_tower_1.webp'),
    require('./goal_tower_2.webp'),
    require('./goal_tower_3.webp'),
    require('./goal_tower_4.webp'),
    require('./goal_tower_5.webp'),
  ].map(at(3.8)),
  statue: [
    require('./goal_statue_1.webp'),
    require('./goal_statue_2.webp'),
    require('./goal_statue_3.webp'),
    require('./goal_statue_4.webp'),
    require('./goal_statue_5.webp'),
  ].map(at(3.8)),
};

/** Yatırım türlerinin hazine yığınları. */
export const pilePictures: Record<InvestmentKind, Picture> = {
  gold: at(3.1, 0.64)(require('./pile_gold.webp')),
  currency: at(3.1, 0.64)(require('./pile_currency.webp')),
  fund: at(3.1, 0.64)(require('./pile_fund.webp')),
  stock: at(3.1, 0.64)(require('./pile_stock.webp')),
  crypto: at(3.1, 0.64)(require('./pile_crypto.webp')),
  other: at(3.1, 0.64)(require('./pile_other.webp')),
};

export const dragonPictures = {
  awake: at(2.2, 0.72)(require('./dragon_awake.webp')),
  asleep: at(2.2, 0.72)(require('./dragon_asleep.webp')),
};
export const dragonFace: number = require('./dragon_face.webp');
/** Kanat çırpışının 12 karesi, yan yana. */
export const dragonFlight: { source: number; frames: number } = {
  source: require('./dragon_flight.webp'),
  frames: 12,
};

/** Yapıların üstünde durduğu yüzen ada. */
export const isleBase: Picture = at(8, 0.4)(require('./base.webp'));
export const cloudImages: readonly number[] = [
  require('./cloud_1.webp'),
  require('./cloud_2.webp'),
  require('./cloud_3.webp'),
];
