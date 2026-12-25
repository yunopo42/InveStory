import type { InvestmentKind } from '@/shared/types';

/** Metro yalnızca sabit yazılmış `require` yollarını bulur; yolu değişkenle kurma. */
export const pileImages: Record<InvestmentKind, number> = {
  gold: require('./pile-gold.svg'),
  currency: require('./pile-currency.svg'),
  fund: require('./pile-fund.svg'),
  stock: require('./pile-stock.svg'),
  crypto: require('./pile-crypto.svg'),
  other: require('./pile-other.svg'),
};

export const dragonImages: Record<'sleeping' | 'awake', number> = {
  sleeping: require('./dragon-sleeping.svg'),
  awake: require('./dragon-awake.svg'),
};

export const caveWallImage: number = require('./cave-wall.svg');
