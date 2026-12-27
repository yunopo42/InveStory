import type { TransactionCategory } from '@/shared/types';

/** Harcama bütçenin bu yüzdesine gelince bina "sınıra yakın" görünür. */
export const NEAR_LIMIT_PERCENT = 80;

/** Kira, sigorta ve kreş ücreti gibi tek seferde ödenenler. Binaları bütçe içinde yıpranmaz. */
export const LUMP_SUM_CATEGORIES: readonly TransactionCategory[] = ['housing', 'insurance', 'school'];

/**
 * Harcama binası her dönem 5. seviyede başlar. Harcama bütçenin bu yüzdelerine ulaştıkça birer seviye
 * düşer, bütçe aşılınca 1. seviyeye iner.
 */
export const SPENT_PERCENTS_FOR_DROPS = [50, 75, 90] as const;

/** Banka, yatırım, hazine ve çiftlik: hedefin bu yüzdelerinde 2, 3, 4 ve 5. seviye. */
export const TARGET_PERCENTS_FOR_LEVELS = [25, 50, 75, 100] as const;

/** Hedef tamamlanınca ejderha bu kadar gün kutlar. */
export const CELEBRATION_DAYS = 7;

/** Hedefe para ayrılınca ejderha bu kadar gün heyecanlı kalır. */
export const EXCITEMENT_DAYS = 3;

/** Gün, Türkiye saatine göre değişir (UTC+3, yaz saati yok). */
export const TURKEY_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;
