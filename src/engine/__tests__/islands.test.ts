import {
  calculateVillage,
  categoryOnOpenIsland,
  ISLAND_BUILDINGS,
  islandOf,
  openCategories,
  openIslands,
  SPENDING_BUILDINGS,
  withIslandClosed,
  withIslandOpened,
  type VillageInput,
} from '@/engine';
import type { IslandPeriod } from '@/shared/types';

const TODAY = '2026-12-26';

test('her bina tek bir adadadır', () => {
  const placed = Object.values(ISLAND_BUILDINGS).flat();
  expect(new Set(placed).size).toBe(placed.length);
  expect(SPENDING_BUILDINGS.every((type) => placed.includes(type))).toBe(true);
  expect(islandOf('bank')).toBe('dragon');
  expect(islandOf('fuel')).toBe('car');
});

test('Ana Köy ile Ejderha Adası hep açıktır, diğerleri açılış sırasıyla gelir', () => {
  expect(openIslands([], TODAY)).toEqual(['home', 'dragon']);
  const periods: IslandPeriod[] = [
    { id: '1', island: 'car', openedOn: '2026-12-20' },
    { id: '2', island: 'family', openedOn: '2026-12-01' },
  ];
  expect(openIslands(periods, TODAY)).toEqual(['home', 'dragon', 'family', 'car']);
  expect(openIslands(periods, '2026-12-10')).toEqual(['home', 'dragon', 'family']);
});

test('açılan ada kapanır, geçmişte açık kalır, yeniden açılabilir', () => {
  const opened = withIslandOpened([], 'car', '2026-10-01');
  expect(withIslandOpened(opened, 'car', TODAY)).toEqual(opened);
  const closed = withIslandClosed(opened, 'car', '2026-12-01');
  expect(openIslands(closed, '2026-11-30')).toContain('car');
  expect(openIslands(closed, '2026-12-01')).not.toContain('car');
  expect(openIslands(withIslandOpened(closed, 'car', TODAY), TODAY)).toContain('car');
});

test('aynı gün açılıp kapanan ya da kapanıp açılan ada iz bırakmaz', () => {
  expect(withIslandClosed(withIslandOpened([], 'car', TODAY), 'car', TODAY)).toEqual([]);
  const opened = withIslandOpened([], 'car', '2026-10-01');
  expect(withIslandOpened(withIslandClosed(opened, 'car', TODAY), 'car', TODAY)).toEqual(opened);
});

test('kategoriler açık adalardan gelir, kapalı adanın kategorisi yerine geçene döner', () => {
  expect(openCategories(['home', 'dragon'])).not.toContain('fuel');
  expect(openCategories(['home', 'dragon', 'car'])).toContain('fuel');
  expect(openCategories(['home']).at(-1)).toBe('other');
  expect(categoryOnOpenIsland('fuel', ['home'])).toBe('transport');
  expect(categoryOnOpenIsland('school', ['home'])).toBe('education');
  expect(categoryOnOpenIsland('gifts', ['home'])).toBe('other');
  expect(categoryOnOpenIsland('fuel', ['home', 'car'])).toBe('fuel');
});

test('kalenin ortalamasına kapalı adanın bütçesi girmez', () => {
  const input: VillageInput = {
    accounts: [{ id: 'a', name: 'Banka', kind: 'bank', openingBalanceKurus: 10_000 }],
    transactions: [
      { id: '1', type: 'expense', amountKurus: 200, category: 'fuel', date: TODAY },
    ],
    transfers: [],
    budgets: [
      { id: 'm', category: 'market', limitKurus: 1000, month: '2026-12' },
      { id: 'f', category: 'fuel', limitKurus: 100, month: '2026-12' },
    ],
    investments: [],
    sales: [],
    goals: [],
    contributions: [],
    targets: [],
    payments: [],
    islands: [],
    startDay: 1,
    today: TODAY,
  };
  const closed = calculateVillage(input);
  const open = calculateVillage({ ...input, islands: withIslandOpened([], 'car', TODAY) });

  expect(closed.islands).toEqual(['home', 'dragon']);
  expect(closed.dragon.mood).not.toBe('concerned');
  expect(open.islands).toContain('car');
  expect(open.dragon).toMatchObject({ mood: 'concerned', category: 'fuel' });

  // Dört araba bütçesi de sınırın içindeyken kalenin ortalaması yalnızca ada açıkken yükselir.
  const kept = { ...input, transactions: [], budgets: ISLAND_BUILDINGS.car.map((category) => ({
    id: category,
    category: category as 'fuel',
    limitKurus: 1000,
    month: '2026-12',
  })) };
  const levelWith = (islands: IslandPeriod[]) =>
    calculateVillage({ ...kept, islands }).buildings.castle.level;
  expect(levelWith(withIslandOpened([], 'car', TODAY))).toBeGreaterThan(levelWith([]));
});
