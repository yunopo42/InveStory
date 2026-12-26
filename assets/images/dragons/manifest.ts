import type { Picture } from '@/assets/images/places/manifest';

/** Ejderhanın büyüme evreleri: kapalı yumurta, yumurtadan çıkan yavru, bebek, genç ve güçlü ejder. */
export type DragonStage = 'egg' | 'hatchling' | 'baby' | 'young' | 'strong';

/** Karelerin dizilişi `tools/models/hatch.py` ile aynıdır: soldan sağa, yukarıdan aşağıya. */
const loop =
  (span: number, ground: number, duration = 3400) =>
  (source: number): Picture => ({
    source,
    span,
    ground,
    frames: { count: 49, columns: 7, rows: 7, duration },
  });

/** Evrelerin göz kırpan, kanat çırpan resimleri. Elle çizilmez, `tools/models/hatch.py` üretir. */
export const dragonStages: Record<DragonStage, Picture> = {
  egg: loop(1.36, 0.9)(require('./egg.webp')),
  hatchling: loop(1.36, 0.9)(require('./hatchling.webp')),
  baby: loop(1.24, 0.9)(require('./baby.webp')),
  young: loop(1.54, 0.9)(require('./young.webp')),
  strong: loop(2.2, 0.865, 3800)(require('./strong.webp')),
};
