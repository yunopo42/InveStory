import type { BuildingType } from '@/shared/types';

/**
 * İzometrik yerleşim. Ölçü birimi karo genişliğidir (1 = bir karonun genişliği),
 * karo yüksekliği genişliğin yarısıdır. Ekranda yüzdeye çevrildiği için boyuttan bağımsızdır.
 */
export interface Cell {
  col: number;
  row: number;
}

const GRID_SIZE = 5;
/** Arka sıradaki yüksek binaların sığması için üstte bırakılan boşluk. */
const HEADROOM = 0.15;

export const SCENE_WIDTH = 3;
export const SCENE_HEIGHT = 2.5 + HEADROOM;

/** Aynı sütundaki binalar arasında iki karo boyu var, böylece öndeki bina arkadakini kapatmaz. */
export const buildingCells: Record<BuildingType, Cell> = {
  bank: { col: 2, row: 2 },
  investment: { col: 2, row: 0 },
  market: { col: 0, row: 2 },
  restaurant: { col: 2, row: 4 },
  transport: { col: 4, row: 2 },
};

/** Köşeleri kırpılmış 5x5 ızgara: genişlik telefona üç karo olarak sığar. */
export const groundCells: Cell[] = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => ({
  col: index % GRID_SIZE,
  row: Math.floor(index / GRID_SIZE),
})).filter(({ col, row }) => Math.abs(col - row) <= 2);

/** Karonun merkezinin sahnedeki yeri. */
export function cellCenter({ col, row }: Cell) {
  return {
    x: SCENE_WIDTH / 2 + (col - row) / 2,
    y: HEADROOM + 0.25 + (col + row) / 4,
  };
}

/** Binalar arkadan öne doğru; bu sırayla çizilince öndekiler üstte kalır. */
export const buildingsBackToFront = (Object.keys(buildingCells) as BuildingType[]).sort((a, b) => {
  const depth = ({ col, row }: Cell) => col + row;
  return depth(buildingCells[a]) - depth(buildingCells[b]);
});

type Percent = `${number}%`;

export const percentOfWidth = (value: number): Percent => `${(value / SCENE_WIDTH) * 100}%`;
export const percentOfHeight = (value: number): Percent => `${(value / SCENE_HEIGHT) * 100}%`;
