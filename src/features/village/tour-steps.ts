import { buildingPlace, type Place } from './world/places';
import { regionPlaces } from './world/regions';

interface TourStep {
  title: string;
  text: string;
  /** Kameranın gittiği yer; yoksa köyün tamamı görünür. */
  place: Place | null;
}

/** Son adımda ve tanıtım bitince kamera köyün ortasında kalır. */
export const setupPlace: Place = buildingPlace('castle');

const mountain = regionPlaces.find(({ open }) => !open) ?? null;

/** İlk açılıştaki tanıtım. Son adımdan sonra köyün adı ve başlangıç parası sorulur. */
export const tourSteps: readonly TourStep[] = [
  {
    title: 'Burası senin köyün',
    text: 'Yazdığın her gelir ve gider köyde bir harekete dönüşür. Köylüler parayı ait olduğu binaya taşır.',
    place: null,
  },
  {
    title: 'Her harcamanın bir binası var',
    text: 'Market pazara, kira eve gider. Bütçe koyup içinde kaldığın her ay o bina gelişir. Kazandığın seviye geri düşmez.',
    place: buildingPlace('market'),
  },
  {
    title: 'Ejderha hazineni korur',
    text: 'Yatırımların mağarasında birikir. Birikim hedeflerin de köyde gemiye, kuleye ya da heykele dönüşür.',
    place: buildingPlace('investment'),
  },
  ...(mountain
    ? [
        {
          title: 'Bulutların altında yeni adalar',
          text: 'Çevredeki adalar henüz kapalı. Güncellemeler geldikçe bulutlar dağılacak ve köyün büyüyecek.',
          place: mountain,
        },
      ]
    : []),
];
