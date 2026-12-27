import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { moveAroundObstacles } from '../src/world-collision.js';

// The way between 5호관 and 60주년기념관: a level yard, a lawn half a storey below the way, a side door over a landing, shelters, and glass that reaches down to the way.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [east, { LIFT_HOUSES }, { loadLiftField }, { createSolids, raisedWalk }, { drawHouse }, { streetSteps }, { finish }, { collectGround, KIND }, { layRoads }, { CAMPUS_FRAME, CAMPUS_MAP, paintCampusMap, surfaceSteps }, { CampusChunkRenderer }, { RenderChunkRegistry }] = await Promise.all([
  load('five-east'), load('lift-data'), load('lift'), load('solids'), load('building-plans'), load('street-things'), load('steps'), load('ground-tiles'), load('road-plan'), load('campus-map'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')
]);
const { eastAt, eastOf, eastSolids, farWall, LANDING, LANDING_SLAB, SHELTER_HIGH, SHELTERS, STAIRS, wayHeight, WING, YARD_LEVEL } = east;
const field = loadLiftField(), high = (u, v) => field.heightAt(...eastAt(u, v)), foot = WALK_SHAPE.footOffset;
/** The corners of a shell as [u, v, height above the ground of the house]. */
const cornersOf = shell => { const { position } = shell.finish(); return Array.from({ length: position.length / 3 }, (_, i) => [...eastOf(position[i * 3], -position[i * 3 + 2]), position[i * 3 + 1]]); };

test('the yard is level, the way climbs evenly beside it, and the lawn lies below the way', () => {
  for (const [u, v] of [[-3, 1], [0, 4], [5, 2], [7, 3.2]]) assert.ok(Math.abs(high(u, v) - YARD_LEVEL) < .03, `yard at ${u}, ${v}: ${high(u, v)}`);
  for (let u = 13; u < 64; u += 1) {
    const row = [6.6, 8, 9.5, 11].map(v => high(u, v));
    assert.ok(Math.max(...row) - Math.min(...row) < .1, `the way slopes to a side at ${u}: ${row}`);
    assert.ok(Math.abs(row[1] - wayHeight(u)) < .08 && high(u + 1, 8) - row[1] < .07, `${row[1]} instead of ${wayHeight(u)} at ${u}`);
  }
  for (const u of [14, 22, 28, 40, 50]) assert.ok(high(u, .5) < wayHeight(u) - .75, `the lawn at ${u}: ${high(u, .5)} beside ${wayHeight(u)}`);
  for (const v of [.6, 1.6]) assert.ok(Math.abs(high(32.3, v) - LANDING.level) < .05, `the landing at ${v}: ${high(32.3, v)}`);
  // Whoever stands on the landing stands on its slab, up to the door and to the walls on either side.
  const walk = raisedWalk();
  for (const u of [30.8, 31.6, 32.3, 33.2, 33.8]) for (const v of [.1, .6, 1.4, 2.1]) assert.ok(Math.abs(walk(...eastAt(u, v)) + high(u, v) - LANDING.level - LANDING_SLAB) < .01, `on the landing at ${u}, ${v}: ${walk(...eastAt(u, v)) + high(u, v)}`);
  const [head, , , low] = STAIRS;
  assert.ok(high(head[0] - .1, 3.8) - high(low[0] + .1, 4.2) > .4, `stairs lead down to the cars: ${high(head[0] - .1, 3.8)} to ${high(low[0] + .1, 4.2)}`);
});

test('one reaches every door, and walks round the walls and the benches', () => {
  const solids = createSolids({ getPlayerPosition: () => ({ x: 0, z: -118 }) });
  const walk = places => {
    let [x, z] = eastAt(...places[0]), at = { x, z, y: roadviewGroundHeight(x, z) + foot };
    for (const [u, v] of places.slice(1)) {
      const [tx, tz] = eastAt(u, v), many = Math.ceil(Math.hypot(tx - at.x, tz - at.z) / .12), dx = (tx - at.x) / many, dz = (tz - at.z) / many;
      for (let k = 0; k < many; k++) at = moveAroundObstacles(at, dx, dz);
    }
    const [tx, tz] = eastAt(...places.at(-1)); return Math.hypot(at.x - tx, at.z - tz);
  };
  const open = { 'the side door': [[32.3, 8], [32.3, .4]], 'the doors of the yard': [[4, 8.5], [6.2, 4], [6.2, .4]], 'the stairs': [[-10.2, 1.8], [-8.35, 3.4], [-3, 3.9]], 'the way': [[2, 9], [20, 8], [64, 8.4]], 'the doors of 60주년기념관': [[62, 8], [62, 12.6]] };
  solids.setActive(true);
  try {
    for (const [name, way] of Object.entries(open)) assert.ok(walk(way) < .05, `${name}: ${walk(way)} from there`);
    for (const [name, way] of Object.entries({ 'the wall of the yard': [[7.6, 2], [10.4, 2]], 'a bench under a roof': [[40, 6.6], [40, 2.4]] })) assert.ok(walk(way) > .8, name);
  } finally { solids.setActive(false); }
  assert.ok(walk([[7.6, 2], [10.4, 2]]) < .05, 'today there is no wall');
  // No shelter and no wall reaches into the way that people take.
  for (const { id, polygon } of eastSolids()) for (let u = 12.4; u < 66; u += .4) for (const v of [6.6, 8, 9.6, 11]) assert.ok(!polygonOverlap(...eastAt(u, v), polygon, WALK_SHAPE.radius), `${id} at ${u}, ${v}`);
});

test('shelters stand under their roofs, and the glass of 60주년기념관 reaches down to the way', () => {
  const things = cornersOf(finish(streetSteps()).find(({ id }) => id === 'street_north').shell);
  for (const [u0, u1, v0, v1] of SHELTERS) {
    const own = things.filter(([u, v]) => u > u0 - .3 && u < u1 + .3 && v > v0 - .3 && v < v1 + .3), ys = own.map(([, , y]) => y);
    assert.ok(own.length > 200 && Math.min(...ys) < 0 && ys.some(y => Math.abs(y - SHELTER_HIGH) < .05), `the shelter at ${u0}: ${own.length} corners, ${Math.min(...ys)} … ${Math.max(...ys)}`);
  }
  const glass = cornersOf(drawHouse('bldg_60th')).filter(([u, v]) => u > 8 && u < 66 && Math.abs(v - farWall(u)) < 1.6), floor = LIFT_HOUSES.bldg_60th;
  for (let u = 10; u < 64; u += 6) {
    const lowest = Math.min(...glass.filter(([a]) => Math.abs(a - u) < 6.5).map(([, , y]) => y + floor));
    assert.ok(lowest < wayHeight(u) + .02, `the glass ends ${(lowest - wayHeight(u)).toFixed(2)} above the way at ${u}`);
  }
  assert.ok(WING > SHELTERS.at(-1)[1] && LANDING.us[1] < SHELTERS[2][0]);
});

test('lines between slabs that cover an old lane are no road on the map', () => {
  const campus = new pc.Entity('CampusCoordinateFrame');
  campus.setLocalScale(1, 1, -1); app.root.addChild(campus);
  const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), scene = layRoads(collectGround(base)), { kind } = finish(surfaceSteps(scene)), map = paintCampusMap(scene);
  let lines = 0;
  for (let u = 14.6; u < 64; u += .25) for (let v = 6.6; v < 11.6; v += .25) {
    const [x, z] = eastAt(u, v), k = Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step);
    if (kind[k] === KIND.marking) lines++;
    assert.equal(map[k * 4], 255, `a road at ${u}, ${v}`);
  }
  assert.ok(lines > 40, `${lines}`);
});
