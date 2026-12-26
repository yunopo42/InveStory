import type {
  Account,
  Budget,
  Contribution,
  ExchangeRates,
  Goal,
  GoldPrice,
  Investment,
  Preferences,
  SavingsTarget,
  Transaction,
  Transfer,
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
  targets: Repository<SavingsTarget>;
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
  /** Verilen listelerin yerine bunları koyar: yedekten yükleme, kurulum ve hepsini silme. Yarıda kalmaz. */
  replace(lists: Partial<Snapshot>): Promise<void>;
}
