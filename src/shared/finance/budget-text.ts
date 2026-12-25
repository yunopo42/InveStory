import type { SpendingSummary } from '@/engine';
import { formatTl } from '@/shared/format/money';
import type { ThemeColor } from '@/shared/theme/theme';
import type { BudgetStatus } from '@/shared/types';

export const budgetColors: Record<BudgetStatus, ThemeColor> = {
  'no-budget': 'textSecondary',
  'on-track': 'good',
  'near-limit': 'warning',
  'over-limit': 'danger',
};

/** Harcamanın bütçeye oranı, 0-100. Bütçe yoksa 0. */
export function usedPercent({ spentKurus, budgetKurus }: SpendingSummary): number {
  if (budgetKurus === null) return 0;
  if (budgetKurus === 0) return spentKurus > 0 ? 100 : 0;
  return Math.min(100, Math.floor((spentKurus * 100) / budgetKurus));
}

/** Suçlamadan, yalnızca durumu söyleyen cümle. */
export function budgetText({ status, savedKurus, overBudgetKurus }: SpendingSummary): string {
  switch (status) {
    case 'no-budget':
      return 'Bütçe belirlenmedi';
    case 'on-track':
      return `${formatTl(savedKurus)} kaldı`;
    case 'near-limit':
      return `Sınıra yaklaştın, ${formatTl(savedKurus)} kaldı`;
    case 'over-limit':
      return `Sınırın ${formatTl(overBudgetKurus)} üstünde`;
  }
}
