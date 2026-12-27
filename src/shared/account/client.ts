import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import { SyncError, type VillageApi } from './sync';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
/** Gizli değildir: uygulamanın içinde durur. Kayıtları veritabanındaki satır kuralları korur. */
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Kurulmamış uygulamada giriş hiç gösterilmez, köy yalnızca cihazda durur. */
export const accountsAvailable = url !== '' && key !== '';

let client: SupabaseClient | null = null;

/** İlk kullanımda kurulur; sayfa sunucuda hazırlanırken tarayıcının deposu yoktur. */
export function supabase(): SupabaseClient {
  client ??= createClient(url, key, {
    auth: {
      storage: AsyncStorage,
      storageKey: 'investory:session',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return client;
}

interface ServerError {
  code?: string;
  message: string;
}

/** Yetki hatası oturumun geçersizliğini gösterir; gerisi bağlantı ya da sunucu sorunudur. */
function failure({ code }: ServerError, status: number): SyncError {
  const signedOut = status === 401 || status === 403 || code === '42501' || code === 'PGRST301';
  return new SyncError(signedOut ? 'signed-out' : 'offline');
}

export const villageApi: VillageApi = {
  async load(knownRevision) {
    const { data: session, error: sessionError } = await supabase().auth.getSession();
    if (!session.session) {
      throw new SyncError(sessionError && isAuthRetryableFetchError(sessionError) ? 'offline' : 'signed-out');
    }
    const latest = await supabase().from('villages').select('revision').maybeSingle();
    if (latest.error) throw failure(latest.error, latest.status);
    if (!latest.data) return null;
    if (latest.data.revision === knownRevision) return 'same';

    const { data, error, status } = await supabase().from('villages').select('revision, data').maybeSingle();
    if (error) throw failure(error, status);
    return data;
  },
  async save(village, known_revision) {
    const { data, error, status } = await supabase().rpc('save_village', { village, known_revision });
    if (error) throw failure(error, status);
    return data;
  },
};
