import type { DateString, Kurus, SavingsTarget, TargetBuildingType } from '@/shared/types';

import { accountBalances, type AccountRecords } from './accounts';

export interface TargetProgress {
  /** Geçerli hedef. Hiç konmadıysa `null`. */
  target: SavingsTarget | null;
  /** Şu an biriken toplam. */
  amountKurus: Kurus;
  /** Hedef konduğundan beri alınan yol, 0-100. Aşağı yuvarlanır: 100 yalnızca hedefe ulaşınca görünür. */
  percent: number | null;
  reached: boolean;
  /** Tamamlanan hedefler. Yeni hedef yalnızca önceki tamamlanınca konur. */
  stars: number;
}

/**
 * Bankadaki ve yatırımdaki para. Yatırım hesabında bekleyen nakit yatırıma sayılır. Yatırım, ödenen
 * tutarla ölçülür: fiyat düşünce bina küçülmez, çıkınca da kendiliğinden büyümez.
 */
export function savedAmounts(records: AccountRecords): Record<TargetBuildingType, Kurus> {
  let bank = 0;
  let investment = records.investments.reduce((sum, item) => sum + item.costKurus, 0);
  for (const { account, balanceKurus } of accountBalances(records)) {
    if (account.kind === 'investment') investment += balanceKurus;
    else bank += balanceKurus;
  }
  return { bank, investment };
}

export function targetProgress(
  building: TargetBuildingType,
  targets: readonly SavingsTarget[],
  amountKurus: Kurus,
  today: DateString
): TargetProgress {
  const own = targets.filter((item) => item.building === building);
  const started = own.filter((item) => item.since <= today);
  // Hedeften önceki dönemler ilk hedefe göre ölçülür.
  const target = started.at(-1) ?? own.at(0) ?? null;
  if (target === null) return { target, amountKurus, percent: null, reached: false, stars: 0 };

  const { fromKurus, targetKurus } = target;
  const reached = amountKurus >= targetKurus;
  const percent = Math.floor(((amountKurus - fromKurus) * 100) / (targetKurus - fromKurus));
  return {
    target,
    amountKurus,
    percent: reached ? 100 : Math.max(0, percent),
    reached,
    stars: Math.max(0, started.length - 1) + (reached ? 1 : 0),
  };
}
