import { asyncStorage } from './async-storage';
import type { Storage } from './types';

/** Uygulamanın kullandığı depolama. Supabase'e geçerken yalnızca bu satır değişir. */
export const storage: Storage = asyncStorage;

export type { Repository, Snapshot, Storage } from './types';
