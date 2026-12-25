import { ThemedText } from '@/shared/ui/themed-text';

import { PlacePanel } from './place-panel';

/** Henüz açılmamış bölgenin kartı. */
export function RegionPanel({ name, onClose }: { name: string; onClose: () => void }) {
  return (
    <PlacePanel title={name} meaning="Henüz bulutların altında" onClose={onClose}>
      <ThemedText>
        Bu ada bir güncellemeyle açılacak. O gün bulutlar dağılır, adada yeni yapılar yükselir.
      </ThemedText>
    </PlacePanel>
  );
}
