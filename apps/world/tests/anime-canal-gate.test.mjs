import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { peoplesWays } from '../scripts/anime-peoples-ways.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { createGuestbookInteraction } from '../src/guestbook/guestbook-interaction.js';
import { MAIN_GATE_GUESTBOOK } from '../src/guestbook/guestbook-world.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { TRAFFIC_SIGNAL_INTERSECTION } from '../src/traffic-signal-layout.js';
import { canOccupy } from '../src/world-collision.js';

// The main gate in the look: walls, booth, lanes and crossings lie where the photographs show them, the masts of the lights stand beside those crossings, and everybody still gets through.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ BOOK_MOVE, BOOTH, boothRing, EAST_LANE, FOOTPATH, GRASS_ISLAND, HALF_MOON, isOldGate, MASTS, NO_LANE, PLANTERS, REFUGE, SIGN_WALLS, STATION, STREET_END, streetAt, WHITE_POSTS, YELLOW_POSTS, gateSolids }, { builtSolids, keptSolids }, { KIND, collectGround }, { layRoads }, { createAnimeSignals }, { atlasWays }, { createGuide }, { leadAround }, { within }, { CampusChunkRenderer }, { RenderChunkRegistry }, { createTrafficSignals }, { CANAL_FRAME }, { createMainGateGuestbookObject }] =
  await Promise.all([load('gate-front'), load('solids'), load('ground-tiles'), load('road-plan'), load('signals'), load('atlas'), load('guide'), load('people-ways'), load('real-map'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js'), import('../src/traffic-signal-renderer.js'), load('pool-frame'), import('../src/guestbook/guestbook-renderer.js')]);
const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), { faces, paints } = layRoads(collectGround(base));
const foot = WALK_SHAPE.footOffset, look = [...keptSolids(OBSTACLES), ...builtSolids()], free = ([x, z]) => canOccupy({ x, y: foot, z }, WALK_SHAPE, look);
const line = (points, step = .4) => points.slice(1).flatMap((q, i) => { const p = points[i], many = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step); return Array.from({ length: many + 1 }, (_, k) => [p[0] + (q[0] - p[0]) * k / many, p[1] + (q[1] - p[1]) * k / many]); });
/** What lies uppermost on the ground at a place. */
function topAt([x, z]) {
  let best = -Infinity, kind = null;
  for (let t = 0; t < faces.count; t++) {
    const k = t * 9, c = faces.corners, ax = c[k], az = c[k + 2], bx = c[k + 3], bz = c[k + 5], cx = c[k + 6], cz = c[k + 8];
    if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x) || (az < z && bz < z && cz < z) || (az > z && bz > z && cz > z)) continue;
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); if (!area) continue;
    const v = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / area, w = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / area;
    if (v < 0 || w < 0 || v + w > 1) continue;
    const y = c[k + 1] + v * (c[k + 4] - c[k + 1]) + w * (c[k + 7] - c[k + 1]);
    if (y >= best) { best = y; ({ kind } = paints[faces.tags[t]]); }
  }
  return kind;
}

test('the booth and both walls stand anew, and nobody is kept from going through the gate', () => {
  const own = gateSolids(), ids = own.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length); assert.ok(own.every(({ polygon, minY, maxY }) => polygon.length > 2 && maxY > minY));
  assert.equal(OBSTACLES.filter(isOldGate).length, 4); assert.ok(!look.some(isOldGate));
  const middle = ring => [ring.reduce((sum, { x }) => sum + x, 0) / ring.length, ring.reduce((sum, { z }) => sum + z, 0) / ring.length];
  assert.ok(!free(middle(boothRing()))); assert.ok(BOOTH.roof.every(([x, z]) => !polygonOverlap(x, z, boothRing(), 0)));
  for (const { foot: ring } of SIGN_WALLS) assert.ok(line(ring).every(p => !free(p)));
  // Out of the gate and into it, along the crossings, over the half-moon on both sides of the guestbook, past the booth, where a player begins, and where the guestbook used to stand.
  for (const way of [
    [[-1.2, -99.5], [-1.4, -92], [-1.8, -83], [-6.6, -76]], [[1.2, -100], [2.6, -92], [6.2, -88.4], [16, -89.4], [50, -89.4]], [[-20.5, -100.6], [-16.4, -92.2]], [[-2.6, -111.2], [5.8, -103.8]],
    [[-4.9, -73.5], [16.9, -85.7]], [[.9, -74.8], [15.1, -83.2]], FOOTPATH, [[0, -98], [0, -98.1]], [[-4.09, -86], [-4.09, -83]]
  ]) for (const p of line(way)) assert.ok(free(p), `${p.map(v => v.toFixed(1))}`);
});

test('the lights stand beside the crossings while the look is shown, and go on changing', () => {
  let now = 0; const root = new pc.Entity('signals-of-the-game'); app.root.addChild(root);
  const lights = createTrafficSignals({ root, clock: () => now }), group = root.children[0], own = createAnimeSignals({ app });
  const places = () => Object.fromEntries(group.children.map(node => { const { x, y, z } = node.getLocalPosition(); return [node.name, [x, y, z]]; })), before = places();
  const { poles } = TRAFFIC_SIGNAL_INTERSECTION; assert.deepEqual(Object.keys(MASTS).sort(), poles.map(({ id }) => id).sort());
  own.setActive(true); own.setActive(true);
  const after = places(); assert.equal(own.count, group.children.length);
  for (const { id, pole } of poles) for (const name of Object.keys(after).filter(key => key.startsWith(`traffic_signal_${id}_`))) {
    const moved = after[name].map((v, k) => v - before[name][k]); assert.ok(Math.abs(moved[0] - (MASTS[id][0] - pole.x)) < 1e-4 && moved[1] === 0 && Math.abs(moved[2] - (MASTS[id][1] - pole.z)) < 1e-4, name);
  }
  for (const [id, place] of Object.entries(MASTS)) assert.ok(![KIND.asphalt, KIND.marking].includes(topAt(place)), `${id} stands on the road`);
  const { phaseId } = lights.status(); for (let k = 0; k < 90 && lights.status().phaseId === phaseId; k++) { now++; lights.update(); }
  assert.notEqual(lights.status().phaseId, phaseId); assert.deepEqual(places(), after);
  own.setActive(false); assert.deepEqual(places(), before); assert.equal(own.count, 0);
  own.setActive(true); own.destroy(); assert.deepEqual(places(), before);
  root.destroy(); assert.doesNotThrow(() => createAnimeSignals({ app }).setActive(true));
});

test('the guestbook stands where the canal begins while the look is shown, in nobody\'s way, and opens there from every side', async () => {
  let opened = 0; const root = new pc.Entity('furniture-of-the-game'); app.root.addChild(root);
  const { entities } = createMainGateGuestbookObject(root), own = createAnimeSignals({ app }), radius = MAIN_GATE_GUESTBOOK.interactionRadius;
  const button = createGuestbookInteraction({ anchor: MAIN_GATE_GUESTBOOK, radius, getAvailable: () => true, openPanel: () => { opened++; } });
  own.setActive(false);
  const spots = () => entities.map(node => { const { x, y, z } = node.getLocalPosition(); return [x, y, z]; }), middle = () => [MAIN_GATE_GUESTBOOK.x, MAIN_GATE_GUESTBOOK.z];
  const [before, today] = [spots(), middle()], offered = ([x, z]) => button.observe({ x, z });
  const stand = OBSTACLES.find(({ id }) => id === 'main_gate_guestbook_stand'), solid = gateSolids().find(({ id }) => id === 'gate_book');
  own.setActive(true); own.setActive(true);
  // Every part of it, what nobody walks through and the place where the button shows go the same way.
  const after = spots(), here = middle(), gone = (a, b, i) => Math.hypot(b[0] - a[0] - BOOK_MOVE[0], b.at(-1) - a.at(-1) - BOOK_MOVE[1]) < 1e-4 || assert.fail(`part ${i ?? 'the anchor'}`);
  before.forEach((spot, i) => { gone(spot, after[i], i); assert.equal(after[i][1], spot[1]); }); gone(today, here);
  assert.equal(solid.polygon.length, 4); solid.polygon.forEach(({ x, z }, i) => gone([stand.polygon[i].x, stand.polygon[i].z], [x, z], i)); assert.equal(solid.maxY, stand.maxY);
  // On the axis of the canal, a few steps before its water, on the brick of the walk with its whole foot; it stood on the road before.
  const { center, along } = CANAL_FRAME, off = [here[0] - center.x, here[1] - center.z];
  assert.ok(Math.abs(off[0] * along.z - off[1] * along.x) < .1, 'beside the axis'); assert.equal(topAt(today), KIND.asphalt);
  for (const { x, z } of solid.polygon) assert.equal(topAt([x, z]), topAt(here)); assert.ok(![KIND.asphalt, KIND.marking, KIND.grass].includes(topAt(here)), `${topAt(here)}`);
  // All round it there is room, and the button.
  assert.ok(!free(here) && free(today) && !offered(today));
  for (let k = 0; k < 24; k++) { const p = [here[0] + .95 * Math.cos(k * Math.PI / 12), here[1] + .95 * Math.sin(k * Math.PI / 12)]; assert.ok(free(p), `${p}`); assert.equal(offered(p)?.id, 'guestbook'); }
  offered([here[0], here[1] - .9]).trigger(); assert.equal(opened, 1);
  // The people of the campus and those who are led somewhere pass well away from it.
  assert.equal((await peoplesWays())(...here).filter(({ x, z }) => Math.hypot(x - here[0], z - here[1]) < 2.5).length, 0);
  for (const [x, z] of [[0, -98], [-40, -100], [40, -88]]) for (const goal of [[97, 25], [-19.9, .6], [62, -84]]) {
    const { points } = createGuide().solver.solve({ x, z }, { x: goal[0], z: goal[1] });
    assert.ok(line(points.map(p => [p.x, p.z])).every(p => Math.hypot(p[0] - here[0], p[1] - here[1]) > 2), `${[x, z]} to ${goal}`);
  }
  own.setActive(false); assert.deepEqual(spots(), before); assert.deepEqual(middle(), today); assert.equal(offered(today).id, 'guestbook');
  own.setActive(true); own.destroy(); assert.deepEqual(spots(), before); assert.deepEqual(middle(), today); root.destroy();
});

test('the ground of the gate: asphalt under the cars, red brick for those on foot, nothing standing in the lanes', () => {
  const road = [KIND.asphalt, KIND.marking];
  for (const p of [...line([[-2.4, -99], [-2.2, -90], [-4.4, -83]], 1), ...line([[.8, -98], [2.4, -94], [4.4, -89]], 1), ...line(EAST_LANE, 2), ...line([streetAt(6, -2.6), streetAt(STREET_END, -2.4)], 4), ...line([streetAt(6, 1.4), streetAt(STREET_END, 1.8)], 4)]) assert.ok(road.includes(topAt(p)), `${p.map(v => v.toFixed(1))}: ${topAt(p)}`);
  const [a, b] = HALF_MOON.line, moon = [...HALF_MOON.line, ...[...HALF_MOON.bow].reverse()];
  for (const p of line([[1, -76.9], [13.2, -83.6]], 1.5)) { assert.ok(within(p, moon)); assert.equal(topAt(p), KIND.brick, `${p}`); }
  // The boxes stand on its straight side, the posts along it, and all of them off the lanes.
  for (const [x, z] of [...PLANTERS, ...YELLOW_POSTS]) assert.ok(Math.abs((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.3);
  for (const p of [...PLANTERS, ...WHITE_POSTS]) assert.ok(!line(EAST_LANE).some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.2), `${p}`);
  assert.ok(!road.includes(topAt(GRASS_ISLAND.stone)) && REFUGE.length > 4);
});

test('the lane from the gate to 6·9호관 lies beside the lawn on the maps, in the guide and for the people of the campus', () => {
  const near = (p, points, gap) => line(points).some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < gap), lawn = line([[22, -87.35], [50, -86.2]], 4);
  for (const p of line(EAST_LANE, 3)) assert.ok(atlasWays().some(({ points }) => near(p, points, .5)), `no way on the maps at ${p}`);
  for (const p of lawn) assert.ok(!atlasWays().some(({ kind, points }) => kind !== 'walk' && near(p, points, .6)), `a way across the lawn at ${p}`);
  const { solver } = createGuide(), { ok, points } = solver.solve({ x: 0, z: -90 }, { x: 62, z: -84 }), way = points.map(({ x, z }) => [x, z]);
  assert.ok(ok); assert.ok(EAST_LANE.slice(1, 3).every(p => near(p, way, .6))); assert.ok(lawn.every(p => !near(p, way, .6)));
  // Somebody who crossed the lawn takes the footpath; somebody on the street goes on as before.
  const across = [{ x: 60, z: -80 }, { x: 4, z: -89 }], led = leadAround(across), street = [streetAt(4, 4), streetAt(100, 4)].map(([x, z]) => ({ x, z }));
  assert.ok(led !== across && FOOTPATH.every(p => near(p, led.map(({ x, z }) => [x, z]), .3)) && led[0] === across[0] && led.at(-1) === across.at(-1)); assert.equal(leadAround(street), street);
  assert.equal(NO_LANE.length, 2);
});

test('the houses across the street stand in their yards and off the street', () => {
  const yards = gateSolids().filter(({ id }) => id.startsWith('gate_yard_')); assert.ok(yards.length > 12);
  const street = line([streetAt(2, -4), streetAt(54, -4)], 1); assert.ok(yards.every(({ polygon }) => street.every(([x, z]) => !polygonOverlap(x, z, polygon, .3))));
  assert.ok(!free([STATION.ring[0][0] + 3, STATION.ring[0][1] - 4])); assert.ok([[-20, -106], [-8, -110], [2, -120]].every(free));
});
