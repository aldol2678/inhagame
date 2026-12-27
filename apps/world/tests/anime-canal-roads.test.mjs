import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { campusReliefHeight } from '../src/campus-relief.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { edgeFrame, POND_RING, roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';
import { GAZEBO } from '../src/landmark-detail-layout.js';
import { SPORTS_CUT_RING, SPORTS_FLOOR, SPORTS_SIDE_ENTRIES } from '../src/stadium-stands-layout.js';
import { FOUNTAIN_WALLS, isFountain, STAIR } from '../src/anime-canal/fountain-garden.js';
import { strokesOf } from '../src/anime-canal/lettering.js';
import { FLIGHT, FLIGHTS, flightSides, frontOf, raisedLevel, RAMP, TERRACE } from '../src/anime-canal/library-front.js';
import { backLevel, backOf, BRIDGE, CLIMB, EAST, PATH, STAIRS, WEST } from '../src/anime-canal/hall-back.js';
import { hillWalk } from '../src/anime-canal/raised-ground.js';
import { hallAt, hallOf } from '../src/anime-canal/student-hall.js';
import { CURVE, FLOORS } from '../src/anime-canal/student-front.js';
import { landingWalk } from '../src/anime-canal/five-east.js';
import { BANK_ROWS, bankHeight, BED, BRINK, toPond } from '../src/anime-canal/pond-bank.js';
import { POND_LEVEL, POND_WATER_Y } from '../src/anime-canal/pond-frame.js';
import { techWalk } from '../src/anime-canal/tech-square.js';
import { BEDS, towerOf, towerWalk } from '../src/anime-canal/tower-square.js';
import { within } from '../src/anime-canal/real-map.js';
import { finish } from '../src/anime-canal/steps.js';

// The sheets the anime look lays over today's ground: roads, lots, beds, paint and letters.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ KIND, collectGround }, { layRoads, ROAD_ZONES }, { parted, Sheets, PAINT, LEVEL }, { CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps }, { createAnimeSky }, { SKY_VERTEX_GLSL, SKY_VERTEX_WGSL }, { loadLiftField }, { CampusChunkRenderer }, { RenderChunkRegistry }] =
  await Promise.all([load('ground-tiles'), load('road-plan'), load('road-tools'), load('campus-map'), load('sky'), load('sky-shader'), load('lift'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const EDGE = { minX: CAMPUS_FRAME.minX, maxX: CAMPUS_FRAME.minX + CAMPUS_FRAME.width, minZ: CAMPUS_FRAME.minZ, maxZ: CAMPUS_FRAME.minZ + CAMPUS_FRAME.depth };
/** The two flights before 정석, which are drawn over plain slabs. */
const onStairs = (x, z) => { const [u, v] = frontOf(x, z); return v > TERRACE.edge && v <= FLIGHT.to && FLIGHTS.some(flight => { const [a, b] = flightSides(flight, v); return u >= a && u <= b; }); };
const onRamp = (u, v) => u > RAMP.sides[0] && u < RAMP.sides[1] && v > RAMP.foot && v < RAMP.head;
const isRaised = (x, z) => { const [u, v] = frontOf(x, z); return raisedLevel(u, v) !== null || onRamp(u, v); };
/** Below the great stair of the garden with the fountain, and in its walls, nobody sees the ground or stands on it. */
const inWall = (u, v) => (u > STAIR.sides[0] - .2 && u < STAIR.sides[1] + .2 && v > STAIR.foot - .2 && v < .3) || FOUNTAIN_WALLS.some(({ line, half }) => line.some(([bu, bv], i) => {
  if (!i) return false;
  const [au, av] = line[i - 1], du = bu - au, dv = bv - av, t = Math.min(1, Math.max(0, ((u - au) * du + (v - av) * dv) / (du * du + dv * dv)));
  return Math.hypot(u - au - du * t, v - av - dv * t) < half + .3;
}));
/** Behind 본관 the sheets of the terraces lie on their floor; those of the road go on below the lowest steps and up to the pier of the bridge. */
const behindHall = (x, z) => { const [u, b] = backOf(x, z); return u > -36 && u < 30 && b > 9 && b < BRIDGE.out + .5 ? [u, b] : null; };
const onBackSteps = (u, b, rim = .3) => (b > CLIMB.top - rim && b < CLIMB.foot + rim && STAIRS.some(([u0, u1]) => u > u0 - rim && u < u1 + rim)) || (b > PATH.foot - rim && b < PATH.head + rim && u > PATH.sides[0] - rim && u < PATH.sides[1] + rim) || (b > BRIDGE.pier - rim && u > BRIDGE.sides[0] - rim && u < BRIDGE.sides[1] + rim);
/** The floors of the terraces reach half a step below the walls of the great hall. */
const belowHall = (u, b) => (u > WEST.end - .05 && u < WEST.end + .55 && b < 21.05) || (u > EAST.end - .55 && u < EAST.end + .05 && b < CLIMB.top + .05);
/** The bed of 인경호 goes on below the floor of its pavilion, and the shore below the little bridge to it. */
const underPavilion = (x, z) => polygonOverlap(x, z, GAZEBO.ring) || (Math.abs(z - GAZEBO.center.z) <= GAZEBO.entryHalfWidth && x > GAZEBO.center.x + GAZEBO.entryStart && x < GAZEBO.center.x);
/** Some sheets have a shape of their own: they take the place of the ground instead of lying on it. The bank of 인경호 has a test here; the stand above the courts, the avenue over it, the road west of 정석 and the western side of the stadium have theirs in anime-canal-stadium.test.mjs. */
const isShaped = t => Boolean(scene.paints[scene.faces.tags[t]].shaped);
/** Soil lies below the planters around 비룡탑, where nobody sees it. */
const inPlanter = (x, z) => BEDS.some(({ ring }) => within(towerOf(x, z), ring));
const walked = (x, z) => hillWalk(x, z, () => 0);
const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), today = collectGround(base), scene = layRoads(today);
/** What lies below a sheet with a shape of its own is not seen. */
const SQUARE = 2, shapedIn = new Map(), squareOf = v => Math.floor(v / SQUARE);
for (let t = scene.faces.laid; t < scene.faces.count; t++) if (isShaped(t)) {
  const ring = [0, 3, 6].map(k => ({ x: scene.faces.corners[t * 9 + k], y: scene.faces.corners[t * 9 + k + 1], z: scene.faces.corners[t * 9 + k + 2] })), [xs, zs] = ['x', 'z'].map(axis => ring.map(p => p[axis]));
  for (let i = squareOf(Math.min(...xs)); i <= squareOf(Math.max(...xs)); i++) for (let j = squareOf(Math.min(...zs)); j <= squareOf(Math.max(...zs)); j++) { const key = `${i},${j}`; if (!shapedIn.has(key)) shapedIn.set(key, []); shapedIn.get(key).push(ring); }
}
const shapedNear = (x, z, rim) => (shapedIn.get(`${squareOf(x)},${squareOf(z)}`) ?? []).filter(ring => polygonOverlap(x, z, ring, rim)), underShaped = (x, z) => shapedNear(x, z, .001).length > 0;      // also on the line between two of its pieces
/** How high above the hills the uppermost of them lies at a place on it or at its edge. */
const shapedAbove = (x, z) => Math.max(...shapedNear(x, z, .01).flatMap(([a, b, c]) => {
  const size = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x), s = ((x - a.x) * (c.z - a.z) - (z - a.z) * (c.x - a.x)) / size, w = ((b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x)) / size;
  return Math.abs(size) < 1e-3 ? [] : [a.y + s * (b.y - a.y) + w * (c.y - a.y)];
}));
/** The highest sheet at a place: a road may go on below the edge of a terrace, where nobody sees it. */
const { top } = finish(surfaceSteps(scene)), highestAt = (x, z) => top[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];

test('every part of the road plan lays or repaints something, and today\'s ground stays below it', () => {
  for (const [name, zone] of Object.entries(ROAD_ZONES)) {
    const sheets = new Sheets(today);
    zone(sheets);
    const shaped = sheets.shapes.flatMap(({ tags }) => tags);
    assert.ok(sheets.tags.length + sheets.holes.length + shaped.length > 6, `${name}: ${sheets.tags.length} triangles`);
    assert.ok(sheets.corners.every(Number.isFinite) && sheets.shapes.every(({ corners }) => corners.every(Number.isFinite)), name);
  }
  assert.ok(scene.faces.count > today.faces.count + 4000);
  assert.equal(scene.pieces, today.pieces);
  // Paint is taken away in places; what was covered still is, except where stairs of the look stand in a hole.
  const { kind: before } = finish(surfaceSteps(today)), { kind: after } = finish(surfaceSteps(scene)), sheets = new Sheets(today), bare = [];
  ROAD_ZONES.hallFront(sheets); ROAD_ZONES.hallBack(sheets);
  const stairs = sheets.holes.filter(hole => !('will' in hole)).map(({ ring }) => ring.map(([x, z]) => ({ x, z })));
  // The two flights and the porch before 본관; behind it four pits, the stair of the path, and the bridge with its ramp.
  assert.equal(stairs.length, 3 + 7);
  // The curved steps before 학생회관 stand in a hole as well; what else is dug out there has floors of its own.
  stairs.push([...CURVE.high, ...[...CURVE.low].reverse()].map(([u, v]) => hallAt(u, v)));
  before.forEach((kind, k) => {
    if (kind === 255 || after[k] !== 255) return;
    const x = CAMPUS_FRAME.minX + (k % CAMPUS_MAP.columns + .5) * CAMPUS_MAP.step, z = CAMPUS_FRAME.minZ + (Math.floor(k / CAMPUS_MAP.columns) + .5) * CAMPUS_MAP.step;
    if (!stairs.some(ring => polygonOverlap(x, z, ring, .3))) bare.push(`${x}, ${z}`);
  });
  assert.deepEqual(bare, []);
});

test('the sheets lie flat on the ground that people walk on', context => {
  setRaisedGround(walked); context.after(() => setRaisedGround());
  const highest = Math.max(...Object.values(LEVEL)), ring = SPORTS_CUT_RING;
  sheets: for (let t = scene.faces.laid; t < scene.faces.count; t++) {
    if (isShaped(t)) continue;
    const corners = scene.faces.corners.subarray(t * 9, t * 9 + 9), normal = scene.faces.normals.subarray(t * 3, t * 3 + 3);
    // What is laid on the terrace before 정석 lies on the floor people walk on there, in pieces of its own, some of them below the low steps of its way.
    const [mx, my, mz] = [0, 1, 2].map(k => (corners[k] + corners[k + 3] + corners[k + 6]) / 3), raised = isRaised(mx, mz);
    assert.ok(normal[1] > (raised || isFountain(...frontOf(mx, mz)) ? .8 : .9), `sheet ${t} leans: ${normal}`);
    const [u] = frontOf(mx, mz);
    if (raised && raisedLevel(...frontOf(mx, mz)) === null && Math.min(u - RAMP.sides[0], RAMP.sides[1] - u) < .25) continue;   // the rim of the ramp, too near to the wall of the house for anybody to stand there
    // The garden with the fountain has a floor, banks and ramps of its own.
    const [gu, gv] = frontOf(mx, mz);
    if (gu > 43.4 && ([0, .1].some(d => isFountain(gu, gv - d)) || inWall(gu, gv))) { const above = my - roadviewGroundHeight(mx, mz); assert.ok(inWall(gu, gv) || (above > -.1 && above < highest + .1), `${above} above the garden at ${gu}, ${gv}`); continue; }
    const back = behindHall(mx, mz);
    if (back && belowHall(...back)) continue;
    if (back && (onBackSteps(...back) || backLevel(...back) !== null)) { const above = my - roadviewGroundHeight(mx, mz); assert.ok(onBackSteps(...back) || (above > -.05 && above < highest + .1) || highestAt(mx, mz) - roadviewGroundHeight(mx, mz) > -.05, `${above} above the terrace behind 본관 at ${back}`); continue; }
    if (raised && !onStairs(mx, mz)) { const above = my - roadviewGroundHeight(mx, mz); assert.ok(above > -.05 && above < highest + .1, `${above} above the terrace at ${frontOf(mx, mz)}`); continue; }
    // The square of 비룡탑 has steps and floors of its own too.
    if (inPlanter(mx, mz)) continue;
    for (const [square, walk] of [['비룡탑', towerWalk], ['하이테크센터', techWalk]]) if (walk(mx, mz) !== null) { const above = my - roadviewGroundHeight(mx, mz); assert.ok(above > -.05 && above < highest + .1, `${above} above the square of ${square} at ${mx}, ${mz}`); continue sheets; }
    for (let k = 0; k < 9; k += 3) {
      const [x, y, z] = corners.subarray(k, k + 3), above = y - campusReliefHeight(x, z), deep = y - SPORTS_FLOOR;
      // On the sunken floor of the stadium the sheets lie further apart, because nothing spreads them there.
      if (y < -.5) assert.ok(deep > -.001 && deep < .061 && polygonOverlap(x, z, ring), `${deep} above the floor of the stadium at ${x}, ${z}`);
      else assert.ok(above > -.001 && above < highest + .001, `${above} above the lawn at ${x}, ${z}`);
      assert.ok(x >= EDGE.minX && x <= EDGE.maxX && z >= EDGE.minZ && z <= EDGE.maxZ, `${x}, ${z}`);
    }
  }
});

test('a hole may have any simple shape: what lies in it is cut out, and nothing else', () => {
  const area = ring => Math.abs(ring.reduce((sum, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return sum + x * q - p * z; }, 0)) / 2, plan = part => part.map(([x, , z]) => [x, z]);
  for (const [name, ring, [inside, outside]] of [
    ['a square', [[0, 0], [4, 0], [4, 3], [0, 3]], [[[1, 1], [3.5, 2.5]], [[5, 1], [-1, 1]]]],
    ['an L', [[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]], [[[5, 1], [1, 4], [1, 1]], [[3, 3], [2.2, 4.8], [5.8, 2.2]]]],
    ['an arrow', [[0, 0], [5, -3], [2, 0], [5, 3]], [[[1, 0], [4, -2.2], [4, 2.2]], [[3, 0], [4.8, 0]]]]
  ]) for (const way of [ring, [...ring].reverse()]) {
    const sheets = new Sheets({ paints: [] }); let left = [[[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10]]];
    sheets.hole(way);
    for (const hole of sheets.holes) left = left.flatMap(part => parted(part, hole.ring)?.around ?? [part]);
    const gone = 400 - left.reduce((sum, part) => sum + area(plan(part)), 0), lies = place => left.some(part => within(place, plan(part)));
    assert.ok(Math.abs(gone - area(ring)) < 1e-9, `${name}: ${gone} cut out instead of ${area(ring)}`);
    assert.ok(!inside.some(lies) && outside.every(lies), name);
  }
});

test('the bank of 인경호 leads without a gap from the ground beside it down below the water, and lies nowhere else', () => {
  const own = new Sheets(today); ROAD_ZONES.pondBank(own);
  const ground = loadLiftField().heightAt, water = POND_LEVEL + POND_WATER_Y, bank = finish(own.overSteps(today, ground)), { corners, normals, tags, laid, count } = bank.faces, cover = new Map(), cell = .2, name = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  let faces = 0;
  for (let t = laid; t < count; t++) {
    if (!bank.paints[tags[t]].shaped) continue;
    faces++;
    const own = [0, 3, 6].map(k => [corners[t * 9 + k], corners[t * 9 + k + 1], corners[t * 9 + k + 2]]), area = ([ax, , az], [bx, , bz], [cx, , cz]) => (bx - ax) * (cz - az) - (cx - ax) * (bz - az), whole = area(...own);
    // Nothing hangs over, and nothing but a splinter stands upright.
    assert.ok(normals[t * 3 + 1] > (Math.abs(whole) > 2e-3 ? .25 : 0), `a piece of the bank stands upright: ${normals[t * 3 + 1]}`);
    for (const [x, y, z] of own) {
      const { out } = toPond(x, z);
      // At a corner of the pond the outermost and the innermost row reach further than along its sides.
      assert.ok(out < (BRINK + .12) * 1.6 && out > BANK_ROWS.at(-1) * 1.1, `the bank reaches ${out} from the water at ${x}, ${z}`);
      assert.ok(Math.abs(y + ground(x, z) - bankHeight(x, z, ground)) < .002, `${y + ground(x, z)} instead of ${bankHeight(x, z, ground)} at ${x}, ${z}`);
    }
    // Which small squares of the plan this piece covers.
    const [xs, zs] = [own.map(([x]) => x), own.map(([, , z]) => z)];
    for (let x = Math.floor(Math.min(...xs) / cell) * cell + cell / 2; x < Math.max(...xs); x += cell) for (let z = Math.floor(Math.min(...zs) / cell) * cell + cell / 2; z < Math.max(...zs); z += cell) {
      const p = [x, 0, z];
      if (Math.abs(whole) > 1e-6 && [[p, own[1], own[2]], [own[0], p, own[2]], [own[0], own[1], p]].every(part => area(...part) / whole > -1e-6)) cover.set(name(x, z), (cover.get(name(x, z)) ?? 0) + 1);
    }
  }
  assert.ok(faces > 800, `${faces} pieces`);
  // Where a corner of one piece lies in the middle of its neighbour's side, it lies on that side: else a hairline stays open between them, and one looks through the ground.
  const pieces = [], known = new Map(); let joints = 0;
  for (let t = laid; t < count; t++) if (bank.paints[tags[t]].shaped) { const piece = [0, 3, 6].map(k => { const [x, y, z] = corners.subarray(t * 9 + k, t * 9 + k + 3); return [x, y + ground(x, z), z]; }); if (piece.every(([x, , z]) => toPond(x, z).out > -.17)) pieces.push(piece); }
  for (const [x, y, z] of pieces.flat()) { const square = name(x, z); if (!known.has(square)) known.set(square, new Map()); known.get(square).set(`${x},${z},${y}`, [x, y, z]); }
  for (const piece of pieces) piece.forEach((p, k) => {
    const q = piece[(k + 1) % 3], dx = q[0] - p[0], dz = q[2] - p[2], long = Math.hypot(dx, dz), [i0, i1, j0, j1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[2], q[2]), Math.max(p[2], q[2])].map(v => Math.floor(v / cell));
    if (long > .02) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const [x, y, z] of known.get(`${i},${j}`)?.values() ?? []) {
      const s = ((x - p[0]) * dx + (z - p[2]) * dz) / long ** 2;
      if (s * long < .005 || (1 - s) * long < .005 || Math.abs((x - p[0]) * dz - (z - p[2]) * dx) > long * .001) continue;
      joints++; assert.ok(Math.abs(p[1] + (q[1] - p[1]) * s - y) < .003, `a gap of ${(p[1] + (q[1] - p[1]) * s - y).toFixed(4)} at ${x.toFixed(3)}, ${z.toFixed(3)}`);
    }
  });
  assert.ok(pieces.length > 3000 && joints > 0, `${pieces.length} pieces, ${joints} such corners`);
  POND_RING.forEach((_, i) => {
    const frame = edgeFrame(POND_RING, i);
    for (let u = .6; u < frame.length - .6; u += .37) {
      const at = out => { const { x, z } = frame.at(u, out); return [x, z]; }, height = out => bankHeight(...at(out), ground);
      for (let out = BED + .1; out < BRINK; out += .11) { const [x, z] = at(out); if (Math.abs(toPond(x, z).out - out) < .01) assert.ok(cover.has(name(x, z)), `a gap at ${x}, ${z}`); }
      // Level with the ground where people can walk, and nowhere uphill on the way down.
      assert.ok(Math.abs(height(BRINK) - ground(...at(BRINK)) - .03) < .02 && height(BRINK) > water + .02, `the brink at ${at(BRINK)}`);
      for (let out = BRINK - .05; out > BANK_ROWS.at(-1); out -= .05) assert.ok(height(out) < height(out + .05) + .035, `the bank rises towards the water at ${at(out)}`);
      assert.ok(height(-.16) < water && height(-1) < water - .3);
    }
  });
});

test('no sheet runs through a stair or a terrace', context => {
  setRaisedGround(walked); context.after(() => setRaisedGround());
  for (let t = scene.faces.laid; t < scene.faces.count; t++) {
    if (isShaped(t)) continue;
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = scene.faces.corners.subarray(t * 9, t * 9 + 9), x = (ax + bx + cx) / 3, z = (az + bz + cz) / 3;
    // The plaza goes on below the steps of the dragon's column, the yard below those at the door of 60주년기념관.
    if ([[108.7, -14.8, 5.6], [54, 75, 3]].some(([u, v, r]) => Math.hypot(x - u, z - v) < r)) continue;
    const back = behindHall(x, z);
    if (onStairs(x, z) || inWall(...frontOf(x, z)) || (back && (onBackSteps(...back) || (backLevel(...back) !== null && highestAt(x, z) - roadviewGroundHeight(x, z) > -.05)))) continue;
    if (inPlanter(x, z) || underPavilion(x, z) || underShaped(x, z)) continue;
    // The square goes on below the stairs of 학생회관, and a path of the open map below the landing at the side door of 5호관: both are drawn with their houses, and their own tests look at what lies on top there.
    if (Object.values(FLOORS).some(({ ring }) => within(hallOf(x, z), ring)) || landingWalk(x, z) !== null) continue;
    // The outer lane of the track goes on below the steps of the game's entries to the stadium.
    if (SPORTS_SIDE_ENTRIES.some(({ frame, u, width, run }) => { const p = frame.local({ x, z }); return Math.abs(p.u - u) < width / 2 + .5 && p.out < .5 && p.out > -run - .5; })) continue;
    // The greens of the open map go on below the terrace behind 9호관.
    if (scene.paints[scene.faces.tags[t]].kind === KIND.grass && Math.max(ay, by, cy) - campusReliefHeight(x, z) < .009) continue;
    assert.ok(roadviewGroundHeight(x, z) - (ay + by + cy) / 3 < .12, `buried at ${x.toFixed(1)}, ${z.toFixed(1)}: ${roadviewGroundHeight(x, z)}`);
  }
});

test('kerbs run straight along the roads that lie level, and no lawn is left over between two roads', async () => {
  const [{ asphaltEdges }, { loadLiftField }, { HALL_BANK }, { hallPoint }] = await Promise.all([load('campus-map'), load('lift'), load('hall-front'), import('../src/main-hall-approach.js')]);
  const lift = loadLiftField(), { road, foot, flights } = HALL_BANK, before = (u, out) => { const { x, z } = hallPoint(u, out); return lift.heightAt(x, z); };
  // The road before 본관 at the top of its bank, and the path at the foot, away from the great stairs.
  for (let u = -17.5; u <= 17.5; u += .1) if (!flights.some(([from, to]) => u > from - 2.3 && u < to + 2.3)) assert.ok(Math.abs(before(u, 11.2) - road) < .006, `the kerb above the bank at ${u}`);
  for (let u = -4; u <= 1; u += .1) for (const out of [16.3, 16.5, 16.7, 16.9]) assert.ok(Math.abs(before(u, out) - foot) < .1, `the path at ${u}, ${out}`);
  // The road beside the stadium: against the straight line through the three units around.
  const ring = SPORTS_CUT_RING, beside = [];
  const away = (x, z) => Math.min(...ring.map((p, k) => { const q = ring[(k + 1) % ring.length], dx = q.x - p.x, dz = q.z - p.z, t = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - p.x - dx * t, z - p.z - dz * t); }));
  // Above the open side the avenue hides the kerb of today, and its own has a height of its own.
  for (const own of [false, true]) for (const [ax, az, bx, bz] of asphaltEdges(scene.faces, triangle => scene.paints[scene.faces.tags[triangle]].kind === KIND.asphalt && isShaped(triangle) === own)) {
    const long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long;
    if (long > .3) for (let u = .125; u < long; u += .25) {
      const x = ax + dx * u, z = az + dz * u, heights = Array.from({ length: 13 }, (_, k) => [x + dx * (k - 6) * .25, z + dz * (k - 6) * .25]).map(([px, pz]) => lift.heightAt(px, pz) + (own ? shapedAbove(px, pz) : 0));
      if (away(x, z) < 2.6 && (own ? heights.every(Number.isFinite) : !underShaped(x, z))) beside.push([x, z, heights]);
    }
  }
  assert.ok(beside.length > 200);
  for (const [x, z, heights] of beside) {
    const mean = heights.reduce((a, b) => a + b) / 13, rise = heights.reduce((a, h, k) => a + (k - 6) * h, 0) / 182;
    assert.ok(heights.every((h, k) => Math.abs(h - mean - rise * (k - 6)) < .12), `the kerb waves at ${x}, ${z}`);
  }
  const { kind } = finish(surfaceSteps(scene)), kindAt = (x, z) => kind[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];
  // Below the words before the garden of the fountain, behind 본관, at the end of the lane past 2호관, and on the road and the lane around 학생회관.
  for (const [x, z] of [[-33.2, 32.4], [-32, 34.6], [-31, 36.6], [43.5, 51], [43.1, 51.3], [74.4, 111.4], [74.7, 112.1], [160.5, -28.8], [156, -26.4], [137.8, -17.4], [151.9, -16], [160, -5.8]]) assert.ok([KIND.asphalt, KIND.marking].includes(kindAt(x, z)), `${x}, ${z}: ${kindAt(x, z)}`);
});

test('kerbs, paving and painted lines run evenly over the hills of the whole campus', async () => {
  const [{ asphaltEdges }, { along, joinEdges }] = await Promise.all([load('campus-map'), import('../scripts/anime-lift-edges.mjs')]), lift = loadLiftField();
  // Those that can be seen on the hills, and the kerbs of the avenue above the stadium, whose sheets have heights of their own.
  for (const [name, kinds, least, share, waves, own] of [['road', ['asphalt'], 15000, .995, 6], ['paving', ['plaza', 'paving', 'brick', 'setts'], 10000, .995, 6], ['line', ['marking'], 5000, .995, 6], ['avenue', ['asphalt'], 600, .97, 2, true]]) {
    const wanted = new Set(kinds.map(kind => KIND[kind])), far = [];
    let count = 0, even = 0;
    for (const line of joinEdges(asphaltEdges(scene.faces, triangle => { const { kind, raised } = scene.paints[scene.faces.tags[triangle]]; return wanted.has(kind) && (own ? isShaped(triangle) : !raised); }))) {
      const places = along(line), heights = places.map(([x, z]) => lift.heightAt(x, z) + (own ? shapedAbove(x, z) : 0));
      // Against the straight line through the three units around each place.
      for (let k = 6; k < heights.length - 6; k++) {
        if (own ? !heights.slice(k - 6, k + 7).every(Number.isFinite) : underShaped(...places[k])) continue;
        let sum = 0;
        for (let q = -6; q <= 6; q++) sum += heights[k + q];
        const off = Math.abs(heights[k] - sum / 13);
        count++; if (off < .04) even++;
        if (off > .12 && !far.some(([x, z]) => Math.hypot(x - places[k][0], z - places[k][1]) < 8)) far.push(places[k]);
      }
    }
    assert.ok(count > least && even / count > share, `${name}: ${even} of ${count} places lie even`);
    // What is left over lies at the feet of walls, stairs and banks, where the ground breaks off in one step of the grid.
    assert.ok(far.length <= waves, `${name}: waves at ${far.map(([x, z]) => `${x.toFixed(1)}, ${z.toFixed(1)}`).join('; ')}`);
  }
});

test('the ground reaches the edge of the campus on every side', () => {
  const { kind } = finish(surfaceSteps(scene)), at = (x, z) => kind[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];
  for (let t = .02; t < 1; t += .05) {
    const x = EDGE.minX + CAMPUS_FRAME.width * t, z = EDGE.minZ + CAMPUS_FRAME.depth * t;
    for (const [u, v] of [[x, EDGE.minZ + 1], [x, EDGE.maxZ - 1], [EDGE.minX + 1, z], [EDGE.maxX - 1, z]]) assert.notEqual(at(u, v), 255, `bare at ${u}, ${v}`);
  }
});

test('words on the road are complete, or an error', () => {
  for (const sign of '일방통행출구일단정지천천히진입금지소방차전용20119') {
    const strokes = strokesOf(sign);
    assert.ok(strokes.length && strokes.every(stroke => stroke.length > 1 && stroke.every(([x, y]) => x > -.2 && x < 1.2 && y > -.2 && y < 1.4)), sign);
  }
  for (const sign of '?A8와') assert.throws(() => strokesOf(sign), /No strokes for/, sign);
  const sheets = new Sheets(today);
  sheets.word('일방/통행', [0, 0], [0, 5]);
  assert.ok(sheets.tags.length > 30);
  assert.throws(() => sheets.word('일방?', [0, 0], [0, 5]), /No strokes for/);
  assert.ok(Object.values(PAINT).every(({ kind }) => Object.values(KIND).includes(kind)));
});

test('the sky is one triangle over the whole picture, whichever way the camera looks', () => {
  const sky = createAnimeSky({ app }), [{ mesh }] = sky.entity.render.meshInstances, corners = [], indices = [];
  mesh.getPositions(corners); mesh.getIndices(indices);
  assert.equal(indices.length, 3);
  const inside = (x, y) => [0, 1, 2].every(k => { const [a, b] = [k, (k + 1) % 3].map(i => corners.slice(i * 3, i * 3 + 2)); return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) assert.ok(inside(x, y), `${x}, ${y}`);
  // A box around the camera broke when one of its corners lay in the plane of the camera.
  for (const text of [SKY_VERTEX_GLSL, SKY_VERTEX_WGSL]) assert.ok(!text.includes('matrix_viewProjection') && text.includes('matrix_viewInverse'));
  sky.destroy();
});
