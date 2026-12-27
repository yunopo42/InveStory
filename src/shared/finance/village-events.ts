import type { BuildingType, Kurus } from '@/shared/types';

/** Köyde canlandırılacak bir para hareketi. Hesap yapmak için kullanılmaz. */
export interface VillageEvent {
  /** `post`: ekstreden topluca onaylanan kayıtlar. Tek tek oynamaz, tek bir kutlama olur. */
  kind: 'income' | 'expense' | 'transfer' | 'investment' | 'saving' | 'goal-completed' | 'post';
  /** Hareketin gittiği bina. Binası olmayan harcamada `castle`. */
  building: BuildingType;
  /** Hareketin gittiği hedef; `saving` ve `goal-completed` olaylarında. */
  goalId?: string;
  amountKurus: Kurus;
}

/** Köy kapalıyken birikenlerin en fazla bu kadarı oynatılır, açılışta uzun bir geçit olmasın. */
const MAX_WAITING = 3;

type Listener = (event: VillageEvent) => void;

let waiting: VillageEvent[] = [];
let listener: Listener | null = null;

export function emitVillageEvent(event: VillageEvent): void {
  if (listener) listener(event);
  else waiting = [...waiting, event].slice(-MAX_WAITING);
}

/** Köy ekrana gelince dinlemeye başlar, bekleyen olayları hemen alır. Dönen fonksiyon bırakır. */
export function listenVillageEvents(next: Listener): () => void {
  listener = next;
  const missed = waiting;
  waiting = [];
  missed.forEach(next);
  return () => {
    if (listener === next) listener = null;
  };
}
