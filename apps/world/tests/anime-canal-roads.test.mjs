import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { campusReliefHeight } from '../src/campus-relief.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';
import { SPORTS_CUT_RING, SPORTS_FLOOR, SPORTS_SIDE_ENTRIES } from '../src/stadium-stands-layout.js';
import { FOUNTAIN_WALLS, isFountain, STAIR } from '../src/anime-canal/fountain-garden.js';
import { strokesOf } from '../src/anime-canal/lettering.js';
import { FLIGHT, FLIGHTS, flightSides, frontOf, raisedLevel, RAMP, TERRACE } from '../src/anime-canal/library-front.js';
import { backLevel, backOf, BRIDGE, CLIMB, EAST, PATH, STAIRS, WEST } from '../src/anime-canal/hall-back.js';
import { hillWalk } from '../src/anime-canal/raised-ground.js';
import { BEDS, towerOf, towerWalk } from '../src/anime-canal/tower-square.js';
import { within } from '../src/anime-canal/real-map.js';
import { finish } from '../src/anime-canal/steps.js';

// The sheets the anime look lays over today's ground: roads, lots, beds, paint and letters.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ KIND, collectGround }, { layRoads, ROAD_ZONES }, { Sheets, PAINT, LEVEL }, { CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps }, { createAnimeSky }, { SKY_VERTEX_GLSL, SKY_VERTEX_WGSL }, { CampusChunkRenderer }, { RenderChunkRegistry }] =
  await Promise.all([load('ground-tiles'), load('road-plan'), load('road-tools'), load('campus-map'), load('sky'), load('sky-shader'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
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
/** Soil lies below the planters around 비룡탑, where nobody sees it. */
const inPlanter = (x, z) => BEDS.some(({ ring }) => within(towerOf(x, z), ring));
const walked = (x, z) => hillWalk(x, z, () => 0);
const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), today = collectGround(base), scene = layRoads(today);
/** The highest sheet at a place: a road may go on below the edge of a terrace, where nobody sees it. */
const { top } = finish(surfaceSteps(scene)), highestAt = (x, z) => top[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];

test('every part of the road plan lays or repaints something, and today\'s ground stays below it', () => {
  for (const [name, zone] of Object.entries(ROAD_ZONES)) {
    const sheets = new Sheets(today);
    zone(sheets);
    assert.ok(sheets.tags.length + sheets.holes.length > 6, `${name}: ${sheets.tags.length} triangles`);
    assert.ok(sheets.corners.every(Number.isFinite), name);
  }
  assert.ok(scene.faces.count > today.faces.count + 4000);
  assert.equal(scene.pieces, today.pieces);
  // Paint is taken away in places; what was covered still is, except where stairs of the look stand in a hole.
  const { kind: before } = finish(surfaceSteps(today)), { kind: after } = finish(surfaceSteps(scene)), sheets = new Sheets(today), bare = [];
  ROAD_ZONES.hallFront(sheets); ROAD_ZONES.hallBack(sheets);
  const stairs = sheets.holes.filter(hole => !('will' in hole)).map(({ ring }) => ring.map(([x, z]) => ({ x, z })));
  // The two flights and the porch before 본관; behind it four pits, the stair of the path, and the bridge with its ramp.
  assert.equal(stairs.length, 3 + 7);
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
  for (let t = scene.faces.laid; t < scene.faces.count; t++) {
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
    if (towerWalk(mx, mz) !== null) { const above = my - roadviewGroundHeight(mx, mz); assert.ok(above > -.05 && above < highest + .1, `${above} above the square of 비룡탑 at ${mx}, ${mz}`); continue; }
    for (let k = 0; k < 9; k += 3) {
      const [x, y, z] = corners.subarray(k, k + 3), above = y - campusReliefHeight(x, z), deep = y - SPORTS_FLOOR;
      // On the sunken floor of the stadium the sheets lie further apart, because nothing spreads them there.
      if (y < -.5) assert.ok(deep > -.001 && deep < .061 && polygonOverlap(x, z, ring), `${deep} above the floor of the stadium at ${x}, ${z}`);
      else assert.ok(above > -.001 && above < highest + .001, `${above} above the lawn at ${x}, ${z}`);
      assert.ok(x >= EDGE.minX && x <= EDGE.maxX && z >= EDGE.minZ && z <= EDGE.maxZ, `${x}, ${z}`);
    }
  }
});

test('no sheet runs through a stair or a terrace', context => {
  setRaisedGround(walked); context.after(() => setRaisedGround());
  for (let t = scene.faces.laid; t < scene.faces.count; t++) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = scene.faces.corners.subarray(t * 9, t * 9 + 9), x = (ax + bx + cx) / 3, z = (az + bz + cz) / 3;
    // The plaza goes on below the steps of the dragon's column, the yard below those at the door of 60주년기념관.
    if ([[108.7, -14.8, 5.6], [54, 75, 3]].some(([u, v, r]) => Math.hypot(x - u, z - v) < r)) continue;
    const back = behindHall(x, z);
    if (onStairs(x, z) || inWall(...frontOf(x, z)) || (back && (onBackSteps(...back) || (backLevel(...back) !== null && highestAt(x, z) - roadviewGroundHeight(x, z) > -.05)))) continue;
    if (inPlanter(x, z)) continue;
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
  for (const [ax, az, bx, bz] of asphaltEdges(scene.faces, triangle => scene.paints[scene.faces.tags[triangle]].kind === KIND.asphalt)) {
    const long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long;
    if (long > .3) for (let u = .125; u < long; u += .25) if (away(ax + dx * u, az + dz * u) < 2.6) beside.push([ax + dx * u, az + dz * u, dx, dz]);
  }
  assert.ok(beside.length > 200);
  for (const [x, z, dx, dz] of beside) {
    const heights = Array.from({ length: 13 }, (_, k) => lift.heightAt(x + dx * (k - 6) * .25, z + dz * (k - 6) * .25)), mean = heights.reduce((a, b) => a + b) / 13, rise = heights.reduce((a, h, k) => a + (k - 6) * h, 0) / 182;
    assert.ok(heights.every((h, k) => Math.abs(h - mean - rise * (k - 6)) < .12), `the kerb waves at ${x}, ${z}`);
  }
  const { kind } = finish(surfaceSteps(scene)), kindAt = (x, z) => kind[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];
  // Below the words before the garden of the fountain, behind 본관, at the end of the lane past 2호관, and on the road and the lane around 학생회관.
  for (const [x, z] of [[-33.2, 32.4], [-32, 34.6], [-31, 36.6], [43.5, 51], [43.1, 51.3], [74.4, 111.4], [74.7, 112.1], [160.5, -28.8], [156, -26.4], [137.8, -17.4], [151.9, -16], [160, -5.8]]) assert.ok([KIND.asphalt, KIND.marking].includes(kindAt(x, z)), `${x}, ${z}: ${kindAt(x, z)}`);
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
