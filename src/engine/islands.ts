import type {
  BuildingType,
  DateString,
  IslandId,
  IslandPeriod,
  OptionalIslandId,
  SpendingBuildingType,
  TransactionCategory,
} from '@/shared/types';

/** Her zaman açık adalar, geçiş sırasıyla. */
const ALWAYS_OPEN: readonly IslandId[] = ['home', 'dragon'];
export const OPTIONAL_ISLANDS: readonly OptionalIslandId[] = ['car', 'family'];

/** Adaların binaları. Kayıt adasını taşımaz; ada kategoriden buradan bulunur. */
export const ISLAND_BUILDINGS: Record<IslandId, readonly BuildingType[]> = {
  home: [
    'castle',
    'market',
    'restaurant',
    'housing',
    'transport',
    'education',
    'entertainment',
    'health',
    'clothing',
    'farm',
    'post',
  ],
  dragon: ['bank', 'investment', 'treasury'],
  car: ['fuel', 'repair', 'insurance', 'tolls'],
  family: ['child', 'school', 'support', 'gifts'],
};

export const SPENDING_BUILDINGS: readonly SpendingBuildingType[] = [
  'market',
  'restaurant',
  'housing',
  'transport',
  'education',
  'entertainment',
  'health',
  'clothing',
  'fuel',
  'repair',
  'insurance',
  'tolls',
  'child',
  'school',
  'support',
  'gifts',
];

/** Adası kapalıyken harcamanın gittiği kategori. */
const CLOSED_ISLAND_CATEGORY: Partial<Record<TransactionCategory, TransactionCategory>> = {
  fuel: 'transport',
  repair: 'transport',
  insurance: 'transport',
  tolls: 'transport',
  school: 'education',
};

export function islandOf(building: BuildingType): IslandId {
  const islands = Object.keys(ISLAND_BUILDINGS) as IslandId[];
  return islands.find((island) => ISLAND_BUILDINGS[island].includes(building)) ?? 'home';
}

/** Adanın verilen günde geçerli kaydı. Kapalıysa `null`. */
function openPeriod(
  island: OptionalIslandId,
  periods: readonly IslandPeriod[],
  day: DateString
): IslandPeriod | null {
  return (
    periods.find(
      (item) =>
        item.island === island &&
        item.openedOn <= day &&
        (item.closedOn === undefined || day < item.closedOn)
    ) ?? null
  );
}

/** O gün açık adalar: Ana Köy, Ejderha Adası, sonra açılış sırasıyla diğerleri. */
export function openIslands(periods: readonly IslandPeriod[], day: DateString): IslandId[] {
  const opened = OPTIONAL_ISLANDS.map((island) => openPeriod(island, periods, day))
    .filter((item) => item !== null)
    .sort((a, b) => a.openedOn.localeCompare(b.openedOn));
  return [...ALWAYS_OPEN, ...opened.map(({ island }) => island)];
}

/** Ada zaten açıksa liste değişmez. */
export function withIslandOpened(
  periods: readonly IslandPeriod[],
  island: OptionalIslandId,
  today: DateString
): IslandPeriod[] {
  if (openPeriod(island, periods, today)) return [...periods];
  // Aynı gün kapatılıp açılan ada hiç kapanmamış sayılır.
  const closedToday = periods.find((item) => item.island === island && item.closedOn === today);
  if (closedToday) {
    return periods.map((item) =>
      item === closedToday ? { id: item.id, island, openedOn: item.openedOn } : item
    );
  }
  return [...periods, { id: `isl-${island}-${today}`, island, openedOn: today }];
}

/** Ada bulut altına girer. Kayıtlara ve önceki dönemlere dokunmaz. */
export function withIslandClosed(
  periods: readonly IslandPeriod[],
  island: OptionalIslandId,
  today: DateString
): IslandPeriod[] {
  const current = openPeriod(island, periods, today);
  if (!current) return [...periods];
  // Açıldığı gün kapanan ada hiç açılmamış sayılır.
  if (current.openedOn === today) return periods.filter((item) => item !== current);
  return periods.map((item) => (item === current ? { ...item, closedOn: today } : item));
}

/** Açık adalarda bütçe konabilen binalar. */
export function openSpendingBuildings(islands: readonly IslandId[]): SpendingBuildingType[] {
  return SPENDING_BUILDINGS.filter((type) => islands.includes(islandOf(type)));
}

export function isSpendingBuilding(type: BuildingType): type is SpendingBuildingType {
  return (SPENDING_BUILDINGS as readonly BuildingType[]).includes(type);
}

/** Seçilebilen kategoriler; "Diğer" hep sondadır. */
export function openCategories(islands: readonly IslandId[]): TransactionCategory[] {
  return [...openSpendingBuildings(islands), 'other'];
}

/** Adası kapalı kategorinin yerine geçeni verir: araba yokken benzin Ulaşım'dır. */
export function categoryOnOpenIsland(
  category: TransactionCategory,
  islands: readonly IslandId[]
): TransactionCategory {
  if (category === 'other' || islands.includes(islandOf(category))) return category;
  return CLOSED_ISLAND_CATEGORY[category] ?? 'other';
}
