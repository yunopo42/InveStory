import { Flight, PATROL_COUNT, turnBetween } from './flight';
import { buildingPlaces, perch } from './places';

const patrols = Array.from({ length: PATROL_COUNT }, (_, index) => new Flight(perch, index));
const steps = Array.from({ length: 201 }, (_, i) => i / 200);

test.each(patrols.map((flight, index) => [index, flight] as const))('%i. tur yuvada başlar ve biter', (_, flight) => {
  for (const part of [0, 1]) {
    const pose = flight.at(part);
    expect(pose.x).toBeCloseTo(perch.x);
    expect(pose.y).toBeCloseTo(perch.y);
    expect(pose.z).toBeCloseTo(perch.z);
    expect(pose.airborne).toBe(0);
  }
});

test.each(patrols.map((flight, index) => [index, flight] as const))('%i. tur çatılara çarpmaz', (_, flight) => {
  // En büyük kalenin kulesi 3,8, öteki binaların en yükseği 2,3 birimdir.
  const roofs = buildingPlaces
    .filter(({ id }) => id !== 'investment')
    .map(({ id, x, y }) => ({ x, y, top: id === 'castle' ? 3.8 : 2.3, reach: 1.1 }));
  for (const part of steps) {
    const { x, y, z } = flight.at(part);
    for (const roof of roofs) {
      if (Math.hypot(roof.x - x, roof.y - y) < roof.reach) expect(z).toBeGreaterThan(roof.top);
    }
  }
});

test('uçuş akıcıdır: iki kare arasında sıçrama olmaz', () => {
  for (const flight of patrols) {
    const poses = steps.map((part) => flight.at(part));
    poses.slice(1).forEach((pose, i) => {
      const before = poses[i];
      expect(Math.hypot(pose.x - before.x, pose.y - before.y, pose.z - before.z)).toBeLessThan(0.35);
      expect(Math.abs(turnBetween(before.heading, pose.heading))).toBeLessThan(0.5);
    });
    expect(flight.seconds).toBeGreaterThan(7);
    expect(flight.seconds).toBeLessThan(22);
  }
});
