import { regionPlaces } from './regions';

/** Açılışta köyü örten bulutlar. */
export const HOME = 'home';
/** Haritanın kenarı; hiç dağılmaz. */
export const RIM = 'rim';

/** `clouds.glb` içindeki parçalar. */
export const SHAPES = ['cloud_a', 'cloud_b', 'cloud_c'] as const;

export interface Cloud {
  cover: string;
  shape: number;
  x: number;
  y: number;
  height: number;
  size: number;
  /** Sallanmanın başlangıcı; bulutlar hep birlikte kıpırdamasın. */
  phase: number;
  /** Dağılırken gideceği yön. */
  away: { x: number; y: number };
}

/** Aynı tohum hep aynı diziyi verir; bulutlar her açılışta aynı yerdedir. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Haritadaki bütün bulutlar: kapalı bölgelerin üstü, haritanın kenarı ve açılış örtüsü. */
export function placeClouds(): Cloud[] {
  const random = randomFrom(77);
  const between = (min: number, max: number) => min + (max - min) * random();
  const clouds: Cloud[] = [];
  const add = (cover: string, x: number, y: number, height: number, size: number, from: { x: number; y: number }) => {
    const distance = Math.hypot(x - from.x, y - from.y) || 1;
    clouds.push({
      cover,
      shape: Math.floor(random() * SHAPES.length),
      x,
      y,
      height,
      size,
      phase: random() * Math.PI * 2,
      away: { x: (x - from.x) / distance, y: (y - from.y) / distance },
    });
  };

  for (const { id, x, y, half } of regionPlaces) {
    const radius = half * Math.SQRT2;
    // Büyük ada daha çok bulut ister.
    const wide = radius / 3.2;
    // Ortası seyrek kalır ki adanın en yüksek yeri bulutların arasından görünsün.
    for (const [part, usual, height] of wide > 1.3
      ? [[0.16, 2, 0.8], [0.46, 5, 0.7], [0.76, 8, 0.45], [1.04, 11, 0.1]]
      : [[0.42, 5, 0.7], [0.8, 11, 0.5], [1.18, 15, 0.1]]) {
      const count = Math.round(usual * wide);
      const start = random() * Math.PI;
      for (let i = 0; i < count; i += 1) {
        const angle = start + ((i + between(-0.25, 0.25)) / count) * Math.PI * 2;
        const reach = radius * part * between(0.9, 1.1);
        add(id, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, height + between(-0.2, 0.3), between(1.25, 1.85) * Math.sqrt(wide), { x, y });
      }
    }
  }
  // Kenar, ekran yönlerinde bir elips çizer.
  for (const [scale, count, size] of [[1, 46, 2.4], [1.17, 42, 3.4], [1.42, 38, 4.8], [1.78, 34, 6.6]]) {
    for (let i = 0; i < count; i += 1) {
      const angle = ((i + between(-0.3, 0.3)) / count) * Math.PI * 2;
      const right = Math.cos(angle) * 21 * scale + 1.4;
      const depth = Math.sin(angle) * 32 * scale + 3.2;
      const x = (right - depth) * Math.SQRT1_2;
      const y = (right + depth) * Math.SQRT1_2;
      add(RIM, x, y, between(-0.2, 0.6), size * between(0.85, 1.2), { x: 0, y: 0 });
    }
  }
  for (let i = 0; i < 40; i += 1) {
    const angle = i * 2.4;
    const reach = Math.sqrt((i + 0.5) / 40);
    const right = Math.cos(angle) * reach * 9;
    const depth = Math.sin(angle) * reach * 17;
    add(HOME, (right - depth) * Math.SQRT1_2, (right + depth) * Math.SQRT1_2, between(3.4, 4.6), between(2, 2.8), { x: 0, y: 0 });
  }
  return clouds;
}
