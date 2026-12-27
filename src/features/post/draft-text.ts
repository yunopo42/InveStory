import type { Draft, DraftKind } from '@/shared/types';

export const draftKindLabels: Record<DraftKind, string> = {
  expense: 'Harcama',
  refund: 'İade',
  income: 'Gelir',
  'card-payment': 'Kart borcu ödemesi',
  cash: 'Nakit çekme',
};

/** Taslağın bakılması gereken yanı. Yoksa `undefined`. */
export function doubtText({ doubts, kind }: Draft): string | undefined {
  if (doubts.includes('kind')) return `${draftKindLabels[kind]} sandım, emin değilim.`;
  if (doubts.includes('category')) return 'Kategorisini bilemedim.';
  if (doubts.includes('date')) return 'Tarihini kontrol et.';
  if (doubts.includes('amount')) return 'Tutarını kontrol et.';
  return undefined;
}

export const isSpendingDraft = ({ kind }: Draft) => kind === 'expense' || kind === 'refund';
export const comesIn = ({ kind }: Draft) => kind === 'income' || kind === 'refund';
