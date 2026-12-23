import type { BuildingLevel, Kurus } from '@/shared/types';

/** Harcama binalarında başlanan her 1.000 TL bir kattır. */
export const KURUS_PER_FLOOR: Kurus = 100_000;

export const MAX_LEVEL = 5;

/** Net birikimin hedeflere oranı en az bu yüzde olunca banka o seviyeye çıkar. */
export const BANK_LEVEL_PERCENTS: readonly { level: BuildingLevel; percent: number }[] = [
  { level: 5, percent: 100 },
  { level: 4, percent: 75 },
  { level: 3, percent: 50 },
  { level: 2, percent: 25 },
];

/**
 * Yatırılan toplam para en az bu tutar olunca yatırım binası o seviyeye çıkar.
 * Geçici değerler: Rana ve Sena birlikte kesinleştirecek.
 */
export const INVESTMENT_LEVEL_MINIMUMS: readonly { level: BuildingLevel; minKurus: Kurus }[] = [
  { level: 5, minKurus: 5_000_000 },
  { level: 4, minKurus: 2_500_000 },
  { level: 3, minKurus: 1_000_000 },
  { level: 2, minKurus: 1 },
];

/** Ay, Türkiye saatine göre değişir (UTC+3, yaz saati yok). */
export const TURKEY_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;
