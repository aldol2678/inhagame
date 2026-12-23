import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { JEONGSEOK_CAMPUS_RETURN, JEONGSEOK_ENTRANCE } from '../src/jeongseok/interior-rooms.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// The terrace before 정석: the one place where people walk on other ground than today while the look is shown.
await nullApp();
const [front, { createSolids, keptSolids }, { loadLiftField }, { drawHouse }, { LIFT_HOUSES }, { guideSteps }, { finish }] = await Promise.all([
  'library-front', 'solids', 'lift', 'building-plans', 'lift-data', 'guide', 'steps'
].map(name => import(`../src/anime-canal/${name}.js`)));
const { FLIGHT, FLIGHTS, FRONT_DOOR, FRONT_WAYS, TERRACE, WAY, frontAt, frontGround, frontOf, frontWalk, isOldFront, raisedLevel } = front;
const field = loadLiftField(), foot = WALK_SHAPE.footOffset, solids = createSolids({ getPlayerPosition: () => ({ x: 0, z: -118 }) });
/** How high somebody stands above the lawns of the canal, in the picture. */
const drawn = (x, z) => roadviewGroundHeight(x, z) + field.heightAt(x, z);
const shown = run => { solids.setActive(true); try { return run(); } finally { solids.setActive(false); } };
/** Walks to a place in small steps, on the ground, and tells where one arrives and the highest step on the way. */
function walk(from, to, step = .12) {
  const many = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step), dx = (to.x - from.x) / many, dz = (to.z - from.z) / many;
  let at = { ...from, y: roadviewGroundHeight(from.x, from.z) + foot }, steepest = 0;
  for (let k = 0; k < many; k++) {
    const next = moveAroundObstacles(at, dx, dz);
    steepest = Math.max(steepest, Math.abs(drawn(next.x, next.z) - drawn(at.x, at.z)));
    at = { ...next, y: roadviewGroundHeight(next.x, next.z) + foot };
  }
  return { ...at, steepest };
}

test('without the look nothing of the terrace is there', () => {
  const places = []; for (let u = -26; u < 84; u += 1.7) for (let v = -7; v < 11; v += .9) places.push(frontAt(u, v));
  const today = places.map(({ x, z }) => roadviewGroundHeight(x, z));
  const above = shown(() => places.map(({ x, z }) => roadviewGroundHeight(x, z)));
  assert.ok(above.some((y, i) => Math.abs(y - today[i]) > 1));
  assert.deepEqual(places.map(({ x, z }) => roadviewGroundHeight(x, z)), today);
  setRaisedGround(() => 3); assert.equal(roadviewGroundHeight(0, 0), 3); setRaisedGround(); assert.notEqual(roadviewGroundHeight(0, 0), 3);
  // Only today's own guards and beds before the house make room for it.
  const gone = OBSTACLES.filter(isOldFront);
  assert.ok(gone.length > 20 && gone.every(({ id }) => id.startsWith('library_')) && keptSolids(OBSTACLES).length === OBSTACLES.length - gone.length);
});

test('the hills under the terrace are stored as they were planned, and people stand on what is drawn', () => {
  let looked = 0;
  for (let u = WAY.foot + .5; u < TERRACE.north; u += .45) for (let v = -5; v < 8.5; v += .35) {
    const { x, z } = frontAt(u, v), level = raisedLevel(u, v);
    if (level === null) continue;
    looked++;
    assert.ok(Math.abs(field.heightAt(x, z) - frontGround(x, z)) < .006, `the ground at ${u.toFixed(1)}, ${v.toFixed(1)}`);
    assert.ok(frontWalk(x, z) > -1e-9 && Math.abs(frontWalk(x, z) + field.heightAt(x, z) - level) < .006, `${frontWalk(x, z)} at ${u.toFixed(1)}, ${v.toFixed(1)}`);
  }
  assert.ok(looked > 2500);
  // The steps that are drawn are the steps one climbs.
  const { position, index } = drawHouse('bldg_jungseok_front').finish(), treads = new Set();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [...position.subarray(index[t + k] * 3, index[t + k] * 3 + 3)]), y = (a[1] + b[1] + c[1]) / 3;
    // They lean a little, because the road they come from rises.
    const p = b.map((n, k) => n - a[k]), q = c.map((n, k) => n - a[k]), up = p[2] * q[0] - p[0] * q[2];
    if (up < .95 * Math.hypot(p[1] * q[2] - p[2] * q[1], up, p[0] * q[1] - p[1] * q[0])) continue;
    const [u, v] = frontOf((a[0] + b[0] + c[0]) / 3, -(a[2] + b[2] + c[2]) / 3);
    if (v < FLIGHT.from + .02 || v > FLIGHT.to - .02 || !FLIGHTS.some(flight => { const [p, q] = front.flightSides(flight, v); return u > p + .1 && u < q - .1; })) continue;
    if (y > TERRACE.floor - .02) continue;           // the caps of the cheeks
    treads.add(front.TREADS.findIndex(([, end]) => v < end));
    assert.ok(Math.abs(raisedLevel(u, v) - y) < .03, `a tread at ${u.toFixed(1)}, ${v.toFixed(2)} lies at ${y.toFixed(2)}, one stands at ${raisedLevel(u, v).toFixed(2)}`);
  }
  assert.ok(treads.size >= FLIGHT.steps - 2, `${treads.size} treads`);
});

test('one walks up both flights, along the promenade and down the stepped way, to the doors', () => shown(() => {
  for (const way of FRONT_WAYS) for (const chain of [way, way.toReversed()]) for (let i = 1; i < chain.length; i++) {
    const from = frontAt(...chain[i - 1]), to = frontAt(...chain[i]), end = walk(from, to);
    assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < .02, `${chain[i - 1]} to ${chain[i]} ends at ${frontOf(end.x, end.z).map(n => n.toFixed(1))}`);
    assert.ok(end.steepest < .16, `a step of ${end.steepest.toFixed(2)} on the way from ${chain[i - 1]} to ${chain[i]}`);
  }
  // The door opens where it always did, and whoever comes out stands on the floor.
  const door = frontAt(...FRONT_DOOR), { position, radius } = JEONGSEOK_ENTRANCE, { x, y, z } = JEONGSEOK_CAMPUS_RETURN.position;
  const inside = walk(door, position), way = Math.hypot(inside.x - position.x, inside.z - position.z);
  assert.ok(way < radius, `${way} from the door`);
  assert.ok(Math.abs(y - foot - roadviewGroundHeight(x, z)) < .01 && canOccupy({ x, y, z }));
  assert.ok(Math.abs(TERRACE.floor - LIFT_HOUSES.bldg_jungseok - roadviewGroundHeight(door.x, door.z)) < .05);
}));

test('nobody falls off the terrace or climbs it where there are no stairs', () => shown(() => {
  const step = .25;
  let moves = 0;
  for (let u = -26; u <= 82; u += .5) for (let v = -6; v <= 9; v += step) {
    const p = frontAt(u, v), at = { ...p, y: roadviewGroundHeight(p.x, p.z) + foot };
    if (!canOccupy(at)) continue;
    for (const [du, dv] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const to = frontAt(u + du, v + dv), end = moveAroundObstacles(at, to.x - p.x, to.z - p.z);
      if (Math.hypot(end.x - p.x, end.z - p.z) < step * .9) continue;
      moves++;
      assert.ok(Math.abs(drawn(end.x, end.z) - drawn(p.x, p.z)) < .32, `from ${u}, ${v} by ${du}, ${dv}: ${(drawn(end.x, end.z) - drawn(p.x, p.z)).toFixed(2)}`);
    }
  }
  assert.ok(moves > 30_000, `${moves}`);
}));

test('the guide leads up the stairs, and around the house instead of through it', () => {
  const guide = finish(guideSteps()), place = createMiniMapDataSource().poiRegistry().list({ includeHidden: true }).find(({ poiId }) => poiId === 'poi.jungseok');
  const target = guide.poiTarget(place), [u, v] = frontOf(target.approach.x, target.approach.z);
  assert.ok(Math.abs(u - FRONT_DOOR[0]) + Math.abs(v - FRONT_DOOR[1]) < 1e-9 && target.arrivalRadius < 3);
  const walls = keptSolids(OBSTACLES).concat(solids.solids).filter(({ polygon, minY = 0, maxY = 0 }) => polygon?.length > 2 && maxY >= 1.2 && minY <= .5);
  for (const from of [{ x: 0, z: -90 }, { x: 50, z: -14 }, { x: 20, z: 60 }, { x: -35, z: -49 }, { x: -60, z: -10 }, { x: 140, z: 100 }]) {
    const { points, mode } = guide.solver.solve(from, target.approach), last = points.slice(-3);
    assert.equal(mode, 'NETWORK');
    for (let i = 1; i < last.length; i++) for (let k = 0; k <= 40; k++) {
      const x = last[i - 1].x + (last[i].x - last[i - 1].x) * k / 40, z = last[i - 1].z + (last[i].z - last[i - 1].z) * k / 40;
      assert.ok(!walls.some(({ polygon }) => polygon.every(({ x: a, z: b }, n) => { const { x: c, z: d } = polygon[(n + 1) % polygon.length]; return ((c - a) * (z - b) - (d - b) * (x - a)) * orientation(polygon) > 0; })), `from ${from.x}, ${from.z} through a wall at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});
const orientation = polygon => Math.sign(polygon.reduce((sum, p, i) => { const q = polygon[(i + 1) % polygon.length]; return sum + p.x * q.z - q.x * p.z; }, 0));
