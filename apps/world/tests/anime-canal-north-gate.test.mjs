import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { MOBILITY_REGISTRY } from '../src/mobility/mobility-registry.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// The back gate: narrower than the game's and farther east, with a crossing straight before it.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [gate, { createSolids, keptSolids }, { loadLiftField }, { streetSteps }, { finish }, { collectGround, KIND }, { layRoads }, { CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps }, { footOf, parkedCars }, { CampusChunkRenderer }, { RenderChunkRegistry }, { REDRAWN_PARTS }] = await Promise.all([
  load('north-gate'), load('solids'), load('lift'), load('street-things'), load('steps'), load('ground-tiles'), load('road-plan'), load('campus-map'), load('car-list'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js'), import('../src/campus-parts.js')
]);
const { BEAM, COPING_HIGH, CROSSING, CROWN, GUARD, isOldNorthGate, LIGHTS, northAt, northOf, northSolids, PLANTER_HIGH, POSTS, RAILS } = gate;
const field = loadLiftField(), solids = createSolids({ getPlayerPosition: () => ({ x: 0, z: -118 }) }), foot = WALK_SHAPE.footOffset;
const shown = run => { solids.setActive(true); try { return run(); } finally { solids.setActive(false); } };
/** The middle of both openings, along the gate. */
const OPENINGS = [0, 1].map(k => (POSTS[k].us[1] + POSTS[k + 1].us[0]) / 2);
/** How far from the end of a way somebody comes to a halt who goes along it in short steps. */
function rest(places, shape = WALK_SHAPE) {
  const [x, z] = northAt(...places[0]); let at = { x, z, y: roadviewGroundHeight(x, z) + shape.footOffset };
  assert.ok(canOccupy(at, shape), `one cannot stand at ${places[0]}`);
  for (const place of places.slice(1)) {
    const [tx, tz] = northAt(...place), many = Math.ceil(Math.hypot(tx - at.x, tz - at.z) / .12), dx = (tx - at.x) / many, dz = (tz - at.z) / many;
    for (let k = 0; k < many; k++) { at = moveAroundObstacles(at, dx, dz, undefined, shape); at.y = roadviewGroundHeight(at.x, at.z) + shape.footOffset; }
  }
  const [tx, tz] = northAt(...places.at(-1)); return Math.hypot(at.x - tx, at.z - tz);
}

test('one passes both openings on foot and with the kart, crosses the street, and walks through no stone', () => shown(() => {
  const { summonClearance: { radius, height } } = MOBILITY_REGISTRY.find(({ mobilityId }) => mobilityId === 'vehicle.kart.campus_prototype'), kart = { radius, footOffset: foot, headOffset: height - foot };
  for (const [k, u] of OPENINGS.entries()) for (const way of [[[u, -7], [u, 2], [u, 11.2]], [[u, 11.2], [u, 2], [u, -7]]]) {
    assert.ok(rest(way) < .05, `opening ${k}: ${rest(way)} from its end`);
    const drive = way.map(([a, b]) => [a, Math.min(b, 9)]); assert.ok(rest(drive, kart) < .05, `the kart in opening ${k}: ${rest(drive, kart)} from its end`);
  }
  const middle = ({ us, vs }) => [(us[0] + us[1]) / 2, (vs[0] + vs[1]) / 2];
  for (const [name, [u]] of [...POSTS.map((post, k) => [`post ${k}`, middle(post)]), ['the booth', middle(GUARD)]]) assert.ok(rest([[u, -5], [u, 1.6]]) > 1, name);
}));

test('the gate stands on level ground, on the ground, and higher than a head above it', () => {
  const things = finish(streetSteps()), { shell, at } = things.find(({ id }) => id === 'street_back'), own = field.heightAt(at.x, at.z);
  for (let u = -2; u <= 9.6; u += .8) for (let v = -3; v <= 1.6; v += .5) assert.ok(Math.abs(field.heightAt(...northAt(u, v)) - own) < .12, `the ground at ${u}, ${v} lies ${(field.heightAt(...northAt(u, v)) - own).toFixed(2)} off`);
  const { position } = shell.finish(), corners = Array.from({ length: position.length / 3 }, (_, i) => [...northOf(position[i * 3], -position[i * 3 + 2]), position[i * 3 + 1]]);
  const within = ({ us, vs }, by) => corners.filter(([u, v]) => u > us[0] - by && u < us[1] + by && v > vs[0] - by && v < vs[1] + by).map(([, , y]) => y);
  for (const post of POSTS) { const ys = within(post, .01); assert.ok(Math.min(...ys) < -.12 && Math.max(...ys) > BEAM.low - .01, `a post from ${Math.min(...ys)} to ${Math.max(...ys)}`); }
  const between = corners.filter(([u, v]) => OPENINGS.some(middle => Math.abs(u - middle) < 1.5) && v > -1.9 && v < -.5).map(([, , y]) => y);
  assert.ok(between.every(y => y > 2), 'nothing hangs into the openings'); assert.ok(Math.abs(Math.max(...corners.map(([, , y]) => y)) - CROWN.high) < .01);
  // What stops people is as high as what they see, and stands where they see it.
  for (const { id, minY, maxY } of northSolids()) assert.ok(minY === 0 || minY > WALK_SHAPE.headOffset + foot, `${id} hangs at ${minY}`);
  assert.deepEqual(northSolids().filter(({ id }) => /coping|planter/.test(id)).map(({ maxY }) => maxY), [COPING_HIGH, PLANTER_HIGH]);
});

test('the crossing is painted before the gate, and nothing stands on it', () => shown(() => {
  const campus = new pc.Entity('CampusCoordinateFrame'); campus.setLocalScale(1, 1, -1); app.root.addChild(campus);
  const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), scene = layRoads(collectGround(base)), { kind } = finish(surfaceSteps(scene));
  const on = (u, v) => { const [x, z] = northAt(u, v); return kind[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)]; };
  const share = (us, vs) => { let white = 0, all = 0; for (let u = us[0]; u < us[1]; u += .17) for (let v = vs[0]; v < vs[1]; v += .17) { all++; white += +(on(u, v) === KIND.marking); } return white / all; };
  for (const u of CROSSING.fields) assert.ok(share([u - 1.6, u + 1.6], [3.9, 9.3]) > .4, `bars around ${u}: ${share([u - 1.6, u + 1.6], [3.9, 9.3])}`);
  assert.ok(share([-11.7, -6.8], [3.9, 9.3]) < .15, `the old crossing is gone: ${share([-11.7, -6.8], [3.9, 9.3])}`);
  const [u0, u1] = CROSSING.us; let looked = 0;
  for (let u = u0; u <= u1; u += .25) for (let v = 3.1; v <= 10.7; v += .2) { const [x, z] = northAt(u, v); looked++; assert.ok(canOccupy({ x, z, y: roadviewGroundHeight(x, z) + foot }), `one cannot stand on the crossing at ${u}, ${v}`); }
  assert.ok(looked > 1000);
  for (const [p, q] of RAILS) for (const [x, z] of [p, q]) { const [u, v] = northOf(x, z); assert.ok(u < u0 - .3 || u > u1 + .3 || v < 3 || v > 10.8, `a rail at ${u}, ${v}`); }
  for (const car of parkedCars()) assert.ok(footOf(car).every(({ x, z }) => { const [u, v] = northOf(x, z); return u < u0 || u > u1 || v < 3 || v > 10.8; }), `a car at ${northOf(car.x, car.z)}`);
  assert.equal(LIGHTS.filter(({ u }) => Math.abs(u) === 4.35).length, 2, 'a light on both sides of the crossing');
}));

test('of the old gate nothing is drawn or in the way, and today it is', () => {
  const old = OBSTACLES.filter(isOldNorthGate), kept = keptSolids(OBSTACLES);
  assert.ok(old.length === 10 && old.every(solid => !kept.includes(solid)));
  assert.ok(OBSTACLES.filter(({ id }) => id?.startsWith('back_street_rail_')).some(solid => kept.includes(solid)), 'the other rails stay');
  for (const name of ['back_gate_structure', 'back_street_signals']) assert.ok(REDRAWN_PARTS.north[name]?.('#ffffff'), `${name} is not built while the look is shown`);
  // Where the middle post of the old gate stood people walk now, and where the new one stands they walk when the look is off.
  const free = (u, v) => { const [x, z] = northAt(u, v); return canOccupy({ x, z, y: roadviewGroundHeight(x, z) + foot }); }, [was, now] = [[-3, 0], [2.3, -1.2]];
  assert.deepEqual([free(...was), free(...now)], [false, true]); shown(() => assert.deepEqual([free(...was), free(...now)], [true, false]));
});
