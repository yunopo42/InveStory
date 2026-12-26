import { targetProgress, withBudget } from '@/engine';
import { newId } from '@/shared/format/id';
import { formatTl, readAmount, type AmountResult } from '@/shared/format/money';
import type { Budget, DateString, Kurus, PeriodKey, SavingsTarget, TargetBuildingType } from '@/shared/types';

/** Formdaki hedefi okur. Hedef, şu an birikmiş paradan büyük olmalıdır. */
export function readTarget(input: string, amountKurus: Kurus): AmountResult {
  const result = readAmount(input);
  if (result.kurus === null || result.kurus > amountKurus) return result;
  return { kurus: null, error: `Şu an ${formatTl(amountKurus)} var, hedef bundan büyük olmalı.` };
}

/**
 * Hedefi değiştirir ya da yenisini ekler. Tamamlanmış hedef silinmez: yıldız olarak kalır ve yeni
 * hedef, o an birikmiş paradan başlar.
 */
export function withTarget(
  targets: readonly SavingsTarget[],
  building: TargetBuildingType,
  targetKurus: Kurus,
  amountKurus: Kurus,
  today: DateString
): SavingsTarget[] {
  const { target, reached } = targetProgress(building, targets, amountKurus, today);
  if (target === null || reached) {
    const id = newId('tgt');
    return [...targets, { id, building, targetKurus, fromKurus: amountKurus, since: today }];
  }
  // Para hedef konduğundan beri azaldıysa yeni hedef, başlangıcın altında kalabilir.
  const fromKurus = target.fromKurus < targetKurus ? target.fromKurus : amountKurus;
  return targets.map((item) => (item === target ? { ...item, targetKurus, fromKurus } : item));
}

/**
 * Dönemin günü değişince içinde bulunulan dönem bir geriye kayabilir. Bütçeler ileride kalıp
 * görünmez olmasın diye bu döneme çekilir.
 */
export function pullBudgets(budgets: readonly Budget[], period: PeriodKey): Budget[] {
  return budgets
    .filter((item) => item.month > period)
    .sort((a, b) => a.month.localeCompare(b.month))
    .reduce<Budget[]>(
      (list, { category, limitKurus, ended }) =>
        withBudget(list, category, period, ended ? null : limitKurus),
      budgets.filter((item) => item.month <= period)
    );
}
