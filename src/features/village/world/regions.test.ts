import { regionModels } from '@/assets/models/manifest';

import { HOME, placeClouds } from './cloud-plan';
import { buildingPlaces } from './places';
import { regionModelKey, regionPlaces } from './regions';

test('her bölgenin modeli vardır ve köyle çakışmaz', () => {
  expect(regionPlaces.length).toBeGreaterThan(0);
  for (const region of regionPlaces) {
    expect(regionModels).toHaveProperty(regionModelKey(region));
    for (const { x, y, half } of buildingPlaces) {
      const distance = Math.hypot(region.x - x, region.y - y);
      expect(distance).toBeGreaterThan((region.half + half) * Math.SQRT2);
    }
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
