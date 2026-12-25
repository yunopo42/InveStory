import type {
  Account,
  Budget,
  Contribution,
  ExchangeRates,
  Goal,
  GoldPrice,
  Investment,
  Preferences,
  Transaction,
  Transfer,
  VillageState,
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
  /** Yalnızca kazanılmış bina seviyeleri için gerekir. */
  village: VillageState | null;
}

/** Ekranlar yalnızca bu arayüzü bilir. Supabase uygulaması da bunu karşılayacak. */
export interface Storage {
  accounts: Repository<Account>;
  transactions: Repository<Transaction>;
  transfers: Repository<Transfer>;
  budgets: Repository<Budget>;
  investments: Repository<Investment>;
  goals: Repository<Goal>;
  contributions: Repository<Contribution>;
  village: {
    /** Henüz kaydedilmiş bir köy yoksa `null` döner. */
    get(): Promise<VillageState | null>;
    set(state: VillageState): Promise<void>;
  };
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
  /** Bütün kayıtların yerine bunları koyar: yedekten yükleme ve hepsini silme. Yarıda kalmaz. */
  replaceAll(snapshot: Snapshot): Promise<void>;
}
