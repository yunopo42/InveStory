/** Harcama bütçenin bu yüzdesine gelince bina "sınıra yakın" görünür. */
export const NEAR_LIMIT_PERCENT = 80;

/** Harcama binası bütçe konunca 2 olur, bütçe içinde kapanan ay sayısı buna ulaşınca 3, 4 ve 5. */
export const GOOD_MONTHS_FOR_LEVELS = [1, 3, 6] as const;

/** Çiftlik (gelir kaydı olan ay) ve hazine (artıda kapanan ay) için 2, 3, 4 ve 5. seviyeler. */
export const HABIT_MONTHS_FOR_LEVELS = [1, 3, 6, 12] as const;

/** Banka: hesaplardaki para kaç aylık gideri karşılıyor. 3-6 ay, acil durum fonu için yaygın ölçüdür. */
export const CUSHION_MONTHS_FOR_LEVELS = [0.5, 1, 3, 6] as const;

/** Yatırım: kaç farklı varlık türü var. Tutara bakmaz, daha çok yatırmaya özendirmez. */
export const INVESTMENT_KINDS_FOR_LEVELS = [1, 2, 3, 4] as const;

/** Aylık gider ortalaması en fazla bu kadar tamamlanmış aya bakar. */
export const AVERAGE_EXPENSE_MONTHS = 3;

/** Hedef tamamlanınca ejderha bu kadar gün kutlar. */
export const CELEBRATION_DAYS = 7;

/** Hedefe para ayrılınca ejderha bu kadar gün heyecanlı kalır. */
export const EXCITEMENT_DAYS = 3;

/** Ay ve gün, Türkiye saatine göre değişir (UTC+3, yaz saati yok). */
export const TURKEY_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;
