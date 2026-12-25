import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { storage } from '@/shared/storage';
import type { Investment } from '@/shared/types';

/** Sekme her açıldığında yatırımları yeniden okur. Yüklenene kadar `investments` `null` olur. */
export function useInvestments() {
  const [investments, setInvestments] = useState<Investment[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      storage.investments.list().then(
        (loaded) => {
          if (!active) return;
          setInvestments(loaded);
          setFailed(false);
        },
        () => {
          if (active) setFailed(true);
        }
      );
      return () => {
        active = false;
      };
    }, [])
  );

  const save = async (investment: Investment) => {
    await storage.investments.save(investment);
    setInvestments(await storage.investments.list());
  };

  const remove = async (id: string) => {
    await storage.investments.remove(id);
    setInvestments(await storage.investments.list());
  };

  return { investments, failed, save, remove };
}
