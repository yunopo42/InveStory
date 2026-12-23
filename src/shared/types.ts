/**
 * Bütün özelliklerin paylaştığı tipler. Değişiklikler herkesi etkiler:
 * ayrı ve küçük bir PR ile yapılmalı.
 */

/** Kuruş cinsinden tam sayı. 125,50 TL = 12550. */
export type Kurus = number;

/** Takvim günü, `YYYY-MM-DD`. */
export type DateString = string;

/** Takvim ayı, `YYYY-MM`. */
export type MonthString = string;

/** ISO 8601 zaman damgası, örneğin `2026-12-23T09:00:00.000Z`. */
export type Timestamp = string;

/** `other` hiçbir binaya bağlı değildir. */
export type TransactionCategory = 'market' | 'restaurant' | 'transport' | 'other';

export interface Transaction {
  id: string;
  /** Tutar her zaman pozitiftir, yönü bu alan belirler. */
  type: 'income' | 'expense';
  amountKurus: Kurus;
  category: TransactionCategory;
  note?: string;
  date: DateString;
}

/** Bir kategorinin aylık harcama sınırı. */
export interface Budget {
  id: string;
  category: TransactionCategory;
  limitKurus: Kurus;
  month: MonthString;
}

export type InvestmentKind = 'gold' | 'currency' | 'stock' | 'fund' | 'crypto' | 'other';

export interface Investment {
  id: string;
  name: string;
  kind: InvestmentKind;
  /** Ödenen toplam tutar. */
  costKurus: Kurus;
  /** Bugünkü toplam değer. */
  currentValueKurus: Kurus;
  purchasedAt: DateString;
}

/** Birikim burada tutulmaz; net birikimi `src/engine` hesaplar. */
export interface Goal {
  id: string;
  title: string;
  targetKurus: Kurus;
  dueDate?: DateString;
}

export type BuildingType = 'bank' | 'investment' | 'market' | 'restaurant' | 'transport';

export type BuildingLevel = 1 | 2 | 3 | 4 | 5;

export type BuildingCondition = 'good' | 'neglected';

export interface BuildingState {
  type: BuildingType;
  level: BuildingLevel;
  condition: BuildingCondition;
}

export interface VillageState {
  /** Her bina tam bir kez bulunur. */
  buildings: Record<BuildingType, BuildingState>;
  updatedAt: Timestamp;
}
