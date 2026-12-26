import { categoryLabels } from '@/shared/finance/categories';
import type { DragonState, Goal } from '@/shared/types';

/** Ejderhanın sözü. Suçlamaz, korkutmaz; ne olduğunu ve varsa küçük bir sonraki adımı söyler. */
export function dragonText({ mood, goalId, category }: DragonState, goals: readonly Goal[]): string {
  const goal = goals.find(({ id }) => id === goalId)?.title;
  switch (mood) {
    case 'celebrating':
      return goal ? `"${goal}" tamamlandı! Köyün üstünde bir tur atıyorum.` : 'Bir hedefini tamamladın!';
    case 'excited':
      return goal ? `"${goal}" için para ayırdın, inşaat ilerliyor.` : 'Hedefine para ayırdın, inşaat ilerliyor.';
    case 'happy':
      return 'Bu dönem köyde işler yolunda.';
    case 'concerned':
      return category
        ? `${categoryLabels[category]} bu dönem koyduğun sınırı geçti. İstersen birlikte bakalım.`
        : 'Bir kategori bu dönem sınırını geçti. İstersen birlikte bakalım.';
    case 'tired':
      return 'Hesapların toplamı eksiye düşmüş. Eksik kalan bir gelir kaydı olabilir mi?';
    case 'calm':
      return 'Köy sakin. Yeni bir şey olursa buradayım.';
  }
}
