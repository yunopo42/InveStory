import { calculateVillage } from '@/engine';
import type { BuildingLevel, Investment, InvestmentKind, Kurus } from '@/shared/types';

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

/**
 * Ejderha köydeki yatırım binasıyla aynı seviyededir. Eşikler motorda durur, burada tekrarlanmaz;
 * motorda değişince ejderha da uyar. Yatırım binası yalnızca `investments` listesine bakar,
 * diğer alanlar motorun istediği boş değerlerdir.
 */
export function dragonLevel(investments: readonly Investment[]): BuildingLevel {
  const village = calculateVillage({
    transactions: [],
    budgets: [],
    goals: [],
    investments,
    previousVillage: null,
    now: '2000-01-01T00:00:00.000Z',
  });
  return village.buildings.investment.level;
}

/** En son alınan en üstte. */
export function newestFirst(investments: readonly Investment[]): Investment[] {
  return [...investments].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
}
