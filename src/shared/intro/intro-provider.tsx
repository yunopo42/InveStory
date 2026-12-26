import { usePathname } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { AvatarSheet } from '@/shared/avatar/avatar-sheet';
import { useFinance } from '@/shared/finance/finance-provider';
import { usePreferences } from '@/shared/preferences/preferences-provider';

import { IntroCurtain } from './intro-curtain';

/** Açılış yazısının okunabileceği en kısa süre. */
const LEAST_MS = 1900;
/** Köy bir türlü hazır olmazsa perde yine de kalkar. */
const MOST_MS = 9000;

/** `curtain`: bulut perdesi kapalı, `opening`: bulutlar ayrılıyor, `done`: perde kalktı. */
export type IntroPhase = 'curtain' | 'opening' | 'done';

interface IntroValue {
  phase: IntroPhase;
  /** Köy çizilmeye hazır olunca çağrılır. */
  villageReady: () => void;
}

const IntroContext = createContext<IntroValue | null>(null);

/**
 * Uygulamanın açılışı: köy yüklenirken bulutların arasında ejderha uçar, sonra bulutlar ayrılır.
 * Karakter seçilmemişse perde kapalıyken sorulur, köy seçilen karakterle açılır.
 */
export function IntroProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { records, failed } = useFinance();
  const [villageIsReady, setVillageIsReady] = useState(false);
  const [waited, setWaited] = useState(false);
  const [late, setLate] = useState(false);
  const [finished, setFinished] = useState(false);
  const { preferences } = usePreferences();
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    const least = setTimeout(() => setWaited(true), LEAST_MS);
    const most = setTimeout(() => setLate(true), MOST_MS);
    return () => {
      clearTimeout(least);
      clearTimeout(most);
    };
  }, []);

  // Uygulama köyden başka bir sayfayla açıldıysa 3D sahne beklenmez.
  const ready = failed || villageIsReady || (records !== null && pathname !== '/');
  const choosing = waited && !failed && !finished && !asked && preferences?.avatar === null;
  const phase: IntroPhase = finished
    ? 'done'
    : !choosing && ((ready && waited) || late)
      ? 'opening'
      : 'curtain';

  const villageReady = useCallback(() => setVillageIsReady(true), []);
  const value = useMemo(() => ({ phase, villageReady }), [phase, villageReady]);

  return (
    <IntroContext value={value}>
      {children}
      {phase !== 'done' && (
        <IntroCurtain
          opening={phase === 'opening'}
          onSkip={() => setWaited(true)}
          onOpened={() => setFinished(true)}
        />
      )}
      {choosing && <AvatarSheet first onClose={() => setAsked(true)} />}
    </IntroContext>
  );
}

export function useIntro(): IntroValue {
  const intro = useContext(IntroContext);
  if (!intro) throw new Error('useIntro, IntroProvider içinde kullanılmalı.');
  return intro;
}
