import type {
  Account,
  Budget,
  Contribution,
  Draft,
  ExchangeRates,
  Goal,
  GoldPrice,
  Investment,
  InvestmentSale,
  IslandPeriod,
  MerchantRule,
  Preferences,
  Recurring,
  SavingsTarget,
  Statement,
  Transaction,
  Transfer,
  UpcomingPayment,
} from '@/shared/types';

export interface Repository<T extends { id: string }> {
  list(): Promise<T[]>;
  /** Aynı `id` varsa üzerine yazar, yoksa ekler. */
  save(item: T): Promise<void>;
  /** Kayıt yoksa bir şey yapmaz. */
  remove(id: string): Promise<void>;
}

/** Kullanıcının bütün kayıtları. */
export interface Snapshot {
  accounts: Account[];
  transactions: Transaction[];
  transfers: Transfer[];
  budgets: Budget[];
  investments: Investment[];
  goals: Goal[];
  contributions: Contribution[];
  targets: SavingsTarget[];
  payments: UpcomingPayment[];
  islands: IslandPeriod[];
  /** Onay bekleyenler; para hesaplarına girmez. */
  drafts: Draft[];
  statements: Statement[];
  merchantRules: MerchantRule[];
  recurring: Recurring[];
  sales: InvestmentSale[];
}

/** Değişecek listeler ya da onları son kayıtlardan hesaplayan fonksiyon. */
export type SnapshotChange = Partial<Snapshot> | ((records: Snapshot) => Partial<Snapshot>);

/** Köyün tamamı: kayıtlar ve tercihler. Hesapta bu hâliyle saklanır. */
export interface VillageDocument {
  preferences: Preferences;
  snapshot: Snapshot;
}

/** Hesapla en son eşitlenen hâl. Cihazda sonradan ne değiştiği buna bakarak bulunur. */
export interface SyncPoint {
  /** Hesaptaki köyün sürümü. Hesapta henüz köy yoksa 0. */
  revision: number;
  base: VillageDocument;
}

/** `account`: değişiklik hesaptan geldi, ekranlar yeniden okur. */
export type ChangeSource = 'device' | 'account';

/** Ekranlar kayıtlara bunun üstüne kurulu `useFinance()` ve `usePreferences()` ile ulaşır. */
export interface Storage {
  accounts: Repository<Account>;
  transactions: Repository<Transaction>;
  transfers: Repository<Transfer>;
  budgets: Repository<Budget>;
  investments: Repository<Investment>;
  goals: Repository<Goal>;
  contributions: Repository<Contribution>;
  targets: Repository<SavingsTarget>;
  payments: Repository<UpcomingPayment>;
  islands: Repository<IslandPeriod>;
  drafts: Repository<Draft>;
  statements: Repository<Statement>;
  merchantRules: Repository<MerchantRule>;
  recurring: Repository<Recurring>;
  sales: Repository<InvestmentSale>;
  preferences: {
    /** Henüz kaydedilmediyse `null` döner. */
    get(): Promise<Preferences | null>;
    set(preferences: Preferences): Promise<void>;
  };
  /** Son alınan döviz kurları. Kullanıcının kaydı değildir, yedeğe girmez. */
  exchangeRates: {
    /** Henüz kur alınmadıysa `null` döner. */
    get(): Promise<ExchangeRates | null>;
    set(rates: ExchangeRates): Promise<void>;
  };
  /** Son alınan gram altın fiyatı. Kurlar gibi yedeğe girmez. */
  goldPrice: {
    /** Henüz fiyat alınmadıysa `null` döner. */
    get(): Promise<GoldPrice | null>;
    set(price: GoldPrice): Promise<void>;
  };
  /** Bütün kayıtlar. */
  snapshot(): Promise<Snapshot>;
  /**
   * Verilen listelerin yerine bunları koyar: yedekten yükleme, kurulum ve hepsini silme. Yarıda kalmaz.
   * Fonksiyon verilirse depodaki son kayıtları alır; arada yazılan başka bir kayıt ezilmez.
   */
  replace(change: SnapshotChange): Promise<void>;
  /** Kayıtlar ve tercihler birlikte. */
  document(): Promise<VillageDocument>;
  syncPoint: {
    /** Hesapla hiç eşitlenmediyse `null` döner. */
    get(): Promise<SyncPoint | null>;
    set(point: SyncPoint): Promise<void>;
  };
  /** Hesaptan gelen köyü cihazdaki son hâlle birleştirip yazar. */
  adopt(change: (current: VillageDocument) => VillageDocument, point?: SyncPoint): Promise<void>;
  /** Bu köyü cihazdan siler. */
  clear(): Promise<void>;
  /** Kayıt ya da tercih değişince çağrılır. Dönen fonksiyon bırakır. */
  subscribe(listener: (source: ChangeSource) => void): () => void;
}
