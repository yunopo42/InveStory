import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { dayOf } from '@/engine';
import type { ExchangeRates, GoldPrice, MarketPrices } from '@/shared/types';

import { readSavedRates, refreshRates } from './exchange-rates';
import { readSavedGoldPrice, refreshGoldPrice } from './gold-price';

interface Source<T> {
  readSaved: () => Promise<T>;
  /** Saklanan yeterince yeniyse ya da yenisi alınamazsa onu geri verir. */
  refresh: (saved: T, now: string) => Promise<T>;
  /** Uygulama açık kaldıkça ne sıklıkla bakılacağı. Yoksa yalnızca açılışta ve geri dönünce. */
  checkEveryMs?: number;
}

const ratesSource: Source<ExchangeRates> = {
  readSaved: readSavedRates,
  refresh: (saved, now) => refreshRates(saved, dayOf(now)),
};

const goldSource: Source<GoldPrice | null> = {
  readSaved: readSavedGoldPrice,
  refresh: (saved, now) => refreshGoldPrice(saved, now),
  // Alınan fiyat bir saat kullanılır. Sık bakılması, kaynağın dosyasını yenilerken kısa süre yarım
  // cevap vermesindendir: alınamayan fiyat bir saat beklemeden yeniden istenir.
  checkEveryMs: 15 * 1000,
};

/** Cihazda saklanan okunana kadar `undefined`; sonra internetten yenilenir. */
function useSource<T>({ readSaved, refresh, checkEveryMs }: Source<T>): T | undefined {
  const [value, setValue] = useState<T>();

  useEffect(() => {
    let current: { value: T } | null = null;
    let running = false;
    let mounted = true;

    const update = async () => {
      if (running) return;
      running = true;
      try {
        current ??= { value: await readSaved() };
        const { value: saved } = current;
        if (mounted) setValue(() => saved);
        const next = await refresh(saved, new Date().toISOString());
        current = { value: next };
        if (mounted) setValue(() => next);
      } finally {
        running = false;
      }
    };

    update();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    const timer =
      checkEveryMs === undefined
        ? undefined
        : setInterval(() => {
            if (AppState.currentState === 'active') update();
          }, checkEveryMs);
    return () => {
      mounted = false;
      subscription.remove();
      clearInterval(timer);
    };
  }, [readSaved, refresh, checkEveryMs]);

  return value;
}

/**
 * Döviz kurları ve gram altın fiyatı. Cihazda saklananlar okunana kadar `null`.
 * Kaynaklar ayrı yenilenir: biri yanıt vermezse öteki çalışmaya devam eder.
 */
export function useMarketPrices(): MarketPrices | null {
  const rates = useSource(ratesSource);
  const gold = useSource(goldSource);

  return useMemo(
    () => (rates === undefined || gold === undefined ? null : { rates, gold }),
    [rates, gold]
  );
}
