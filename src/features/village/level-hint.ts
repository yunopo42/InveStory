import type { BuildingState } from '@/shared/types';

const number = (value: number) => String(value).replace('.', ',');

/**
 * Sonraki seviye için gereken. Metinler `src/engine/README.md` içindeki kuralları anlatır;
 * kural değişirse burayı da güncelle.
 */
export function levelHint({ type, level, status, next }: BuildingState): string {
  if (level === 5) return 'En yüksek seviyede.';
  if (type === 'castle') return 'Diğer binaların ortalama seviyesiyle birlikte yükselir.';
  if (next === null) {
    return level === 1 && status === 'no-budget'
      ? 'Bu kategoriye bütçe koyunca 2. seviyeye çıkar.'
      : 'Kazandığın seviye korunuyor, geri düşmez.';
  }
  const progress = `${number(next.current)} / ${number(next.target)}`;
  switch (type) {
    case 'bank':
      return `Paran ${number(next.current)} aylık giderini karşılıyor. Sonraki seviye ${number(next.target)} ayda.`;
    case 'treasury':
      return `Geliri giderinden fazla olan ay: ${progress}`;
    case 'farm':
      return `Gelir yazdığın ay: ${progress}`;
    case 'investment':
      return `Farklı yatırım türü: ${progress}. Seviye, yatırdığın tutara bakmaz.`;
    default:
      return `Bütçe içinde kapanan ay: ${progress}`;
  }
}
