import {
  buildingCells,
  buildingsBackToFront,
  cellCenter,
  groundCells,
  SCENE_HEIGHT,
  SCENE_WIDTH,
} from './layout';

test('her bina zemindeki ayrı bir karoda durur', () => {
  const ground = groundCells.map(({ col, row }) => `${col}-${row}`);
  const cells = Object.values(buildingCells).map(({ col, row }) => `${col}-${row}`);

  expect(new Set(cells).size).toBe(5);
  expect(ground).toEqual(expect.arrayContaining(cells));
});

test('bütün karolar sahnenin içinde kalır', () => {
  for (const { x, y } of groundCells.map(cellCenter)) {
    expect(x - 0.5).toBeGreaterThanOrEqual(0);
    expect(x + 0.5).toBeLessThanOrEqual(SCENE_WIDTH);
    expect(y - 0.25).toBeGreaterThanOrEqual(0);
    expect(y + 0.25).toBeLessThanOrEqual(SCENE_HEIGHT);
  }
});

test('binalar arkadan öne sıralanır', () => {
  const depths = buildingsBackToFront.map((type) => cellCenter(buildingCells[type]).y);

  expect(depths).toEqual([...depths].sort((a, b) => a - b));
});
