import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { DAY_MS, peopleOfTheCampus } from './helpers/people-day.mjs';
import { isInsideInkyungPond } from '../src/ambient-ducks-state.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { walkedSegments } from '../src/walk-ways.js';
import { campusObstacles, canOccupy } from '../src/world-collision.js';

// The 48 people of the campus while the look is shown: they go round what it puts in their way, and nothing else about their day changes.
await nullApp();
const [{ createSolids }, { DETOURS, leadAround }, { PLANT_DATA }, { unpackPlants }, { PLANT_SHAPES }, { backAt, BRIDGE }, { hillGround }, { CANAL_FRAME, toCanal }, { ownGroundHeight, peopleGroundHeight, roadviewGroundHeight }] = await Promise.all([
  'anime-canal/solids', 'anime-canal/people-ways', 'anime-canal/plant-data', 'anime-canal/plant-list', 'anime-canal/plant-shapes', 'anime-canal/hall-back', 'anime-canal/raised-ground', 'anime-canal/pool-frame', 'roadview-layout'
].map(name => import(`../src/${name}.js`)));

const STEP = 400, MANY = DAY_MS / STEP, { radius, footOffset } = WALK_SHAPE;
const player = { x: 40, y: footOffset, z: -118 }, solids = createSolids({ getPlayerPosition: () => player }), people = await peopleOfTheCampus();
/** Where everybody is every STEP ms: rows of x, z and whether they walk; nobody is to be seen where a row is NaN. */
function walkADay() {
  const rows = new Map(people.ids.map(id => [id, new Float64Array(MANY * 3).fill(NaN)]));
  people.day(STEP, (id, { position: { x, z }, moving }, ms) => rows.get(id).set([x, z, +moving], ms / STEP * 3));
  return rows;
}
const today = walkADay();
solids.setActive(true);
const shown = walkADay();
solids.setActive(false);
const each = (rows, see) => { for (const [id, row] of rows) for (let i = 0; i < row.length; i += 3) if (row[i] === row[i]) see(id, row[i], row[i + 1], row[i + 2] === 1, i, row); };

test('in a whole day nobody walks through a house, a wall, a bed, a fence or a car of the look', () => {
  const added = new Set(solids.solids), squares = new Set(), square = (x, z) => Math.floor(x) * 1000 + Math.floor(z);
  for (const { polygon } of added) {
    const [xs, zs] = [polygon.map(({ x }) => x), polygon.map(({ z }) => z)];
    for (let x = Math.min(...xs) - 1; x < Math.max(...xs) + 1; x++) for (let z = Math.min(...zs) - 1; z < Math.max(...zs) + 1; z++) squares.add(square(x, z));
  }
  const touched = rows => {
    const found = new Map();
    each(rows, (id, x, z) => {
      if (!squares.has(square(x, z))) return;
      const body = { x, y: footOffset + peopleGroundHeight(x, z), z };
      if (!canOccupy(body)) for (const solid of campusObstacles(body, radius)) if (added.has(solid) && !canOccupy(body, WALK_SHAPE, [solid])) found.set(solid.id, `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    });
    return found;
  };
  solids.setActive(true);
  assert.deepEqual([...touched(shown)], []);
  // On their ways of today they would.
  const before = [...touched(today).keys()];
  solids.setActive(false);
  assert.ok(before.length > 12, before.join(' '));
});

test('going round they meet nothing of the game that is not on their way of today too', () => {
  const met = new Map(), at = (x, z) => ({ x, y: footOffset + peopleGroundHeight(x, z), z });
  solids.setActive(true);
  each(shown, (id, x, z, moving, i) => {
    const a = today.get(id);
    if ((a[i] === x && a[i + 1] === z) || canOccupy(at(x, z))) return;
    for (const solid of campusObstacles({ x, z }, radius)) if (!canOccupy(at(x, z), WALK_SHAPE, [solid])) met.set(`${id} ${solid.id}`, { id, solid, x, z });
  });
  solids.setActive(false);
  // Between two samples of today as well: some corners are only brushed.
  const brushes = ({ id, solid, x, z }) => {
    const row = today.get(id);
    for (let i = 3; i < row.length; i += 3) if (Math.hypot(row[i] - x, row[i + 1] - z) < 3) for (let t = 0; t < 1; t += .125) {
      const [p, q] = [0, 1].map(k => row[i - 3 + k] + (row[i + k] - row[i - 3 + k]) * t);
      if (p === p && !canOccupy(at(p, q), WALK_SHAPE, [solid])) return true;
    }
    return false;
  };
  assert.deepEqual([...met].filter(([, touch]) => !brushes(touch)).map(([pair, { x, z }]) => `${pair} at ${x.toFixed(1)}, ${z.toFixed(1)}`), []);
});

test('nobody walks over the water of the canal or of the pond', () => {
  const { halfLength, halfWidth } = CANAL_FRAME, wading = rows => { const found = new Set(); each(rows, (id, x, z) => { const { a, b } = toCanal(x, z); if (Math.abs(a) < halfLength && Math.abs(b) < halfWidth || isInsideInkyungPond({ x, z })) found.add(id); }); return [...found]; };
  assert.deepEqual(wading(shown), []);
  assert.ok(wading(today).length > 2, 'on their ways of today some do');
});

test('nobody walks through a trunk, a shrub, a hedge or a boulder', () => {
  const plants = unpackPlants(Uint8Array.from(atob(PLANT_DATA), c => c.charCodeAt(0))), cells = new Map(), cell = (x, z) => Math.floor(x / 4) * 1000 + Math.floor(z / 4), touched = new Set();
  // Leaves may hang over a way; what stands in it is a trunk, or the inner part of a shrub. The matching tree is the game's own.
  const reach = ({ kind, size }) => { const { crown, trunk } = PLANT_SHAPES[kind]; return kind === 'stones' ? crown.radius * size * .8 : ['clump', 'ball', 'hedge'].includes(kind) ? Math.min(.25, crown.radius * size * .5) : trunk[0][3] * size; };
  for (const plant of plants) if (plant.kind !== 'fork') { const key = cell(plant.x, plant.z); cells.set(key, [...cells.get(key) ?? [], { ...plant, reach: radius + reach(plant) }]); }
  each(shown, (id, x, z) => {
    for (const dx of [-4, 0, 4]) for (const dz of [-4, 0, 4]) for (const plant of cells.get(cell(x + dx, z + dz)) ?? []) if (Math.hypot(plant.x - x, plant.z - z) < plant.reach) touched.add(`${id} ${plant.kind} ${plant.x.toFixed(1)}, ${plant.z.toFixed(1)}`);
  });
  assert.deepEqual([...touched], []);
});

test('everybody sets out, arrives and stands where and when they always did, and hurries only a little', () => {
  const pace = (row, i) => Math.hypot(row[i] - row[i - 3], row[i + 1] - row[i - 2]) / STEP * 1000;
  let led = 0, haste = 1;
  for (const [id, a] of today) {
    const b = shown.get(id), top = [0, 0];
    let other = false;
    for (let i = 0; i < a.length; i += 3) {
      assert.equal(a[i + 2], b[i + 2], `${id} walks at the same times`);
      const same = a[i] !== a[i] || (a[i] === b[i] && a[i + 1] === b[i + 1]);
      if (a[i + 2] === 0) assert.ok(same, `${id} stands at ${b[i]}, ${b[i + 1]} instead of ${a[i]}, ${a[i + 1]}`);
      if (!same) other = true;
      if (a[i + 2] === 1 && a[i - 1] === 1) [a, b].forEach((row, k) => { top[k] = Math.max(top[k], pace(row, i)); });
    }
    if (other) { led++; haste = Math.max(haste, top[1] / top[0]); }
  }
  assert.ok(led >= 5 && led < people.ids.length / 2, `${led} people take other ways`);
  assert.ok(haste < 1.2, `somebody walks ${haste.toFixed(2)} times as fast`);
});

test('without the look they walk exactly as before', () => {
  const { segments } = { segments: [{ from: { x: 80, z: -30 }, to: { x: 95, z: 10 }, start: 0, length: 42.7 }] }, route = { segments };
  assert.equal(walkedSegments(route), segments);
  solids.setActive(true);
  assert.notEqual(walkedSegments(route), segments);
  solids.setActive(false);
  assert.equal(walkedSegments(route), segments);
  for (const id of people.ids) for (let i = 0; i < MANY; i += 25) {
    const { visible, transfer, position: { x, z } } = people.at(id, i * STEP), [p, q] = today.get(id).subarray(i * 3, i * 3 + 2);
    assert.ok(visible && !transfer ? x === p && z === q : p !== p, `${id} at ${x}, ${z}`);
  }
});

test('a way is led round from both sides alike, and one that meets nothing is left alone', () => {
  const clear = [{ x: 0, z: -118 }, { x: 0, z: -90 }, { x: 40, z: -60 }];
  assert.equal(leadAround(clear), clear);
  for (const { across: [a, b], via, hills } of DETOURS) {
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, long = Math.hypot(b.x - a.x, b.z - a.z), n = { x: (b.z - a.z) / long, z: (a.x - b.x) / long };
    const way = [40, -40].map(s => ({ x: middle.x + n.x * s, z: middle.z + n.z * s })), there = leadAround(way), back = leadAround([...way].reverse());
    assert.ok(there.length > way.length && via.some(p => there.includes(p)), `${middle.x} ${middle.z}`);
    assert.deepEqual([there[0], there.at(-1)], way);
    assert.deepEqual(back.map(({ x, z }) => [x.toFixed(6), z.toFixed(6)]), [...there].reverse().map(({ x, z }) => [x.toFixed(6), z.toFixed(6)]));
    if (hills) assert.equal(leadAround(way, { hills: false }).some(p => via.includes(p)), false, 'on flat ground there is nothing to go round');
  }
});

test('they stay on the road below the bridge, also while a player stands on it', () => {
  const { x, z } = backAt(-1.2, (BRIDGE.house + BRIDGE.pier) / 2);
  assert.equal(peopleGroundHeight(x, z), ownGroundHeight(x, z));
  solids.setActive(true);
  const road = peopleGroundHeight(x, z);
  assert.equal(roadviewGroundHeight(x, z), road);
  Object.assign(player, { x, z, y: footOffset + BRIDGE.deck - hillGround(x, z) });
  assert.ok(roadviewGroundHeight(x, z) > road + 2, 'the player stands on the bridge');
  assert.equal(peopleGroundHeight(x, z), road);
  solids.setActive(false);
  Object.assign(player, { x: 40, y: footOffset, z: -118 });
  assert.equal(peopleGroundHeight(x, z), ownGroundHeight(x, z));
});
