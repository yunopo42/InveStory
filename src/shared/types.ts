/**
 * Bütün özelliklerin paylaştığı tipler. Değişiklikler herkesi etkiler:
 * ayrı ve küçük bir PR ile yapılmalı.
 */

/** Kuruş cinsinden tam sayı. 125,50 TL = 12550. */
export type Kurus = number;

/** Takvim günü, `YYYY-MM-DD`. */
export type DateString = string;

/**
 * Takip döneminin adı: başladığı ay, `YYYY-MM`. Kullanıcı ayın 15'ini seçtiyse `2026-12`,
 * 15 Aralık - 14 Ocak arasıdır. Günleri `@/engine` içindeki `periodStart` ve `periodEnd` verir.
 */
export type PeriodKey = string;

/** ISO 8601 zaman damgası, örneğin `2026-12-23T09:00:00.000Z`. */
export type Timestamp = string;

export type AccountKind = 'cash' | 'bank' | 'savings' | 'investment';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Kullanıcı hesabı eklerken içinde olan para. Eksi olabilir (kredi kartı borcu gibi). */
  openingBalanceKurus: Kurus;
}

/** `other` hiçbir binaya bağlı değildir. */
export type TransactionCategory =
  | 'market'
  | 'restaurant'
  | 'housing'
  | 'transport'
  | 'education'
  | 'entertainment'
  | 'other';

export type IncomeSource =
  | 'salary'
  | 'scholarship'
  | 'freelance'
  | 'rent'
  | 'dividend'
  | 'investment'
  | 'other';

export interface Transaction {
  id: string;
  /** Tutar her zaman pozitiftir, yönü bu alan belirler. */
  type: 'income' | 'expense';
  amountKurus: Kurus;
  /** Giderin kategorisi. Gelirde her zaman `other`. */
  category: TransactionCategory;
  /** Yalnızca gelirde. */
  incomeSource?: IncomeSource;
  /** Yoksa varsayılan hesap. */
  accountId?: string;
  note?: string;
  date: DateString;
}

/** Kullanıcının kendi hesapları arasındaki para hareketi. Gelir ya da gider değildir. */
export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountKurus: Kurus;
  note?: string;
  date: DateString;
}

/** Bir kategorinin harcama sınırı. Yenisi konana kadar sonraki dönemlerde de geçerlidir. */
export interface Budget {
  id: string;
  category: TransactionCategory;
  limitKurus: Kurus;
  /** Sınırın başladığı dönem. */
  month: PeriodKey;
  /** Kullanıcı sınırı bu dönemden başlayarak kaldırdı; `limitKurus` artık geçerli değildir. */
  ended?: boolean;
}

/** Hedefi olan, dönem değişince sıfırlanmayan binalar. */
export type TargetBuildingType = 'bank' | 'investment';

/** Bankada ya da yatırımda ulaşılmak istenen toplam. Son eklenen geçerlidir, öncekiler tamamlanmıştır. */
export interface SavingsTarget {
  id: string;
  building: TargetBuildingType;
  targetKurus: Kurus;
  /** Hedef konduğunda orada olan para. İlerleme buradan ölçülür, bina bu yüzden 1. seviyede başlar. */
  fromKurus: Kurus;
  since: DateString;
}

export type InvestmentKind = 'gold' | 'currency' | 'stock' | 'fund' | 'crypto' | 'other';

/** Günlük kuru çekilen para birimleri. */
export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

/** Bir para biriminin son alınan günlük kuru. */
export interface ExchangeRate {
  /** 1 birimin TL karşılığı, örneğin 51.604. */
  tryPerUnit: number;
  /** Kurun ait olduğu gün. Hafta sonu ve tatilde son iş günüdür. */
  date: DateString;
  /** Kurun kaynaktan alındığı gün. */
  fetchedOn: DateString;
}

/** Hiç alınamamış para birimi bulunmaz. */
export type ExchangeRates = Partial<Record<CurrencyCode, ExchangeRate>>;

/** Gram altının son alınan fiyatı. */
export interface GoldPrice {
  /** 1 gramın TL alış fiyatı (bozdurunca ele geçen), örneğin 6034.43. */
  tryPerGram: number;
  /** Fiyatın ait olduğu an, Türkiye saatiyle `YYYY-MM-DD HH:mm`. */
  pricedAt: string;
  /** Fiyatın kaynaktan alındığı an. */
  fetchedAt: Timestamp;
}

/** Kaynaklardan son alınan fiyatlar. İkisi birbirinden bağımsız yenilenir. */
export interface MarketPrices {
  rates: ExchangeRates;
  /** Hiç alınamadıysa `null`. */
  gold: GoldPrice | null;
}

export interface Investment {
  id: string;
  name: string;
  kind: InvestmentKind;
  /** Ödenen toplam tutar. */
  costKurus: Kurus;
  /**
   * Bugünkü toplam değer. Kullanıcı girer; aşağıdaki miktarlardan biri ve fiyatı varsa
   * `FinanceProvider` hesaplar, kayıttaki değer yalnızca fiyat yokken kullanılır.
   */
  currentValueKurus: Kurus;
  /** Yalnızca `kind` `currency` iken ve `currencyAmountCents` ile birlikte. */
  currency?: CurrencyCode;
  /** Döviz miktarı, birimin yüzde biri cinsinden tam sayı. 100,50 USD = 10050. */
  currencyAmountCents?: number;
  /**
   * Gram altının miktarı, gramın yüzde biri cinsinden tam sayı. 2,50 gr = 250. Yalnızca `kind` `gold`
   * iken; çeyrek ve bilezik gibi değeri elle girilen altında bulunmaz.
   */
  goldCentigrams?: number;
  /** Paranın çıktığı hesap. Yoksa varlık uygulamadan önce alınmıştır, hesapları etkilemez. */
  accountId?: string;
  purchasedAt: DateString;
}

/** Hedefin köyde hangi yapı olarak yükseldiği. */
export type GoalStructure = 'ship' | 'tower' | 'statue';

/** Biriken tutar burada tutulmaz, `Contribution` kayıtlarından hesaplanır. */
export interface Goal {
  id: string;
  title: string;
  targetKurus: Kurus;
  dueDate?: DateString;
  /** Yoksa `statue`. */
  structure?: GoalStructure;
}

/** Hedefe ayrılan para. Harcama değildir, para hesapta kalır. */
export interface Contribution {
  id: string;
  goalId: string;
  /** Hedeften geri alınan para eksidir. */
  amountKurus: Kurus;
  date: DateString;
}

/** Her harcama kategorisinin aynı adlı bir binası vardır. */
export type SpendingBuildingType = Exclude<TransactionCategory, 'other'>;

export type BuildingType =
  | 'castle'
  | 'bank'
  | 'treasury'
  | 'investment'
  | 'farm'
  | SpendingBuildingType;

export type BuildingLevel = 1 | 2 | 3 | 4 | 5;

/** `no-budget` uyarı değildir: kullanıcı bu kategoriye henüz sınır koymamıştır. */
export type BudgetStatus = 'no-budget' | 'on-track' | 'near-limit' | 'over-limit';

export interface BuildingState {
  type: BuildingType;
  level: BuildingLevel;
  /** Harcama binası olmayanlarda her zaman `on-track`. */
  status: BudgetStatus;
  /**
   * Seviyeyi belirleyen yüzde: harcama binasında harcanan bütçe (100'ü geçebilir), bankada, yatırımda ve
   * hazinede hedefe ulaşma, çiftlikte gelirin bütçeyi karşılama oranı. Ölçülemiyorsa ve kalede `null`.
   */
  percent: number | null;
  /** Tamamlanan hedef sayısı. Yalnızca banka ve yatırımda sıfırdan büyük olur. */
  stars: number;
}

/** Seçilebilen karakterler. Resimleri `assets/images/avatars` altındadır. */
export type AvatarId = 'skater' | 'maker' | 'rambler' | 'fan' | 'city';

/** Kayıt olmayan seçimler. */
export interface Preferences {
  /** Boşsa "Köyüm" görünür. */
  villageName: string;
  /** İlk açılıştaki tanıtım izlendi ya da geçildi. */
  tourDone: boolean;
  /** Dönemin başladığı gün, 1-31. */
  periodStartDay: number;
  /** Dönem, hedef ve bütçe kurulumu tamamlandı. */
  planDone: boolean;
  /** Kullanıcının köyde en son gördüğü dönemin ilk günü. Yenisi başlayınca haber verilir. */
  seenPeriodStart: DateString | null;
  /** Seçilmemişse `null`. */
  avatar: AvatarId | null;
}

export type DragonMood = 'happy' | 'calm' | 'excited' | 'concerned' | 'tired' | 'celebrating';

export interface DragonState {
  mood: DragonMood;
  /** Ruh hâlinin sebebi olan hedef. */
  goalId?: string;
  /** Ruh hâlinin sebebi olan kategori. */
  category?: TransactionCategory;
}

export interface VillageState {
  /** Her bina tam bir kez bulunur. */
  buildings: Record<BuildingType, BuildingState>;
  dragon: DragonState;
}
