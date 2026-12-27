import type { DragonStage } from '@/assets/images/dragons/manifest';
import type { Investment, InvestmentKind, Kurus } from '@/shared/types';

export type PileSize = 1 | 2 | 3 | 4 | 5;

export interface Pile {
  kind: InvestmentKind;
  size: PileSize;
  valueKurus: Kurus;
}

export interface Totals {
  costKurus: Kurus;
  valueKurus: Kurus;
  /** Bugünkü değer eksi ödenen. Zararda eksidir. */
  profitKurus: Kurus;
}

/** Yığınların inde diziliş sırası. */
export const KIND_ORDER: readonly InvestmentKind[] = [
  'gold',
  'currency',
  'fund',
  'stock',
  'crypto',
  'other',
];

/** Bir türün bugünkü toplam değeri en az bu tutar olunca yığın o boya çıkar. Altındaysa 1. boydur. */
export const PILE_SIZE_MINIMUMS: readonly { size: PileSize; minKurus: Kurus }[] = [
  { size: 5, minKurus: 2_500_000 },
  { size: 4, minKurus: 1_000_000 },
  { size: 3, minKurus: 500_000 },
  { size: 2, minKurus: 100_000 },
];

export function pileSize(valueKurus: Kurus): PileSize {
  return PILE_SIZE_MINIMUMS.find(({ minKurus }) => valueKurus >= minKurus)?.size ?? 1;
}

/** Yatırılan toplam tutar en az bu kadar olunca ejderha o evreye geçer. Altındaysa yumurtadan yeni çıkmıştır. */
export const DRAGON_STAGE_MINIMUMS: readonly { stage: DragonStage; minKurus: Kurus }[] = [
  { stage: 'strong', minKurus: 5_000_000 },
  { stage: 'young', minKurus: 2_500_000 },
  { stage: 'baby', minKurus: 1_000_000 },
];

/**
 * Ejderhanın evresi. Ölçü yatırılan tutardır: bugünkü değer düşünce ejderha küçülmez.
 * Yatırım yoksa yumurta henüz çatlamamıştır.
 */
export function dragonStage(investments: readonly Investment[]): DragonStage {
  if (investments.length === 0) return 'egg';
  const { costKurus } = treasureTotals(investments);
  return DRAGON_STAGE_MINIMUMS.find(({ minKurus }) => costKurus >= minKurus)?.stage ?? 'hatchling';
}

/**
 * Yatırımı olan her tür için bir yığın döner. Boyu bugünkü değer belirler:
 * değer düşünce yığın küçülür, ama yatırım durdukça kaybolmaz.
 */
export function treasurePiles(investments: readonly Investment[]): Pile[] {
  return KIND_ORDER.flatMap((kind) => {
    const ofKind = investments.filter((item) => item.kind === kind);
    if (ofKind.length === 0) return [];
    const valueKurus = ofKind.reduce((sum, item) => sum + item.currentValueKurus, 0);
    return [{ kind, size: pileSize(valueKurus), valueKurus }];
  });
}

export function treasureTotals(investments: readonly Investment[]): Totals {
  const costKurus = investments.reduce((sum, item) => sum + item.costKurus, 0);
  const valueKurus = investments.reduce((sum, item) => sum + item.currentValueKurus, 0);
  return { costKurus, valueKurus, profitKurus: valueKurus - costKurus };
}

/** En son alınan en üstte. */
export function newestFirst(investments: readonly Investment[]): Investment[] {
  return [...investments].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
}
