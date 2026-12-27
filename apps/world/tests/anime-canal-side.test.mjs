import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { MOBILITY_REGISTRY } from '../src/mobility/mobility-registry.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// The lane beside C호관, the yard of the aviation high school next to it, and the college behind the library.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [side, { createSolids }, { loadLiftField }, { collectGround, KIND }, { layRoads }, { CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps }, { finish }, { footOf, parkedCars }, { CampusChunkRenderer }, { RenderChunkRegistry }] = await Promise.all([
  load('side-lane'), load('solids'), load('lift'), load('ground-tiles'), load('road-plan'), load('campus-map'), load('steps'), load('car-list'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')
]);
const { COLLEGE_GROUND, COLLEGE_LANES, LANE, LANE_WIDTH, SCHOOL_FLAT, SCHOOL_LEVEL, SCHOOL_STAIRS, sideAt, sideOf, sideSolids, SLAB, TRAINER } = side;
const field = loadLiftField(), solids = createSolids({ getPlayerPosition: () => ({ x: 0, z: -118 }) }), foot = WALK_SHAPE.footOffset;
const shown = run => { solids.setActive(true); try { return run(); } finally { solids.setActive(false); } };
/** How far from the end of a way somebody comes to a halt who goes along it in short steps. */
function rest(places, shape = WALK_SHAPE) {
  const [x, z] = sideAt(...places[0]); let at = { x, z, y: roadviewGroundHeight(x, z) + foot };
  assert.ok(canOccupy(at, shape), `one cannot stand at ${places[0]}`);
  for (const place of places.slice(1)) {
    const [tx, tz] = sideAt(...place), many = Math.ceil(Math.hypot(tx - at.x, tz - at.z) / .12), dx = (tx - at.x) / many, dz = (tz - at.z) / many;
    for (let k = 0; k < many; k++) { at = moveAroundObstacles(at, dx, dz, undefined, shape); at.y = roadviewGroundHeight(at.x, at.z) + foot; }
  }
  const [tx, tz] = sideAt(...places.at(-1)); return Math.hypot(at.x - tx, at.z - tz);
}

test('one walks along the lane and into the yard, but through nothing that stands there', () => shown(() => {
  const lane = LANE.map(([u, out]) => [u, out]), { summonClearance: { radius, height } } = MOBILITY_REGISTRY.find(({ mobilityId }) => mobilityId === 'vehicle.kart.campus_prototype'), kart = { radius, footOffset: foot, headOffset: height - foot };
  // Cars stand along the western side of the lane; the kart passes them.
  const drive = lane.map(([u, out]) => [u, out + 1]);
  for (const way of [drive, drive.toReversed()]) assert.ok(rest(way, kart) < .3, `the kart ends ${rest(way, kart)} from ${way.at(-1)}`);
  for (const way of [lane, lane.toReversed(), [[0, 5.5], [-.2, 9], [-1.5, 16], [-4, 21], [-4.6, 27]]]) assert.ok(rest(way) < .05, `${rest(way)} from ${way.at(-1)}`);
  const middle = (SCHOOL_STAIRS.outs[0] + SCHOOL_STAIRS.outs[1]) / 2;
  for (const [name, way] of [['the trainer', [[TRAINER.nose - 2, TRAINER.out - 5.2], [TRAINER.nose - 2, TRAINER.out + 3]]], ['the stairs', [[-5, middle], [SCHOOL_STAIRS.head - 2, middle]]]]) assert.ok(rest(way) > 1, name);
  for (const { id, minY, maxY, polygon } of sideSolids()) assert.ok(maxY > minY && polygon.every(({ x, z }) => { const [u, out] = sideOf(x, z); return Number.isFinite(u) && out > LANE_WIDTH; }), `${id} stands beside the lane`);
}));

test('the yard is level, and the grounds of the college lie as low as in the photographs', () => {
  const us = SCHOOL_FLAT.map(([u]) => u), outs = SCHOOL_FLAT.map(([, out]) => out); let looked = 0;
  const inside = (u, v) => { let odd = false; SCHOOL_FLAT.forEach(([a, b], k) => { const [c, d] = SCHOOL_FLAT[(k + 1) % SCHOOL_FLAT.length]; if (b > v !== d > v && u < a + (v - b) / (d - b) * (c - a)) odd = !odd; }); return odd; };
  for (let u = Math.min(...us) + .5; u < Math.max(...us); u += .7) for (let out = Math.min(...outs) + .5; out < Math.max(...outs); out += .7) if (inside(u, out)) {
    looked++; assert.ok(Math.abs(field.heightAt(...sideAt(u, out)) - SCHOOL_LEVEL) < .15, `${field.heightAt(...sideAt(u, out)).toFixed(2)} at ${u.toFixed(1)}, ${out.toFixed(1)}`);
  }
  assert.ok(looked > 200, `${looked}`);
  for (const [x, z, height] of [...COLLEGE_GROUND, ...Object.values(COLLEGE_LANES).flat()]) assert.ok(Math.abs(field.heightAt(x, z) - height) < .6, `${field.heightAt(x, z).toFixed(2)} instead of ${height} at ${x}, ${z}`);
  // The lane falls all the way to the south.
  const along = LANE.map(([u, out]) => field.heightAt(...sideAt(u, out)));
  assert.ok(along.every((height, k) => !k || height < along[k - 1] + .02), along.map(height => height.toFixed(2)).join());
});

test('the slab of the trainer is pale, the lane is asphalt, and cars stand beside its middle', () => {
  const campus = new pc.Entity('CampusCoordinateFrame'); campus.setLocalScale(1, 1, -1); app.root.addChild(campus);
  const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), { kind } = finish(surfaceSteps(layRoads(collectGround(base))));
  const on = (u, out) => { const [x, z] = sideAt(u, out); return kind[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)]; };
  assert.equal(on((SLAB.us[0] + SLAB.us[1]) / 2, (SLAB.outs[0] + SLAB.outs[1]) / 2), KIND.court);
  for (const [u, out] of LANE.slice(1, 6)) assert.ok([KIND.asphalt, KIND.marking].includes(on(u, out)), `the lane at ${u}: ${on(u, out)}`);
  const beside = parkedCars().map(car => footOf(car).map(({ x, z }) => sideOf(x, z))).filter(ring => ring.some(([u, out]) => u > LANE[0][0] && u < LANE.at(-1)[0] && out > 0 && out < 40));
  assert.ok(beside.length > 5, `${beside.length} cars at the lane and in the yard`);
  const middle = u => { const k = Math.max(1, LANE.findIndex(([at]) => at >= u)), [a, b] = [LANE[k - 1], LANE[k]]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); };
  for (const ring of beside) for (const [u, out] of ring) if (u > LANE[0][0] && u < LANE.at(-1)[0]) assert.ok(Math.abs(out - middle(u)) > .3, `a car in the middle of the lane at ${u.toFixed(1)}, ${out.toFixed(1)}`);
});
