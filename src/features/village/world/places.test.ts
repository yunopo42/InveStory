import type { Contribution, Goal, GoalStructure } from '@/shared/types';

import { focusOn, project, startView } from './camera';
import { buildingPlaces, placeGoals, placesUnder, tagPoint, tagUnder } from './places';

const phone = { width: 390, height: 700 };
const today = '2026-12-25';

const goal = (id: string, structure: GoalStructure, targetKurus = 1000): Goal => ({
  id,
  title: id,
  targetKurus,
  structure,
});
const contribution = (goalId: string, amountKurus: number): Contribution => ({
  id: `${goalId}-${amountKurus}`,
  goalId,
  amountKurus,
  date: today,
});

test('dokunulan noktadaki yerler önden arkaya sıralanır', () => {
  expect(buildingPlaces).toHaveLength(22);
  for (const place of buildingPlaces) {
    const view = focusOn(place, 50, 0, phone);
    const hits = placesUnder(project(place, view, phone), buildingPlaces, view, phone);
    const depths = hits.map(({ x, y }) => x - y);
    expect(hits).toContain(place);
    expect(depths).toEqual([...depths].sort((a, b) => b - a));
  }
});

test('boş yere dokununca hiçbir yer aday olmaz', () => {
  expect(placesUnder({ left: 2, top: 2 }, buildingPlaces, startView(phone), phone)).toEqual([]);
});

test('isim etiketine dokununca o bina seçilir, uzaktan bakınca etiketler yoktur', () => {
  const view = startView(phone);
  const widths = new Map(buildingPlaces.map(({ id }) => [id as string, 80]));
  const [castle] = buildingPlaces;
  const { left, top } = project(tagPoint(castle), view, phone);
  const under = (dx: number, zoom = view.zoom) =>
    tagUnder({ left: left + dx, top }, buildingPlaces, widths, { ...view, zoom }, phone);

  expect(under(30)).toBe(castle);
  expect(under(60)).toBeNull();
  expect(under(0, 20)).toBeNull();
});

test('hedefin ilerlemesi inşaat aşamasını seçer', () => {
  const [half] = placeGoals([goal('tatil', 'ship')], [contribution('tatil', 500)]);

  expect(half).toMatchObject({ id: 'tatil', structure: 'ship', stage: 2, percent: 50 });
});

test('aynı yapıdan ikiden çok hedef varsa süren hedefler önce gelir', () => {
  const goals = [goal('bitti', 'tower'), goal('a', 'tower'), goal('b', 'tower')];
  const places = placeGoals(goals, [contribution('bitti', 1000)]);

  expect(places.map(({ id }) => id)).toEqual(['a', 'b']);
  expect(places[0]).not.toMatchObject({ x: places[1].x, y: places[1].y });
});
