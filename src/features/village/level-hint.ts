import { SPENT_PERCENTS_FOR_DROPS } from '@/engine';
import { targetHint } from '@/shared/plan/target-text';
import type { BuildingState } from '@/shared/types';

/**
 * Binanın seviyesini neyin değiştirdiği. Metinler `src/engine/README.md` içindeki kuralları anlatır;
 * kural değişirse burayı da güncelle.
 */
export function levelHint(state: BuildingState): string {
  const { type, level, status, percent } = state;
  switch (type) {
    case 'castle':
      return 'Diğer binaların ortalaması. Bütçesi olmayan bina sayılmaz.';
    case 'bank':
    case 'investment':
      return targetHint(state);
    case 'treasury':
      return percent === null
        ? 'Banka ve yatırım hedefi koyunca büyümeye başlar.'
        : `Banka ve yatırım hedeflerinin ortalaması: %${percent}. Dönem değişince sıfırlanmaz.`;
    case 'farm':
      if (!percent) return 'Gelir yazdıkça büyür. Her dönem baştan başlar.';
      return percent >= 100
        ? 'Bu dönemin geliri harcamalarına yetiyor.'
        : `Bu dönemin geliri, bütçenin (bütçe yoksa giderinin) %${percent} kadarını karşılıyor.`;
    default:
      if (status === 'no-budget' || percent === null) return 'Bütçe koyunca bina 5. seviyeden başlar.';
      if (level === 1) return 'Bütçe aşıldı. Yeni dönemde yeniden 5. seviyeden başlar.';
      if (type === 'housing') return 'Kira ve fatura topluca ödenir; ev, bütçe aşılmadıkça yıpranmaz.';
      return level === 2
        ? `Bütçenin %${percent} kadarı harcandı. Aşılırsa bina 1. seviyeye iner.`
        : `Bütçenin %${percent} kadarı harcandı. %${SPENT_PERCENTS_FOR_DROPS[5 - level]} olunca ${level - 1}. seviyeye iner.`;
  }
}
