import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { VillageState } from '@/shared/types';

import { loadVillage } from './load-village';

/** Sekme her açıldığında köyü yeniden okur. Yüklenene kadar `village` `null` olur. */
export function useVillage() {
  const [village, setVillage] = useState<VillageState | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadVillage().then(
        (loaded) => {
          if (!active) return;
          setVillage(loaded);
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

  return { village, failed };
}
