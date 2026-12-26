import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { FACILITIES } from '../src/campus-facilities.js';
import { WALKWAY_PROPS } from '../src/north-walkway-layout.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { canOccupy } from '../src/world-collision.js';

// 5호관 in the look: its court is as wide as in the photographs and still closed, its lane is free and leads past the bays, the ground before its doors is one slope, and what stands on the walk beside it stands on the ground.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ FIVE_ANNEX, FIVE_BEDS, FIVE_BIKES, FIVE_MIDDLE, FIVE_MOVES, FIVE_POSTS, FIVE_RINGS, fiveAt, fiveOf, fiveSolids, fiveWay, LANE_KERB, NICHE }, { builtSolids, keptSolids }, { KIND, collectGround }, { layRoads }, { parkedCars }, { loadLiftField }, { LIFT_HOUSES }, { placed }, { neighbourHouses }, { streetSteps }, { finish }, { wallsOf }, { CampusChunkRenderer }, { RenderChunkRegistry }] =
  await Promise.all([load('five-front'), load('solids'), load('ground-tiles'), load('road-plan'), load('car-list'), load('lift'), load('lift-data'), load('placed-houses'), load('neighbours'), load('street-things'), load('steps'), load('building-shapes'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), { faces, paints } = layRoads(collectGround(base));
const near = ({ polygon }) => !polygon || polygon.some(({ x, z }) => { const [u, v] = fiveOf(x, z); return u > -60 && u < 90 && v > -40 && v < 100; });
const look = [...keptSolids(OBSTACLES), ...builtSolids()].filter(near), free = (u, v, list = look) => { const [x, z] = fiveAt(u, v); return canOccupy({ x, y: WALK_SHAPE.footOffset + roadviewGroundHeight(x, z), z }, WALK_SHAPE, list); };
const area = ring => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.x * q.z - q.x * p.z; }, 0)) / 2;
const line = (points, step = .25) => points.slice(1).flatMap((q, i) => { const p = points[i], many = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step); return Array.from({ length: many + 1 }, (_, k) => [p[0] + (q[0] - p[0]) * k / many, p[1] + (q[1] - p[1]) * k / many]); });
/** What lies uppermost on the ground at a place of the street front. */
function topAt(u, v) {
  const [x, z] = fiveAt(u, v);
  let best = -Infinity, kind = null;
  for (let t = 0; t < faces.count; t++) {
    const k = t * 9, c = faces.corners, ax = c[k], az = c[k + 2], bx = c[k + 3], bz = c[k + 5], cx = c[k + 6], cz = c[k + 8];
    if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x) || (az < z && bz < z && cz < z) || (az > z && bz > z && cz > z)) continue;
    const size = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); if (!size) continue;
    const s = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / size, w = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / size;
    if (s < 0 || w < 0 || s + w > 1) continue;
    const y = c[k + 1] + s * (c[k + 4] - c[k + 1]) + w * (c[k + 7] - c[k + 1]);
    if (y >= best) { best = y; ({ kind } = paints[faces.tags[t]]); }
  }
  return kind;
}

test('the court is wider than on the open map, and nobody gets into it or through a wall', () => {
  const own = FACILITIES.find(({ id }) => id === 'bldg_05'), { rings, parts, height } = placed('bldg_05');
  assert.equal(rings, FIVE_RINGS); assert.ok(area(rings[1]) > area(own.rings[1]) * 1.25 && height < own.height, `${area(rings[1])} ${area(own.rings[1])}`);
  // The parts it is made of cover the house and leave the court open.
  assert.ok(Math.abs(parts.reduce((sum, part) => sum + area(part), 0) - area(rings[0]) + area(rings[1])) < .5);
  // From the lane one reaches both entrances and goes round the house, but not into it.
  const step = .4, key = (i, j) => `${i},${j}`, seen = new Set([key(0, 0)]), start = [2, -4.5], todo = [[0, 0]];
  for (const [i, j] of todo) for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
    const u = start[0] + a * step, v = start[1] + b * step;
    if (seen.has(key(a, b)) || u < -42 || u > 57 || v < -9 || v > 82 || !free(u, v)) continue;
    seen.add(key(a, b)); todo.push([a, b]);
  }
  const reached = (u, v) => { const [i, j] = [(u - start[0]) / step, (v - start[1]) / step].map(Math.round); return [-1, 0, 1].some(a => [-1, 0, 1].some(b => seen.has(key(i + a, j + b)))); };
  for (const [u, v] of [[FIVE_MIDDLE, -.6], [-4.6, 4.4], [-34.6, 30], [52, 40], [10, 76]]) assert.ok(reached(u, v), `${u}, ${v} cannot be reached`);
  for (const [i, j] of todo) { const [x, z] = fiveAt(start[0] + i * step, start[1] + j * step); assert.ok(!polygonOverlap(x, z, rings[0], 0), `inside the house at ${fiveOf(x, z)}`); }
  assert.ok(!free((FIVE_ANNEX.us[0] + FIVE_ANNEX.us[1]) / 2, (FIVE_ANNEX.vs[0] + FIVE_ANNEX.vs[1]) / 2));
});

test('the lane before it: free from end to end, asphalt and one raised crossing all along, the cars beside it', () => {
  const way = FIVE_MOVES.map(([, place]) => fiveOf(...place)), cars = parkedCars().map(({ x, z }) => fiveOf(x, z)).filter(([u, v]) => u > -36 && u < 47 && v > LANE_KERB && v < 0);
  assert.ok(cars.length > 14, `${cars.length} cars`);
  for (const [u, v] of line(way)) { assert.ok(free(u, v), `${u.toFixed(1)}, ${v.toFixed(1)}`); }
  for (const [u, v] of line(way, 2)) assert.ok([KIND.asphalt, KIND.marking, KIND.plaza].includes(topAt(u, v)), `${u.toFixed(1)}, ${v.toFixed(1)}: ${topAt(u, v)}`);
  // The game's line of this lane goes there, every other one stays.
  assert.deepEqual(fiveWay([[-60.91, 96.95], [-37.47, 84.43], [0, 0]]), [FIVE_MOVES[0][1], FIVE_MOVES[1][1], [0, 0]]);
  // Nothing grows on asphalt where the photographs show beds, and the short road up to the doors is a stair.
  for (const [[u0, u1], [v0, v1]] of Object.values(FIVE_BEDS)) assert.ok([KIND.soil, KIND.grass].includes(topAt((u0 + u1) / 2, (v0 + v1) / 2)));
  for (const [u, v] of line([[21.85, -6.4], [21.85, -12.8]], .3)) assert.notEqual(topAt(u, v), KIND.asphalt, `${u}, ${v}`);
  // Beyond the beds a strip of lawn, and behind it the brick walk along the avenue, which ends beside the great plane before the doors.
  assert.ok([19, 25].every(u => topAt(u, -8) === KIND.soil && topAt(u, -10) === KIND.grass) && [KIND.brick, KIND.marking].includes(topAt(19, -11.5)) && topAt(25, -11.5) === KIND.grass);
  for (const [from, to, v] of FIVE_BIKES) assert.ok(to > from && v > LANE_KERB && ![...cars].some(([u, w]) => u > from - .6 && u < to + .6 && Math.abs(w - v) < 1.1), `${from}`);
});

test('people walk between the posts, and the ground before the doors falls evenly', () => {
  const own = fiveSolids(); assert.equal(own.filter(({ id }) => id.startsWith('five_post_')).length, FIVE_POSTS.length);
  for (const p of [...line([[FIVE_MIDDLE, -8], [FIVE_MIDDLE, -.6]]), ...line([[12, -3.47], [32, -3.47]])]) assert.ok(free(...p), `${p}`);
  const hills = loadLiftField(), high = (u, v) => hills.heightAt(...fiveAt(u, v)), floor = LIFT_HOUSES.bldg_05;
  for (let u = 13; u <= 31; u += 1) {
    if (Math.abs(u - FIVE_MIDDLE) < 4.5) assert.ok(Math.abs(high(u, -.3) - floor) < .06, `the door sill at ${u}: ${high(u, -.3)}`);
    for (let v = -1; v >= -5.5; v -= .5) assert.ok(high(u, v) <= high(u, v + .5) + .03 && high(u, v) > high(u, v + .5) - .2, `${u}, ${v}: ${high(u, v)} after ${high(u, v + .5)}`);
    for (let v = -1; v >= -5; v -= 1) assert.ok(Math.abs(high(u, v) - high(u + 1, v)) < .12, `${u}, ${v} beside the next`);
  }
  assert.ok(NICHE.top - NICHE.foot > .8);
});

test('the café looks at the avenue, and what stands on the walk beside 5호관 stands on the ground', () => {
  const cafe = neighbourHouses().filter(({ look: kind }) => kind === 'cafe'); assert.equal(cafe.length, 1);
  const [{ ring, front }] = cafe, { out, length } = wallsOf(ring).find(({ index }) => index === front), into = fiveAt(0, 0).map((n, k) => n - fiveAt(0, -1)[k]);
  assert.ok(out.x * into[0] + out.z * into[1] < -.95 && length < 6, 'its narrow side with the sign faces the avenue');
  // Counted from the ground under every corner: lamps, tubs, bicycles start at the ground, and there are all the lamps the game has there.
  const { shell, at } = finish(streetSteps()).find(({ id }) => id === 'street_north'), { position } = shell.finish(), corners = Array.from({ length: position.length / 3 }, (_, i) => [position[i * 3], position[i * 3 + 1], -position[i * 3 + 2]]);
  assert.equal(at, undefined);
  const lamps = WALKWAY_PROPS.filter(({ kind }) => kind === 'globe'); assert.ok(lamps.length > 1);
  for (const { position: { x, z } } of lamps) {
    const own = corners.filter(([a, , b]) => Math.hypot(a - x, b - z) < .5), ys = own.map(([, y]) => y);
    assert.ok(own.length > 20 && Math.min(...ys) < .05 && Math.max(...ys) > 1.5 && Math.max(...ys) < 4, `the lamp at ${x.toFixed(1)}, ${z.toFixed(1)}: ${Math.min(...ys)} … ${Math.max(...ys)}`);
  }
});
