import type { Budget, Goal, Investment, Transaction, VillageState } from '@/shared/types';

export interface Repository<T extends { id: string }> {
  list(): Promise<T[]>;
  /** Aynı `id` varsa üzerine yazar, yoksa ekler. */
  save(item: T): Promise<void>;
  /** Kayıt yoksa bir şey yapmaz. */
  remove(id: string): Promise<void>;
}

/** Ekranlar yalnızca bu arayüzü bilir. Supabase uygulaması da bunu karşılayacak. */
export interface Storage {
  transactions: Repository<Transaction>;
  budgets: Repository<Budget>;
  investments: Repository<Investment>;
  goals: Repository<Goal>;
  village: {
    /** Henüz kaydedilmiş bir köy yoksa `null` döner. */
    get(): Promise<VillageState | null>;
    set(state: VillageState): Promise<void>;
  };
}
