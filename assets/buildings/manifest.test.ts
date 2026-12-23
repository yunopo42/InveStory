import { buildingImages } from './manifest';

// Eksik dosyayı typecheck yakalamaz; bu test import sırasında hata verir.
test.each(Object.entries(buildingImages))('%s binasının 5 seviyesinin de görseli var', (_, levels) => {
  expect(Object.keys(levels)).toEqual(['1', '2', '3', '4', '5']);
  expect(Object.values(levels).every(Boolean)).toBe(true);
});
