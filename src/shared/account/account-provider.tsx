import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { forgetStorage, storage as deviceStorage, storageOf, type Storage } from '@/shared/storage';
import { hasVillage } from '@/shared/storage/document';

import { authErrorText } from './auth-errors';
import { accountsAvailable, supabase, villageApi } from './client';
import { bringVillage, hasUnsent, SyncError, syncVillage, type SyncFailure } from './sync';

/** Cihazda hatırlanan seçim: hesapla mı, hesapsız mı kullanılıyor. */
type Owner = { kind: 'device' } | { kind: 'user'; id: string; email: string };

const OWNER_KEY = 'investory:owner';
/** Arka arkaya gelen değişiklikler tek seferde gönderilir. */
const SEND_AFTER_MS = 1200;
/** Uygulama açıkken öteki cihazdan gelenlere bu sıklıkla bakılır. */
const CHECK_EVERY_MS = 10_000;

/**
 * `loading`: seçim okunuyor, `welcome`: giriş ekranı, `opening`: hesabın köyü ilk kez alınıyor,
 * `ready`: köy açık.
 */
export type AccountStage = 'loading' | 'welcome' | 'opening' | 'ready';

export type SyncState = { state: 'saved' | 'saving' } | { state: 'failed'; reason: SyncFailure };

export interface Credentials {
  email: string;
  password: string;
  /** Bu cihazda hesapsız tutulan köy hesaba taşınsın mı. */
  bring: boolean;
}

/** Boşsa işlem tamam. `text`: kullanıcıya gösterilecek sebep. */
export type AccountResult = { ok: true } | { ok: false; text: string };

interface AccountValue {
  /** Kurulmamış uygulamada giriş hiç gösterilmez. */
  available: boolean;
  stage: AccountStage;
  /** Giriş yapılmadıysa `null`. */
  email: string | null;
  sync: SyncState;
  /** Hesabın köyü ilk kez alınamadıysa sebebi. */
  openFailure: SyncFailure | null;
  /** Bu cihazda hesapsız tutulan kayıtlar var. */
  deviceHasVillage: boolean;
  signIn: (credentials: Credentials) => Promise<AccountResult>;
  signUp: (credentials: Credentials) => Promise<AccountResult>;
  /** Köyü yalnızca bu cihazda tutarak devam eder. */
  continueWithoutAccount: () => Promise<void>;
  /** Hesapsız kullanırken giriş ekranını açar. Kayıtlar durur. */
  openWelcome: () => void;
  retryOpening: () => void;
  /** `force`: gönderilemeyen değişikliklere rağmen çıkar. */
  signOut: (force?: boolean) => Promise<AccountResult>;
  deleteAccount: () => Promise<AccountResult>;
}

const AccountContext = createContext<AccountValue | null>(null);
const StorageContext = createContext<Storage>(deviceStorage);

const reasonOf = (error: unknown): SyncFailure => (error instanceof SyncError ? error.reason : 'offline');
const done: AccountResult = { ok: true };

/** Kimin köyünün açık olduğunu bilir ve hesaptaki köyü cihazla eşitler. */
export function AccountProvider({ children }: { children: ReactNode }) {
  /** Okunana kadar `undefined`, seçim yapılmadıysa `null`. */
  const [owner, setOwner] = useState<Owner | null | undefined>(accountsAvailable ? undefined : { kind: 'device' });
  /** Köyü cihaza alınmış hesap. */
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [openFailure, setOpenFailure] = useState<SyncFailure | null>(null);
  const [bring, setBring] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sync, setSync] = useState<SyncState>({ state: 'saved' });
  const [deviceHasVillage, setDeviceHasVillage] = useState(false);
  const userId = owner?.kind === 'user' ? owner.id : null;

  const choose = useCallback(async (next: Owner | null) => {
    if (next) await AsyncStorage.setItem(OWNER_KEY, JSON.stringify(next));
    else {
      await AsyncStorage.removeItem(OWNER_KEY);
      setDeviceHasVillage(hasVillage(await deviceStorage.document()));
    }
    setOpenFailure(null);
    setOwner(next);
  }, []);

  useEffect(() => {
    if (!accountsAvailable) return;
    const read = async (): Promise<Owner | null> => {
      setDeviceHasVillage(hasVillage(await deviceStorage.document()));
      const saved = await AsyncStorage.getItem(OWNER_KEY);
      return saved === null ? null : (JSON.parse(saved) as Owner);
    };
    read()
      .catch(() => null)
      .then(setOwner);
    // Şifre değişince ya da hesap başka cihazdan silinince oturum düşer.
    const { data } = supabase().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setTimeout(() => choose(null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [choose]);

  // Hesabın köyü: bu cihazda kopyası varsa hemen açılır, yoksa önce hesaptan alınır.
  useEffect(() => {
    if (!userId) return;
    let current = true;
    const store = storageOf(userId);
    const open = async () => {
      const known = (await store.syncPoint.get()) !== null;
      if (!known || bring) await syncVillage(villageApi, store);
      if (bring) {
        await bringVillage(deviceStorage, store);
        await syncVillage(villageApi, store);
        await deviceStorage.clear();
      }
    };
    open()
      .then(() => {
        if (!current) return;
        setBring(false);
        setOpenedId(userId);
      })
      .catch((error: unknown) => {
        if (current) setOpenFailure(reasonOf(error));
      });
    return () => {
      current = false;
    };
  }, [userId, bring, attempt]);

  useEffect(() => {
    if (!openedId || openedId !== userId) return;
    const store = storageOf(openedId);
    let running = false;
    let again = false;
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = async (quiet: boolean) => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      if (!quiet) setSync({ state: 'saving' });
      let next: SyncState = { state: 'saved' };
      try {
        await syncVillage(villageApi, store);
      } catch (error) {
        next = { state: 'failed', reason: reasonOf(error) };
      }
      running = false;
      if (!mounted) return;
      // Eşitlerken eklenen kayıt da gitsin.
      if (again) {
        again = false;
        run(quiet);
        return;
      }
      setSync(next);
    };

    run(true);
    const stop = store.subscribe((source) => {
      if (source !== 'device') return;
      setSync({ state: 'saving' });
      clearTimeout(timer);
      timer = setTimeout(() => run(false), SEND_AFTER_MS);
    });
    const checking = setInterval(() => {
      if (AppState.currentState === 'active') run(true);
    }, CHECK_EVERY_MS);
    // Uygulamadan çıkarken bekleyen değişiklik gider, dönünce yenileri gelir.
    const subscription = AppState.addEventListener('change', () => run(true));
    return () => {
      mounted = false;
      stop();
      clearTimeout(timer);
      clearInterval(checking);
      subscription.remove();
    };
  }, [openedId, userId]);

  const enter = useCallback(
    async (action: () => Promise<{ id: string; email: string } | string>, withDevice: boolean) => {
      try {
        const user = await action();
        if (typeof user === 'string') return { ok: false as const, text: user };
        setBring(withDevice);
        await choose({ kind: 'user', ...user });
        return done;
      } catch (error) {
        return { ok: false as const, text: authErrorText(error) };
      }
    },
    [choose]
  );

  const signIn = useCallback(
    ({ email, password, bring: withDevice }: Credentials) =>
      enter(async () => {
        const { data, error } = await supabase().auth.signInWithPassword({ email, password });
        if (error) throw error;
        return { id: data.user.id, email: data.user.email ?? email };
      }, withDevice),
    [enter]
  );

  const signUp = useCallback(
    ({ email, password, bring: withDevice }: Credentials) =>
      enter(async () => {
        const { data, error } = await supabase().auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session || !data.user) return 'Mailine bir onay bağlantısı gönderdik. Ona dokunduktan sonra giriş yap.';
        return { id: data.user.id, email: data.user.email ?? email };
      }, withDevice),
    [enter]
  );

  const leave = useCallback(
    async (id: string) => {
      await choose(null);
      setOpenedId(null);
      // Ortak kullanılan cihazda kayıtlar kalmasın; köy hesapta duruyor.
      await forgetStorage(id);
      await supabase().auth.signOut({ scope: 'local' }).catch(() => {});
    },
    [choose]
  );

  const signOut = useCallback(
    async (force = false): Promise<AccountResult> => {
      if (!userId) return done;
      if (!force) {
        const store = storageOf(userId);
        await syncVillage(villageApi, store).catch(() => {});
        if (await hasUnsent(store)) {
          return { ok: false, text: 'Son değişikliklerin hesabına gönderilemedi. Şimdi çıkarsan onlar kaybolur.' };
        }
      }
      await leave(userId);
      return done;
    },
    [userId, leave]
  );

  const deleteAccount = useCallback(async (): Promise<AccountResult> => {
    if (!userId) return done;
    const { error } = await supabase().rpc('delete_account');
    if (error) return { ok: false, text: 'Hesabın silinemedi. İnternetini kontrol edip tekrar dene.' };
    await leave(userId);
    return done;
  }, [userId, leave]);

  const continueWithoutAccount = useCallback(() => choose({ kind: 'device' }), [choose]);
  const openWelcome = useCallback(() => {
    choose(null);
  }, [choose]);
  const retryOpening = useCallback(() => {
    setOpenFailure(null);
    setAttempt((count) => count + 1);
  }, []);

  const stage: AccountStage =
    owner === undefined ? 'loading' : owner === null ? 'welcome' : userId && openedId !== userId ? 'opening' : 'ready';
  const email = owner?.kind === 'user' ? owner.email : null;

  const value = useMemo<AccountValue>(
    () => ({
      available: accountsAvailable,
      stage,
      email,
      sync,
      openFailure,
      deviceHasVillage,
      signIn,
      signUp,
      continueWithoutAccount,
      openWelcome,
      retryOpening,
      signOut,
      deleteAccount,
    }),
    [
      stage,
      email,
      sync,
      openFailure,
      deviceHasVillage,
      signIn,
      signUp,
      continueWithoutAccount,
      openWelcome,
      retryOpening,
      signOut,
      deleteAccount,
    ]
  );

  return (
    <AccountContext value={value}>
      {/* Köyler arasında geçerken `ready` hep bozulur; ekranlar sıfırdan açılır, öncekinden bir şey kalmaz. */}
      <StorageContext value={storageOf(userId)}>{children}</StorageContext>
    </AccountContext>
  );
}

export function useAccount(): AccountValue {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount, AccountProvider içinde kullanılmalı.');
  return account;
}

/** Açık köyün deposu. Ekranlar bunu değil `useFinance()` ve `usePreferences()` kullanır. */
export function useStorage(): Storage {
  return useContext(StorageContext);
}
