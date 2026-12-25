import type { ReactNode } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';

/** Ekran açılırken sırayla aşağıdan beliren bölüm. Hareket azaltılmışsa doğrudan görünür. */
export function Appear({ order, children }: { order: number; children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(360).delay(120 + Math.min(order, 6) * 70)}>
      {children}
    </Animated.View>
  );
}
