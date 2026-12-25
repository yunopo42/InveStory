import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { formatTl } from '@/shared/format/money';
import type { Kurus } from '@/shared/types';

import { ThemedText, type ThemedTextProps } from './themed-text';

const DURATION = 800;

/** Değişince eskisinden yenisine doğru sayan tutar. Ekran okuyucu yalnızca son hâlini söyler. */
export function CountUp({ kurus, ...props }: { kurus: Kurus } & ThemedTextProps) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  const last = useRef(0);

  useEffect(() => {
    if (still) return;
    const from = last.current;
    let begin: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      begin ??= now;
      const part = Math.min(1, (now - begin) / DURATION);
      const eased = 1 - (1 - part) ** 3;
      // Sayarken kuruşlar titremesin diye tam liraya yuvarlanır.
      last.current = part === 1 ? kurus : Math.round((from + (kurus - from) * eased) / 100) * 100;
      setShown(last.current);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [kurus, still]);

  return (
    <ThemedText accessibilityLabel={formatTl(kurus)} {...props}>
      {formatTl(still ? kurus : shown)}
    </ThemedText>
  );
}
