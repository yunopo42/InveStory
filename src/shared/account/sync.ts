import { emptyDocument, isSame, readDocument, writeDocument } from '@/shared/storage/document';
import { mergeDocuments } from '@/shared/storage/merge';
import type { Storage } from '@/shared/storage';

/** Hesaptaki köy. Sunucuya nasıl ulaşıldığını eşitleme bilmez. */
export interface VillageApi {
  /** Hesapta köy yoksa `null`, bilinen sürümdeyse `'same'`. */
  load(knownRevision: number): Promise<{ revision: number; data: unknown } | 'same' | null>;
  /** Yeni sürüm. Bu sırada başka bir cihaz yazdıysa `null`; hiçbir şey ezilmez. */
  save(data: Record<string, unknown>, knownRevision: number): Promise<number | null>;
}

/**
 * `offline`: sunucuya ulaşılamadı, `signed-out`: oturum geçersiz, `newer`: köy daha yeni bir sürümle
 * yazılmış, `broken`: kayıtlardan biri okunamıyor, `busy`: başka cihazlar sürekli yazıyor.
 */
export type SyncFailure = 'offline' | 'signed-out' | 'newer' | 'broken' | 'busy';

export class SyncError extends Error {
  constructor(readonly reason: SyncFailure) {
    super(reason);
  }
}

const MAX_ROUNDS = 5;

type LocalVillage = Pick<Storage, 'document' | 'syncPoint' | 'adopt'>;

/** Hesaptaki köyle cihazdakini eşitler: önce gelenleri birleştirir, sonra cihazda değişeni gönderir. */
export async function syncVillage(api: VillageApi, store: LocalVillage): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const point = (await store.syncPoint.get()) ?? { revision: 0, base: emptyDocument };
    const remote = await api.load(point.revision);
    let { revision, base } = point;

    if (remote === null) {
      revision = 0;
      base = emptyDocument;
      await store.syncPoint.set({ revision, base });
    } else if (remote !== 'same') {
      const { document, error } = readDocument(remote.data);
      if (error) throw new SyncError(error);
      revision = remote.revision;
      await store.adopt((current) => mergeDocuments(base, current, document), { revision, base: document });
      base = document;
    }

    const current = await store.document();
    // Bu sırada çıkış yapıldıysa okunan köy yarımdır; hesaba "silindi" diye yazılmaz.
    if ((await store.syncPoint.get())?.revision !== revision) continue;
    if (isSame(current, base)) return;
    const data = writeDocument(current);
    // Okunamayacak bir köy hesaba yazılırsa öteki cihazlar onu hiç açamazdı.
    if (readDocument(data).error) throw new SyncError('broken');
    const saved = await api.save(data, revision);
    if (saved !== null) {
      await store.syncPoint.set({ revision: saved, base: current });
      return;
    }
  }
  throw new SyncError('busy');
}

/** Cihazda hesaba gönderilmemiş bir şey var mı. */
export async function hasUnsent(store: LocalVillage): Promise<boolean> {
  const point = await store.syncPoint.get();
  return !isSame(await store.document(), point?.base ?? emptyDocument);
}

/** Hesapsızken tutulan köyü hesabınkine ekler. Aynı kayıt ikisinde de varsa hesaptaki kalır. */
export async function bringVillage(from: Storage, to: LocalVillage): Promise<void> {
  const device = await from.document();
  await to.adopt((account) => mergeDocuments(emptyDocument, account, device));
}
