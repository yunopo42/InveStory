import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useStorage } from '@/shared/account/account-provider';
import type { Preferences } from '@/shared/types';

import { defaultPreferences } from './default-preferences';

interface PreferencesValue {
  /** Okunana kadar `null`. */
  preferences: Preferences | null;
  update: (change: Partial<Preferences>) => Promise<void>;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const storage = useStorage();
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  /** Arka arkaya gelen iki değişiklik birbirini silmesin diye son hâl burada tutulur. */
  const latest = useRef(defaultPreferences);

  useEffect(() => {
    const read = () =>
      storage.preferences
        .get()
        .then((saved) => ({ ...defaultPreferences, ...saved }))
        // Okunamazsa tanıtım ve kurulum yeniden açılmasın; diğerleri varsayılana döner.
        .catch(() => ({ ...defaultPreferences, tourDone: true, planDone: true }))
        .then((saved) => {
          latest.current = saved;
          setPreferences(saved);
        });
    read();
    return storage.subscribe((source) => {
      if (source === 'account') read();
    });
  }, [storage]);

  const update = useCallback(async (change: Partial<Preferences>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    await storage.preferences.set(next);
    setPreferences(next);
  }, [storage]);

  const value = useMemo(() => ({ preferences, update }), [preferences, update]);
  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences, PreferencesProvider içinde kullanılmalı.');
  return value;
}

/** Köyün ekranda görünen adı. */
export function useVillageName(): string {
  return usePreferences().preferences?.villageName || 'Köyüm';
}
