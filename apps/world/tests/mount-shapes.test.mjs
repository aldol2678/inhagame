// The new mounts are made by code without the engine, so node can measure them:
// size, facing, cost, and whether the grips, pedals and seats are where Induck's limbs are sent.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BASKET_BIKE_LOOK, BIKE_BASKETS, bikePedals, bikeShape, BIKE_GRIP, BIKE_RIDER, BIKE_SADDLE, addCranks } from '../src/mounts/campus-bike-shape.js';
import { MAIN_GATE_CAMPUS_BIKE, MAIN_GATE_CAMPUS_BIKE_COLLIDER } from '../src/mounts/campus-bike-world.js';
import { CAR_FLOOR_Y, CAR_RIDER, CAR_STEERING, carPane, carShape } from '../src/mounts/campus-car-shape.js';
import { kartPane, kartShape, KART_STEERING } from '../src/mounts/campus-kart-shape.js';
import { kickboardShape, KICKBOARD_DECK_Y, KICKBOARD_GRIP, KICKBOARD_RIDER } from '../src/mounts/campus-kickboard-shape.js';
import { BALLOON_GRIP, BALLOON_RIDER, balloonShape, BASKET_FLOOR_Y } from '../src/mounts/campus-balloon-shape.js';
import { HELICOPTER_GRIP, helicopterPane, helicopterShape, HELICOPTER_PIVOT, rotorBladesShape, tailRotorShape } from '../src/mounts/campus-helicopter-shape.js';
import { SCOOTER_FLOOR_Y, SCOOTER_GRIP, SCOOTER_RIDER, SCOOTER_SADDLE, scooterShape } from '../src/mounts/campus-scooter-shape.js';
import { SKATEBOARD_DECK_Y, SKATEBOARD_RIDER, skateboardShape } from '../src/mounts/campus-skateboard-shape.js';
import { BOAT_RIDER, BOAT_STEERING, BOAT_WING, boatPedals, boatPedalShape, duckBoatShape } from '../src/mounts/duck-boat-shape.js';
import { getMobilityDefinition } from '../src/mobility/mobility-registry.js';
import { PAINT, VehicleShape } from '../src/mounts/vehicle-shape.js';

const shapes = {
  'kickboard, parked': [kickboardShape({ parked: true }), 1700],
  'kickboard, ridden': [kickboardShape(), 1700],
  'bike, parked': [bikeShape({ parked: true }), 2750],
  'bike, ridden': [bikeShape(), 2550],
  cranks: [addCranks(new VehicleShape()), 180],
  kart: [kartShape(), 5300],
  'kart pane': [kartPane(), 60],
  'duck boat': [duckBoatShape(), 2950],
  'duck boat pedals': [boatPedalShape(), 200],
  balloon: [balloonShape(), 3650],
  helicopter: [helicopterShape(), 3600],
  'helicopter canopy': [helicopterPane(), 200],
  'rotor blades': [rotorBladesShape(), 160],
  'tail rotor': [tailRotorShape(), 230],
  'scooter, parked': [scooterShape({ parked: true }), 3400],
  'scooter, ridden': [scooterShape(), 3400],
  skateboard: [skateboardShape(), 1500],
  'basket bike, parked': [bikeShape({ parked: true, look: BASKET_BIKE_LOOK }), 3900],
  'basket bike, ridden': [bikeShape({ look: BASKET_BIKE_LOOK }), 3700],
  car: [carShape(), 5500],
  'car windscreen': [carPane(), 8]
};
const corners = ({ positions }) => Array.from({ length: positions.length / 3 }, (_, i) => positions.slice(i * 3, i * 3 + 3));
const box = shape => [0, 1, 2].map(axis => { const all = corners(shape).map(p => p[axis]); return [Math.min(...all), Math.max(...all)]; });
const nearest = (shape, to) => Math.min(...corners(shape).map(p => Math.hypot(...p.map((v, i) => v - to[i]))));

for (const [name, [shape, limit]] of Object.entries(shapes)) test(`${name}: a sound mesh within its budget`, () => {
  const { positions, normals, colors, indices } = shape, many = positions.length / 3;
  assert.ok(shape.triangles > 0 && shape.triangles <= limit, `${shape.triangles} triangles, at most ${limit}`);
  assert.equal(normals.length, positions.length);
  assert.equal(colors.length, many * 4);
  assert.ok(many < 65536, 'fits 16-bit indices');
  assert.ok([...positions, ...normals].every(Number.isFinite));
  assert.ok(colors.every(c => Number.isInteger(c) && c >= 0 && c <= 255));
  assert.ok(indices.every(i => i >= 0 && i < many));
});

test('wheels and stands touch the road and nothing goes under it', () => {
  for (const name of ['kickboard, parked', 'kickboard, ridden', 'bike, parked', 'bike, ridden', 'kart', 'balloon', 'helicopter', 'scooter, parked', 'scooter, ridden', 'skateboard', 'basket bike, parked', 'basket bike, ridden', 'car']) {
    const [low] = box(shapes[name][0])[1];
    assert.ok(low > -.012 && low < .02, `${name} starts at ${low.toFixed(3)}`);
  }
});

test('the bikes, boards and karts have the size of real ones (1 unit is about 2 m)', () => {
  const long = name => { const [, , [a, b]] = box(shapes[name][0]); return (b - a) * 2; };
  assert.ok(long('kickboard, ridden') > 1 && long('kickboard, ridden') < 1.9);
  assert.ok(long('bike, ridden') > 1.5 && long('bike, ridden') < 2.4);
  assert.ok(long('kart') > 2.2 && long('kart') < 6);
  assert.ok(long('scooter, ridden') > 1.6 && long('scooter, ridden') < 2.2);
  assert.ok(long('skateboard') > .7 && long('skateboard') < 1.25);
  assert.ok(long('car') > 3.5 && long('car') < 5.6);
  assert.ok(long('basket bike, ridden') > 1.7 && long('basket bike, ridden') < 2.5);
});

test('the parked bike stays inside the collider it always had', () => {
  const [p0, p1, p2] = MAIN_GATE_CAMPUS_BIKE_COLLIDER.polygon, { x: cx, z: cz, yaw } = MAIN_GATE_CAMPUS_BIKE;
  const a = yaw * Math.PI / 180, along = (from, to, x, z) => ((x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z)) / Math.hypot(to.x - from.x, to.z - from.z);
  const width = Math.hypot(p1.x - p0.x, p1.z - p0.z), depth = Math.hypot(p2.x - p1.x, p2.z - p1.z);
  const over = corners(shapes['bike, parked'][0]).map(([x, y, z]) => {
    const wx = cx + Math.cos(a) * x + Math.sin(a) * z, wz = cz - Math.sin(a) * x + Math.cos(a) * z, u = along(p0, p1, wx, wz), v = along(p1, p2, wx, wz);
    return Math.max(-u, u - width, -v, v - depth, y - MAIN_GATE_CAMPUS_BIKE_COLLIDER.maxY);
  });
  assert.ok(Math.max(...over) <= .02, `sticks out ${Math.max(...over).toFixed(3)} of ${width.toFixed(3)} x ${depth.toFixed(3)}`);
});

test('there is a grip, a pedal, a saddle, a board and a wheel where the rider is sent', () => {
  const board = shapes['kickboard, ridden'][0], bike = shapes['bike, ridden'][0], kart = shapes.kart[0];
  for (const side of [-1, 1]) {
    assert.ok(nearest(board, [side * KICKBOARD_GRIP.x, KICKBOARD_GRIP.y, KICKBOARD_GRIP.z]) < .06);
    assert.ok(nearest(bike, [side * BIKE_GRIP.x, BIKE_GRIP.y, BIKE_GRIP.z]) < .06);
  }
  assert.ok(nearest(bike, [0, BIKE_SADDLE.y, BIKE_SADDLE.z]) < .06);
  assert.equal(KICKBOARD_RIDER.seat[1], KICKBOARD_DECK_Y);
  assert.ok(corners(board).some(([, y]) => Math.abs(y - KICKBOARD_DECK_Y) < 1e-6));
  const { x, y, z, radius } = KART_STEERING;
  assert.ok(nearest(kart, [x + radius, y, z]) < .04 && nearest(kart, [x - radius, y, z]) < .04);
});

test('the soles follow the pedals all the way round', () => {
  for (let turn = 0; turn < 360; turn += 30) BIKE_RIDER.feet(turn).forEach(([x, y, z], i) => {
    const [px, py, pz] = bikePedals(turn)[i];
    assert.ok(Math.abs(x - px) < 1e-9 && Math.abs(z - pz) < 1e-9);
    assert.ok(y - py > 0 && y - py < .02, 'the sole lies on the pedal');
    assert.ok(py > .1, 'pedals clear the road');
  });
});

test('the balloon fits the free space its summon rule asks for', () => {
  const { radius, height } = getMobilityDefinition('aircraft.balloon.campus_prototype').summonClearance;
  for (const [x, y, z] of corners(shapes.balloon[0])) assert.ok(Math.hypot(x, z) <= radius && y <= height);
});

test('the duck boat stays inside the circle that is kept clear of the shore', () => {
  const { radius } = getMobilityDefinition('vessel.inkyung_duckboat').summonClearance;
  for (const [x, , z] of corners(shapes['duck boat'][0])) assert.ok(Math.hypot(x, z) <= radius, `${x}, ${z}`);
  const [low] = box(shapes['duck boat'][0])[1];
  assert.ok(low < -.08 && low > -.25, 'it lies in the water');
});

test('boat, balloon and helicopter have something to hold where the hands go, and a floor under the feet', () => {
  const boat = shapes['duck boat'][0], balloon = shapes.balloon[0], helicopter = shapes.helicopter[0];
  assert.ok(nearest(boat, [BOAT_STEERING.x + BOAT_STEERING.radius, BOAT_STEERING.y, BOAT_STEERING.z]) < .04);
  for (const side of [-1, 1]) {
    assert.ok(nearest(balloon, [side * BALLOON_GRIP.x, BALLOON_GRIP.y, BALLOON_GRIP.z]) < .07);
    assert.ok(nearest(helicopter, [side * HELICOPTER_GRIP.x, HELICOPTER_GRIP.y, HELICOPTER_GRIP.z]) < .07);
  }
  assert.equal(BALLOON_RIDER.seat[1], BASKET_FLOOR_Y);
  assert.ok(corners(balloon).some(([, y]) => y === BASKET_FLOOR_Y));
  for (let turn = 0; turn < 360; turn += 45) BOAT_RIDER.feet(turn).forEach(([x, y, z], i) => {
    const [px, py, pz] = boatPedals(turn)[i];
    assert.ok(x === px && z === pz && y > py && py > .09, 'the pedals clear the floor of the boat');
  });
});

test('nothing of the cabin or the basket is where the head and body of Induck are', () => {
  // Induck is .875 tall: a head of about .09 round, on a body that ends .3 above the seat.
  const free = (shape, [x, y, z], reach) => assert.ok(nearest(shape, [x, y, z]) > reach, `${nearest(shape, [x, y, z]).toFixed(3)} from ${[x, y, z]}`);
  free(shapes.helicopter[0], [0, .4 + .875 - .1, HELICOPTER_PIVOT.z], .12);
  free(shapes.balloon[0], [0, BASKET_FLOOR_Y + .875 - .1, 0], .12);
  free(shapes['duck boat'][0], [BOAT_RIDER.seat[0], BOAT_RIDER.seat[1] + .875 - .1, BOAT_RIDER.seat[2]], .12);
});

test('parts that turn stay centred on their axle, so photo mode does not take a turning rotor for a moving mount', () => {
  const centred = (name, axes) => axes.forEach(axis => { const [low, high] = box(shapes[name][0])[axis]; assert.ok(Math.abs(low + high) < 1e-6, `${name}: ${low} to ${high}`); });
  centred('rotor blades', [0, 2]); centred('tail rotor', [1, 2]); centred('duck boat pedals', [1, 2]);
  const across = box(shapes['rotor blades'][0])[2];
  assert.ok(across[1] - across[0] < .4, 'a pair of blades has a narrow box, which an upright phone can frame');
});

test('the light rides fit the free space their summon rule asks for', () => {
  for (const [name, id] of [['scooter, parked', 'scooter'], ['skateboard', 'skateboard'], ['basket bike, parked', 'basket_bicycle']]) {
    const { radius, height } = getMobilityDefinition(`vehicle.${id}.campus_prototype`).summonClearance;
    for (const [x, y, z] of corners(shapes[name][0])) assert.ok(Math.hypot(x, z) <= radius && y <= height, `${name}: ${x}, ${y}, ${z}`);
  }
});

test('the scooter has grips, a saddle and a floor, and the board a deck, where the rider is sent', () => {
  const scooter = shapes['scooter, ridden'][0], board = shapes.skateboard[0];
  for (const side of [-1, 1]) assert.ok(nearest(scooter, [side * SCOOTER_GRIP.x, SCOOTER_GRIP.y, SCOOTER_GRIP.z]) < .07);
  assert.ok(nearest(scooter, [0, SCOOTER_SADDLE.y, SCOOTER_SADDLE.z]) < .06);
  for (const [, y] of SCOOTER_RIDER.feet(0)) assert.equal(y, SCOOTER_FLOOR_Y);
  assert.ok(corners(scooter).some(([, y]) => y === SCOOTER_FLOOR_Y));
  assert.equal(SKATEBOARD_RIDER.seat[1], SKATEBOARD_DECK_Y);
  assert.ok(corners(board).some(([, y]) => Math.abs(y - SKATEBOARD_DECK_Y) < .002));
});

test('only the basket bike has baskets, a big one ahead and one behind, both open', () => {
  for (const { y, z, high } of Object.values(BIKE_BASKETS)) {
    const inside = [0, y + high * .6, z];
    assert.ok(nearest(shapes['basket bike, ridden'][0], inside) > .06, 'there is room in it');
    const rim = shape => corners(shape).filter(p => Math.abs(p[1] - y - high) < .02 && Math.abs(p[2] - z) < .14).length;
    assert.ok(rim(shapes['basket bike, ridden'][0]) > 30);
    assert.ok(rim(shapes['bike, ridden'][0]) < 30);
  }
});

test('the car fits its free space, and has a wheel, a floor and an open sky for the driver', () => {
  const car = shapes.car[0], { radius, height } = getMobilityDefinition('vehicle.car.campus_prototype').summonClearance, [x, y, z] = CAR_RIDER.seat;
  for (const [px, py, pz] of corners(car)) assert.ok(Math.hypot(px, pz) <= radius && py <= height);
  assert.deepEqual(getMobilityDefinition('vehicle.car.campus_prototype').seats[0].offset, { x, y, z });
  for (const side of [-1, 1]) assert.ok(nearest(car, [CAR_STEERING.x + side * CAR_STEERING.radius, CAR_STEERING.y, CAR_STEERING.z]) < .04);
  for (const [, sole] of CAR_RIDER.feet(0)) assert.ok(sole > CAR_FLOOR_Y && sole < CAR_FLOOR_Y + .02);
  assert.ok(corners(car).some(([, floor]) => Math.abs(floor - CAR_FLOOR_Y) < 1e-6));
  assert.ok(nearest(car, [x, y + .875 - .1, z]) > .12, 'nothing is where the head is');
});

test('the roof posts of the kart stand in its body', () => {
  // The flank is .53 wide. The lowest ring of every post has to lie inside it, below the top of the cowl and the boot.
  const kart = corners(shapes.kart[0]);
  for (const [z, y] of [[.73, .52], [-.8, .44]]) for (const side of [-1, 1]) {
    const foot = kart.filter(p => Math.hypot(p[0] - side * .49, p[1] - y, p[2] - z) < .03 && Math.abs(p[0]) < .52);
    assert.ok(foot.length >= 7, `${foot.length} corners of a post at ${side * .49}, ${y}, ${z}`);
  }
});

test('the wings of the duck boat stand out from the hull', () => {
  const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const contrast = (light(PAINT.white) + .05) / (light(BOAT_WING) + .05);
  assert.ok(contrast > 1.4 && contrast < 2, `${contrast.toFixed(2)} to 1; it was 1.09`);
});
