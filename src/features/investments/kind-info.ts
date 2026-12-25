import type { InvestmentKind } from '@/shared/types';

/** Türlerin ekranda görünen adları. */
export const kindLabels: Record<InvestmentKind, string> = {
  gold: 'Altın',
  currency: 'Döviz',
  fund: 'Fon',
  stock: 'Hisse',
  crypto: 'Kripto',
  other: 'Diğer',
};
