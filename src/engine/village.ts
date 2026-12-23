import type {
  Budget,
  BuildingState,
  Goal,
  Investment,
  Timestamp,
  Transaction,
  VillageState,
} from '@/shared/types';

import { bankBuilding, totalInvested } from './bank';
import { INVESTMENT_LEVEL_MINIMUMS } from './constants';
import { monthOf } from './month';
import { spendingBuilding } from './spending';

export interface VillageInput {
  transactions: readonly Transaction[];
  budgets: readonly Budget[];
  investments: readonly Investment[];
  goals: readonly Goal[];
  /** Daha önce kaydedilmiş köy yoksa `null`. */
  previousVillage: VillageState | null;
  now: Timestamp;
}

/** Bugünkü değere değil ödenen paraya bakar, fiyat değişimi seviyeyi etkilemez. */
function investmentBuilding(investments: readonly Investment[]): BuildingState {
  const invested = totalInvested(investments);
  const level =
    INVESTMENT_LEVEL_MINIMUMS.find(({ minKurus }) => invested >= minKurus)?.level ?? 1;
  return { type: 'investment', level, condition: 'good' };
}

/** Motorun ana fonksiyonu: kayıtlardan köyün yeni durumunu hesaplar. */
export function calculateVillage({
  transactions,
  budgets,
  investments,
  goals,
  previousVillage,
  now,
}: VillageInput): VillageState {
  const month = monthOf(now);
  return {
    buildings: {
      bank: bankBuilding(transactions, goals, previousVillage?.buildings.bank.level),
      investment: investmentBuilding(investments),
      market: spendingBuilding('market', transactions, budgets, month),
      restaurant: spendingBuilding('restaurant', transactions, budgets, month),
      transport: spendingBuilding('transport', transactions, budgets, month),
    },
    updatedAt: now,
  };
}
