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

/** `card` kredi kartıdır: harcadıkça bakiyesi eksiye iner, borcu ödeyince sıfıra döner. */
export type AccountKind = 'cash' | 'bank' | 'savings' | 'investment' | 'card';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Kullanıcı hesabı eklerken içinde olan para. Eksi olabilir (kredi kartı borcu gibi). */
  openingBalanceKurus: Kurus;
  /**
   * Açılış parasının sayıldığı gün. Daha eski kayıtlar o tutarın içindedir, bakiyeyi yeniden değiştirmez.
   * Yoksa hesabın bütün kayıtları sayılır.
   */
  openingDate?: DateString;
}

/** Yalnızca Araba Adası açıkken seçilebilen kategoriler. */
export type CarCategory = 'fuel' | 'repair' | 'insurance' | 'tolls';

/** Yalnızca Aile Adası açıkken seçilebilen kategoriler. */
export type FamilyCategory = 'child' | 'school' | 'support' | 'gifts';

/** `other` hiçbir binaya bağlı değildir. Kategorinin adası `@/engine` içindeki `islandOf` ile bulunur. */
export type TransactionCategory =
  | 'market'
  | 'restaurant'
  | 'housing'
  | 'transport'
  | 'education'
  | 'entertainment'
  | 'health'
  | 'clothing'
  | CarCategory
  | FamilyCategory
  | 'other';

export type IncomeSource =
  | 'salary'
  | 'scholarship'
  | 'freelance'
  | 'rent'
  | 'dividend'
  | 'investment'
  | 'other';

/** Taksitli alışverişin hangi taksidi olduğu: 6 taksidin 3.'sü. */
export interface Installment {
  number: number;
  count: number;
}

export interface Transaction {
  id: string;
  /** Tutar her zaman pozitiftir, yönü bu alan ve `refund` belirler. */
  type: 'income' | 'expense';
  /**
   * Yalnızca giderde. Para geri gelmiştir: kategorinin harcamasını azaltır, gelir sayılmaz.
   */
  refund?: true;
  /** Yalnızca giderde. Tutar alışverişin tamamı değil, yalnızca bu taksittir. */
  installment?: Installment;
  amountKurus: Kurus;
  /** Giderin kategorisi. Gelirde her zaman `other`. */
  category: TransactionCategory;
  /** Yalnızca gelirde. */
  incomeSource?: IncomeSource;
  /** Yoksa varsayılan hesap. */
  accountId?: string;
  note?: string;
  /** Her ay tekrarlayan kaydın bu ayki hâli. */
  recurringId?: string;
  /** Kartın dökümü bilinmeyen harcamasının yerine durur; ekstreden satırlar geldikçe küçülür. */
  placeholder?: true;
  date: DateString;
}

/** Her ay aynı gün kendiliğinden eklenen gelir ya da gider: maaş, kira, abonelik. */
export interface Recurring {
  id: string;
  type: Transaction['type'];
  amountKurus: Kurus;
  category: TransactionCategory;
  /** Yalnızca gelirde. */
  incomeSource?: IncomeSource;
  /** Yoksa varsayılan hesap. */
  accountId?: string;
  note?: string;
  /** Ayın günü, 1-31. Kısa ayda ayın son günüdür. */
  day: number;
  /** Eklenen son ay (`YYYY-MM`). Sonraki aylar günü gelince eklenir. */
  lastMonth: PeriodKey;
}

/** Kullanıcının kendi hesapları arasındaki para hareketi, kart borcunu ödemek de budur. Gelir ya da gider değildir. */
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

/** Satılmış yatırım ya da onun satılan parçası. Kalan parça `Investment` olarak durur. */
export interface InvestmentSale {
  id: string;
  /** Satış geri alınırsa parçanın döneceği yatırım. Tamamı satıldıysa artık yoktur. */
  investmentId: string;
  name: string;
  kind: InvestmentKind;
  /** Satılan parçaya alışta ödenen tutar. */
  costKurus: Kurus;
  /** Satıştan ele geçen para. Aradaki fark gelir ya da gider sayılmaz. */
  proceedsKurus: Kurus;
  currency?: CurrencyCode;
  currencyAmountCents?: number;
  goldCentigrams?: number;
  /** Alışın ödendiği hesap. Yoksa varlık uygulamadan önce alınmıştır. */
  paidFromAccountId?: string;
  purchasedAt: DateString;
  /** Paranın girdiği hesap. */
  accountId: string;
  soldOn: DateString;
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

/** Hedefe ya da yaklaşan ödemeye ayrılan para. Harcama değildir, para hesapta kalır. */
export interface Contribution {
  id: string;
  /** Hedefin ya da yaklaşan ödemenin kimliği. */
  goalId: string;
  /** Hedeften geri alınan para eksidir. */
  amountKurus: Kurus;
  date: DateString;
}

/**
 * Yılda bir iki kez gelen, bilinen ödeme (kasko, vergi). Her dönem bir parçası ayrılır; ayrılan para
 * `Contribution` kayıtlarındadır. Ödenince ayrılan tutar o dönemin bütçesine eklenir.
 */
export interface UpcomingPayment {
  id: string;
  title: string;
  category: TransactionCategory;
  amountKurus: Kurus;
  dueDate: DateString;
  /** Ödendiği gün. Yoksa bekliyordur. */
  paidOn?: DateString;
}

/** Hayattaki bir değişiklikle açılıp kapanan adalar. */
export type OptionalIslandId = 'car' | 'family';

/** `home` Ana Köy, `dragon` Ejderha Adası. İkisi her zaman açıktır. */
export type IslandId = 'home' | 'dragon' | OptionalIslandId;

/** Bir adanın açık kaldığı süre. Kapanıp yeniden açılan adanın birden çok kaydı olur. */
export interface IslandPeriod {
  id: string;
  island: OptionalIslandId;
  openedOn: DateString;
  /** Ada bu günden başlayarak kapalıdır. Yoksa açıktır. */
  closedOn?: DateString;
}

/** Ekstrenin ya da mailin bir satırının ne olduğu. `card-payment` ve `cash` hesaplar arası transferdir. */
export type DraftKind = 'expense' | 'refund' | 'income' | 'card-payment' | 'cash';

/** Taslakta kullanıcının bakması gereken alanlar. */
export type DraftDoubt = 'kind' | 'category' | 'date' | 'amount';

/** Onay bekleyen satır. Para değildir: onaylanana kadar bakiyeyi, bütçeyi ve köyü değiştirmez. */
export interface Draft {
  id: string;
  /** Geldiği `Statement`. */
  statementId: string;
  kind: DraftKind;
  amountKurus: Kurus;
  date: DateString;
  /** Okunur hâle getirilmiş işyeri adı ya da açıklama. */
  title: string;
  /** Giderin ve iadenin kategorisi, diğerlerinde `other`. */
  category: TransactionCategory;
  /** Paranın girdiği ya da çıktığı hesap. */
  accountId: string;
  installment?: Installment;
  doubts: DraftDoubt[];
  /** Aynı harcama olabilecek mevcut kayıtlar. Boş değilse önce kullanıcıya sorulur. */
  candidates: string[];
}

export type StatementSource = 'file' | 'text' | 'mail';

/** Okunmuş ekstre. Aslı saklanmaz, yalnızca ne okunduğu kalır. */
export interface Statement {
  /** İçeriğinden üretilir: aynı ekstre ikinci kez gelirse tanınır. */
  id: string;
  title: string;
  source: StatementSource;
  accountId: string;
  receivedOn: DateString;
  /** Okunan satır sayısı ve bunlardan zaten kayıtlı olanlar. */
  lineCount: number;
  knownCount: number;
  /** Satırların toplamı ekstrede yazanı tutmadı. */
  incomplete?: true;
  /** Mailden kendiliğinden geldi: eşleşen giderlerin hesabı henüz sorulmadı. */
  matchedIds?: string[];
  /** Kart hesabı henüz yoktu; ilk onayda bu borçla açılır. */
  cardDebtKurus?: Kurus;
}

/** Kullanıcının onayladığı işyerinin kategorisi. Aynı işyeri bir daha sorulmaz. */
export interface MerchantRule {
  id: string;
  /** Küçük harfli, Türkçe harfsiz ad. */
  merchant: string;
  category: TransactionCategory;
}

/** Her harcama kategorisinin aynı adlı bir binası vardır. */
export type SpendingBuildingType = Exclude<TransactionCategory, 'other'>;

export type BuildingType =
  | 'castle'
  | 'bank'
  | 'treasury'
  | 'investment'
  | 'farm'
  /** Posta Kulesi: onay bekleyen taslaklar. Seviyesi yoktur. */
  | 'post'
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

/** Ekstre maillerinin geldiği kişisel adres. */
export interface Mailbox {
  address: string;
  /** Mailleri yalnızca bu anahtar açar. Yedek dosyasına yazılmaz, kimseye gösterilmez. */
  token: string;
}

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
  /** Araba Adası bir kez önerildi. Öneri tekrarlanmaz, kullanıcı adayı haritadan açabilir. */
  carIslandHinted: boolean;
  /** Mailden otomatik alma kapalıysa `null`. */
  mailbox: Mailbox | null;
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
  /** Açık adalar: Ana Köy, Ejderha Adası, sonra açılış sırasıyla diğerleri. */
  islands: IslandId[];
  /** Her bina tam bir kez bulunur. Kapalı adanın binaları da vardır ama hiçbir hesaba katılmaz. */
  buildings: Record<BuildingType, BuildingState>;
  dragon: DragonState;
}
