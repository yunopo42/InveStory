import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayOf } from '@/engine';
import type { ExchangeRates } from '@/shared/types';

import { readSavedRates, refreshRates } from './exchange-rates';

/**
 * Döviz kurları. Cihazda saklananlar okunana kadar `null`; sonra internetten yenilenir.
 * İnternet yoksa uygulama her öne geldiğinde yeniden denenir.
 */
export function useExchangeRates(): ExchangeRates | null {
  const [rates, setRates] = useState<ExchangeRates | null>(null);

  useEffect(() => {
    let current: ExchangeRates | null = null;
    let running = false;
    let mounted = true;

    const refresh = async () => {
      if (running) return;
      running = true;
      current ??= await readSavedRates();
      if (mounted) setRates(current);
      current = await refreshRates(current, dayOf(new Date().toISOString()));
      if (mounted) setRates(current);
      running = false;
    };

    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return rates;
}
