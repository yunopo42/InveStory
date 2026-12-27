import { createStorage } from './async-storage';
import type { Storage } from './types';

/** Hesapsız kullanılan köy. Kur ve altın fiyatı da hesaptan bağımsız olarak burada durur. */
export const storage: Storage = createStorage();

const villages = new Map<string, Storage>();

/** Hesabın bu cihazdaki kopyası. Hesap yoksa cihazın kendi köyü. */
export function storageOf(owner: string | null): Storage {
  if (owner === null) return storage;
  const known = villages.get(owner) ?? createStorage(owner);
  villages.set(owner, known);
  return known;
}

/** Hesabın kopyasını cihazdan siler. Köy hesapta durur, yeniden girilince geri gelir. */
export async function forgetStorage(owner: string): Promise<void> {
  const village = storageOf(owner);
  villages.delete(owner);
  await village.clear();
}

export type {
  ChangeSource,
  Repository,
  Snapshot,
  SnapshotChange,
  Storage,
  SyncPoint,
  VillageDocument,
} from './types';
