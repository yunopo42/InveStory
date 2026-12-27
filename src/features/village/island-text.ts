import type { OptionalIslandId } from '@/shared/types';

interface IslandText {
  /** Kapalı adanın kartı. */
  about: string;
  openLabel: string;
  /** Açma formunun ilk cümlesi. */
  intro: string;
  closeLabel: string;
  closeQuestion: string;
  picture: 'fuel' | 'child';
}

export const islandText: Record<OptionalIslandId, IslandText> = {
  car: {
    about:
      'Araban varsa bu ada senin. Yakıt, bakım, sigorta ve otopark kendi binalarında görünür; Ahır yalnızca toplu taşıma ve taksiyi gösterir.',
    openLabel: 'Arabam var, adayı aç',
    intro:
      'Bulutlar dağılacak ve dört bina kurulacak. İstersen bütçelerini şimdi koy; boş bıraktığın bina ölçülmez.',
    closeLabel: 'Arabamı sattım',
    closeQuestion:
      'Ada yeniden bulutların altına girer. Kayıtların silinmez, geçmiş dönemlerde görünür. Yeni araba giderlerin Ulaşım’a yazılır.',
    picture: 'fuel',
  },
  family: {
    about:
      'Çocuk, okul, ailene verdiğin destek ve hediyeler bu adada kendi binalarında görünür. Hayatında varsa aç.',
    openLabel: 'Adayı aç',
    intro:
      'Bulutlar dağılacak ve dört bina kurulacak. İstersen bütçelerini şimdi koy; boş bıraktığın bina ölçülmez.',
    closeLabel: 'Adayı kapat',
    closeQuestion:
      'Ada yeniden bulutların altına girer. Kayıtların silinmez, geçmiş dönemlerde görünür. Okul giderleri Eğitim’e, diğerleri "Diğer"e yazılır.',
    picture: 'child',
  },
};
