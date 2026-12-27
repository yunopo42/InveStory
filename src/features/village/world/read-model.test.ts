/// <reference types="node" />
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { MODEL_SCALE, readModel } from './read-model';

const folder = join(__dirname, '../../../../assets/models');

function read(name: string) {
  const { buffer, byteOffset, byteLength } = readFileSync(join(folder, name));
  return readModel(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer);
}

const names = (file: string) => read(file).map(({ name }) => name);

test('bütün modeller okunur ve köşeleri dosyanın içinde kalır', () => {
  const files = readdirSync(folder).filter((name) => name.endsWith('.glb'));

  expect(files).toHaveLength(153);
  for (const file of files) {
    for (const { positions, colors, indices } of read(file)) {
      expect(colors).toHaveLength(positions.length);
      expect(indices.length % 3).toBe(0);
      let highest = 0;
      for (const value of indices) highest = Math.max(highest, value);
      expect(highest).toBeLessThan(positions.length / 4);
    }
  }
});

test('modeller sahnenin beklediği parçaları taşır', () => {
  expect(names('dragon.glb')).toEqual(
    expect.arrayContaining(['body', 'tail', 'head', 'eyes_open', 'eyes_closed', 'wing_l', 'wing_r'])
  );
  expect(names('villager.glb')).toEqual(
    expect.arrayContaining(['body', 'leg_l', 'leg_r', 'gold', 'goods', 'wood', 'coin', 'spark'])
  );
  for (const avatar of ['skater', 'maker', 'rambler', 'fan', 'city']) {
    expect(names(`character_${avatar}.glb`)).toEqual(['body', 'head', 'leg_l', 'leg_r', 'arm_l', 'arm_r']);
  }
  expect(names('held.glb')).toEqual(['basket', 'book', 'bowl', 'sack', 'ticket', 'horse']);
  expect(names('island.glb')).toEqual(expect.arrayContaining(['sea', 'foam', 'body']));
  expect(names('clouds.glb')).toEqual(expect.arrayContaining(['cloud_a', 'cloud_b', 'cloud_c']));
  expect(names('life.glb')).toEqual(
    expect.arrayContaining(['gull', 'gull_wing_l', 'gull_wing_r', 'boat', 'mill', 'puff'])
  );
  // Bacalı evler dumanın çıkacağı noktayı da taşır.
  for (const type of ['restaurant', 'housing', 'education']) expect(names(`${type}_lv5.glb`)).toContain('smoke');
  // Hurdaya dönen evin ocağı söner.
  for (const type of ['restaurant', 'housing', 'education']) expect(names(`${type}_lv1.glb`)).not.toContain('smoke');
  // Bütçe durumunu gösteren bayrak, harcama binalarının her hâlinde vardır.
  for (const type of ['market', 'restaurant', 'housing', 'transport', 'education', 'entertainment']) {
    for (const form of ['new', 'lv1', 'lv2', 'lv3', 'lv4', 'lv5']) {
      expect(names(`${type}_${form}.glb`)).toContain('flag');
    }
  }
});

test('bina kendi arsasına sığar', () => {
  for (const { positions, position } of read('market_lv5.glb')) {
    let right = 0;
    for (let i = 0; i < positions.length; i += 4) right = Math.max(right, positions[i]);
    expect(right * MODEL_SCALE + position[0]).toBeLessThan(1.8);
  }
});

test('model olmayan dosyayı reddeder', () => {
  expect(() => readModel(new ArrayBuffer(32))).toThrow('Model dosyası okunamadı.');
});
