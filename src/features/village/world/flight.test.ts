import { Flight, FROM_DEN, PATROLS, TO_DEN, turnBetween } from './flight';
import { buildingPlaces, castlePerch, den } from './places';

const perch = castlePerch(5);
const patrols = PATROLS.map((stops) => new Flight(perch, stops, perch));
const visits = [new Flight(perch, TO_DEN, den), new Flight(den, FROM_DEN, perch)];
const flights = [...patrols, ...visits];
const steps = Array.from({ length: 201 }, (_, i) => i / 200);

test.each(patrols.map((flight, index) => [index, flight] as const))('%i. tur kalede başlar ve biter', (_, flight) => {
  for (const part of [0, 1]) {
    const pose = flight.at(part);
    expect(pose.x).toBeCloseTo(perch.x);
    expect(pose.y).toBeCloseTo(perch.y);
    expect(pose.z).toBeCloseTo(perch.z);
    expect(pose.airborne).toBe(0);
  }
});

test('ine gidiş ve dönüş birbirini tamamlar', () => {
  const [going, coming] = visits;
  expect(going.at(1)).toMatchObject({ airborne: 0 });
  expect(going.at(1).x).toBeCloseTo(den.x);
  expect(coming.at(0).y).toBeCloseTo(den.y);
  expect(coming.at(1).z).toBeCloseTo(perch.z);
});

test.each(flights.map((flight, index) => [index, flight] as const))('%i. uçuş çatılara çarpmaz', (_, flight) => {
  // Kalenin kuleleri 3,1, öteki binaların en yükseği 2,6 birimdir. Kendi yuvasından dik kalkar.
  const roofs = buildingPlaces
    .filter(({ id }) => id !== 'investment')
    .map(({ id, x, y }) => ({ x, y, top: id === 'castle' ? 3.1 : 2.6, reach: 1.1 }));
  for (const part of steps) {
    const { x, y, z } = flight.at(part);
    if (Math.hypot(perch.x - x, perch.y - y) < 1.3) continue;
    for (const roof of roofs) {
      if (Math.hypot(roof.x - x, roof.y - y) < roof.reach) expect(z).toBeGreaterThan(roof.top);
    }
  }
});

test('uçuş akıcıdır: iki kare arasında sıçrama olmaz', () => {
  for (const flight of flights) {
    const poses = steps.map((part) => flight.at(part));
    poses.slice(1).forEach((pose, i) => {
      const before = poses[i];
      expect(Math.hypot(pose.x - before.x, pose.y - before.y, pose.z - before.z)).toBeLessThan(0.4);
      expect(Math.abs(turnBetween(before.heading, pose.heading))).toBeLessThan(0.5);
    });
    expect(flight.seconds).toBeGreaterThan(6);
    expect(flight.seconds).toBeLessThan(22);
  }
});
