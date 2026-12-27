import { regionModels } from '@/assets/models/manifest';
import { ISLAND_BUILDINGS } from '@/engine';

import { HOME, placeClouds } from './cloud-plan';
import { buildingPlaces } from './places';
import { isles } from './isles';
import { isClosed, regionModelKey, regionPlaces } from './regions';

test('her bölgenin modeli vardır ve adalar birbirine değmez', () => {
  expect(regionPlaces.length).toBeGreaterThan(0);
  for (const region of regionPlaces) {
    expect(regionModels).toHaveProperty(regionModelKey(region));
    for (const { x, y, half, island } of buildingPlaces) {
      if (island === region.island) continue;
      const distance = Math.hypot(region.x - x, region.y - y);
      expect(distance).toBeGreaterThan((region.half + half) * Math.SQRT2);
    }
  }
});

test('ada açılınca yalnızca kendi bulutları kalkar', () => {
  const closed = (open: Parameters<typeof isClosed>[1]) =>
    regionPlaces.filter((place) => isClosed(place, open)).map(({ name }) => name);

  expect(closed(['home', 'dragon'])).toEqual(['Araba Adası', 'Aile Adası', 'Kristal Kayalıklar', 'Kayıp Tapınak']);
  expect(closed(['home', 'dragon', 'car'])).not.toContain('Araba Adası');
  // Karşılığı olmayan ada açılmaz.
  expect(closed(['home', 'dragon', 'car', 'family'])).toEqual(['Kristal Kayalıklar', 'Kayıp Tapınak']);
});

test('her adanın binaları motordaki listeyle aynıdır', () => {
  for (const { id, plots } of isles) {
    expect(Object.keys(plots).sort()).toEqual([...ISLAND_BUILDINGS[id]].sort());
  }
});

test('her bölgenin üstünde ve açılışta köyün üstünde bulut vardır', () => {
  const clouds = placeClouds();

  for (const id of [HOME, ...regionPlaces.map((region) => region.id)]) {
    expect(clouds.filter(({ cover }) => cover === id).length).toBeGreaterThan(10);
  }
  // Bulutlar her açılışta aynı yerdedir.
  expect(placeClouds()).toEqual(clouds);
});
