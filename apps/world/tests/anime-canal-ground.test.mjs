import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { CANAL_FRAME } from '../src/anime-canal/pool-frame.js';
import { PLANT_DATA } from '../src/anime-canal/plant-data.js';
import { cloudsOf, growPlants, unpackPlants } from '../src/anime-canal/plant-list.js';
import { SITE_FEATURES } from '../src/basic-campus.js';
import { ON_PAVING } from '../scripts/anime-plant-tables.mjs';

// The real campus on the engine's null device: what is ground, and what the shaders are told about it.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ KIND, collectGround, groundTiles, paintBytes }, { layRoads }, { createAnimeGround }, { CAMPUS_FRAME, CAMPUS_MAP, GRASS_CODE, campusLamps, paintCampusMap }, { loadLiftField }, { hiddenBetween }, { CampusChunkRenderer }, { RenderChunkRegistry }] =
  await Promise.all([load('ground-tiles'), load('road-plan'), load('ground'), load('campus-map'), load('lift'), load('ground-layers'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
const campus = new pc.Entity('CampusCoordinateFrame'), registry = new RenderChunkRegistry();
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const { base } = new CampusChunkRenderer(app, campus, registry), scene = layRoads(collectGround(base));
const plants = growPlants(unpackPlants(Uint8Array.from(Buffer.from(PLANT_DATA, 'base64'))));
const map = paintCampusMap({ ...scene, plants });
const read = (x, z) => {
  const at = (v, from, count) => Math.min(count - 1, Math.max(0, Math.floor((v - from) / CAMPUS_MAP.step)));
  const k = (at(z, CAMPUS_FRAME.minZ, CAMPUS_MAP.rows) * CAMPUS_MAP.columns + at(x, CAMPUS_FRAME.minX, CAMPUS_MAP.columns)) * 4;
  return [...map.subarray(k, k + 4)];
};

test('lawns, roads, plazas and courts are found, and nothing that stands on them', () => {
  const area = new Map();
  for (let t = 0; t < scene.faces.count; t++) {
    const [ax, , az, bx, , bz, cx, , cz] = scene.faces.corners.subarray(t * 9, t * 9 + 9), { kind } = scene.paints[scene.faces.tags[t]];
    area.set(kind, (area.get(kind) ?? 0) + Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / 2);
  }
  for (const name of ['grass', 'asphalt', 'paving', 'plaza', 'brick', 'court', 'marking', 'rim']) assert.ok(area.get(KIND[name]) > 10, `${name}: ${area.get(KIND[name])}`);
  assert.ok(area.get(KIND.grass) > 90_000, 'the lawns and woods');
  assert.ok([...area.values()].reduce((sum, one) => sum + one) > CAMPUS_FRAME.width * CAMPUS_FRAME.depth, 'the whole terrain');
  assert.ok(scene.pieces.length > 100, `${scene.pieces.length}`);
  for (const { node, aabb } of scene.pieces) assert.ok(aabb.center.y + aabb.halfExtents.y < 1, `${node.name} is no ground`);
});

/** The highest and the lowest sheet at one point of every half unit, from loose triangles (x, y, z of three corners) with a look each. */
function sheetsAt(corners, count, lookOf) {
  const { minX, minZ, width, depth } = CAMPUS_FRAME, columns = width * 2, rows = depth * 2, top = new Float32Array(columns * rows).fill(-Infinity), low = new Float32Array(columns * rows).fill(Infinity), shown = new Int32Array(columns * rows).fill(-1);
  // Not in the middle of the squares: many sheets have edges there.
  const [du, dv] = [.193, .307], first = (v, d) => Math.max(0, Math.ceil(v * 2 - d * 2)), last = (v, d, most) => Math.min(most - 1, Math.floor(v * 2 - d * 2));
  for (let t = 0; t < count; t++) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = corners.subarray(t * 9, t * 9 + 9), size = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(size) < 1e-9) continue;
    for (let j = first(Math.min(az, bz, cz) - minZ, dv); j <= last(Math.max(az, bz, cz) - minZ, dv, rows); j++) for (let i = first(Math.min(ax, bx, cx) - minX, du); i <= last(Math.max(ax, bx, cx) - minX, du, columns); i++) {
      const x = minX + i / 2 + du, z = minZ + j / 2 + dv, u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / size, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / size;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = ay + u * (by - ay) + v * (cy - ay), k = j * columns + i;
      if (y > top[k]) { top[k] = y; shown[k] = lookOf(t); }
      if (y < low[k]) low[k] = y;
    }
  }
  return { top, low, shown };
}

test('the tiles show the ground as it was laid, cut along the slopes; only what lies between two sheets is left out', () => {
  const field = loadLiftField(), steps = groundTiles(app.graphicsDevice, scene, field), looks = new Map(scene.paints.map((paint, k) => [paintBytes(paint).join(), k])), known = scene.paints.map(paint => looks.get(paintBytes(paint).join()));
  let step;
  do step = steps.next(); while (!step.done);
  const loose = [], painted = [];
  for (const mesh of step.value) {
    const position = [], indices = [], colors = [];
    mesh.getPositions(position); mesh.getIndices(indices); mesh.getColors(colors);
    for (let k = 0; k < indices.length; k++) {
      const at = indices[k] * 3;
      loose.push(position[at], position[at + 1], -position[at + 2]);
      if (k % 3 === 0) painted.push(looks.get(colors.slice(indices[k] * 4, indices[k] * 4 + 4).map(v => Math.round(v <= 1 ? v * 255 : v)).join()));
    }
    mesh.destroy();
  }
  assert.ok(painted.every(look => look !== undefined), 'no other colours than those of the paints');
  const area = (corners, count) => { let sum = 0; for (let t = 0; t < count; t++) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = corners.subarray(t * 9, t * 9 + 9), u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az]; sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return sum; };
  const at = Float32Array.from(loose), laid = sheetsAt(scene.faces.corners, scene.faces.count, t => known[scene.faces.tags[t]]), drawn = sheetsAt(at, painted.length, t => painted[t]);
  // Every bit is there once: nothing lies double, and what is missing is seen from nowhere.
  const share = area(at, painted.length) / area(scene.faces.corners, scene.faces.count);
  assert.ok(share < 1.0005 && share > .9, `${share} of the area`);
  let points = 0, other = 0, higher = 0, floating = 0, holes = 0;
  laid.top.forEach((top, k) => {
    if (top === -Infinity) { if (drawn.top[k] !== -Infinity) higher++; return; }
    points++;
    if (drawn.top[k] === -Infinity) holes++;
    else if (Math.abs(drawn.top[k] - top) > 5e-4) { if (drawn.top[k] > top) higher++; else other++; }
    else if (Math.abs(drawn.low[k] - laid.low[k]) > 5e-4) floating++;
    else if (drawn.shown[k] !== laid.shown[k] && laid.shown[k] !== undefined) other++;
  });
  assert.ok(points > 500_000, `${points}`);
  assert.equal(holes, 0, 'no hole in the ground');
  assert.equal(higher, 0, 'nothing that was not laid');
  assert.ok(floating / points < 5e-5, `${floating} of ${points} places without their lowest sheet`);
  assert.ok(other / points < 5e-5, `${other} of ${points} places show something else than the highest sheet`);
  assert.ok(step.value.length <= 56, `${step.value.length} draw calls if all could be seen at once`);
});

test('a sheet is left out only where a higher one hides all of it and a lower one lies below', () => {
  const square = (x0, z0, x1, z1, y) => [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => [x, typeof y === 'function' ? y(x, z) : y, z]);
  const left = (...sheets) => { const at = Float32Array.from(sheets.flat()), hidden = hiddenBetween(at, at.length / 9, 64, -64, 64); return sheets.map((_, k) => hidden[k * 2] + hidden[k * 2 + 1]); };
  const lawn = square(70, -50, 90, -30, 0), road = square(75, -45, 85, -35, .032), line = square(78, -42, 80, -40, .042);
  assert.deepEqual(left(lawn, road, line), [0, 0, 0], 'the road shows beside the line');
  assert.deepEqual(left(lawn, square(76, -44, 84, -36, .02), road), [0, 2, 0], 'an old road below the new one');
  assert.deepEqual(left(lawn, square(74, -46, 86, -34, .02), road), [0, 0, 0], 'an old road that is wider');
  assert.deepEqual(left(square(76, -44, 84, -36, .02), road), [0, 0], 'nothing lies below');
  assert.deepEqual(left(lawn, square(76, -44, 84, -36, x => .004 + (x - 76) * .003), road), [0, 0, 0], 'a slope stays');
  assert.deepEqual(left(square(70, -50, 90, -30, 1), square(75, -45, 85, -35, 1.02), square(75, -45, 85, -35, 1.05)), [0, 0, 0], 'a floor high above the lawns stays whole');
});

test('the campus map knows grass, water, paths and lamp light', () => {
  const lawn = read(-10, -55), { x, z } = CANAL_FRAME.center;
  assert.ok(lawn[2] >= GRASS_CODE.first, 'grass on the lawn');
  assert.equal(read(x, z)[2], 0, 'no grass on the water');
  assert.ok(lawn[0] > 160, 'the lawn is outside every path');
  assert.ok(plants.every(({ x, z }) => read(x, z)[1] > 130), 'shade at the foot of every plant');
  const lamps = campusLamps();
  assert.ok(lamps.length > 60, `${lamps.length}`);
  assert.ok(lamps.every(({ head }) => read(head.x, head.z)[3] > 120), 'light below every lamp');
  // Where the look lays a wider road than the game, the lamps beside it have stepped back.
  for (const { id, center, head } of lamps) { const { x, z } = center ?? head; assert.ok(read(x, z)[0] >= 118, `${id} stands on the road, ${read(x, z)[0]}`); }
  for (const id of ['site_481241657', 'site_258995842', 'site_481241692']) {
    const [a, b] = SITE_FEATURES.find(feature => feature.id === id).vertices;
    assert.ok(read((a.x + b.x) / 2, (a.z + b.z) / 2)[0] < 90, `the middle of ${id} is well inside its edge`);
  }
  // The edge of an old road that lies under paving is no kerb: it would show there as a second, wavy one.
  for (const [x, z] of [[33.5, -119.1], [35.9, 4.9], [114, 49.6], [10.4, 45.7], [126.2, 101.9]]) assert.ok(read(x, z)[0] > 140, `a hidden edge at ${x}, ${z}: ${read(x, z)[0]}`);
});

test('no trunk stands on a road, and leaves over a road hang above the heads', () => {
  const potted = ({ kind, x, z }) => (kind === 'ball' || kind === 'hedge') && Object.values(ON_PAVING).some(([ax, az, bx, bz]) => {
    const long = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long;
    return u > -1 && u < long + 1 && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long < 1;
  });
  assert.ok(plants.filter(potted).length > 20, 'pots and clipped hedges that stand on the paving on purpose');
  for (const plant of plants.filter(plant => !potted(plant))) {
    const { kind, x, y, z } = plant;
    assert.ok(read(x, z)[0] > 128, `${kind} at ${x}, ${z}`);
    if (kind === 'ball') continue;                    // a hand's breadth over the kerb
    for (const cloud of cloudsOf(plant)) for (let turn = 0; turn < 8; turn++) {
      const angle = turn * Math.PI / 4, [edge] = read(cloud.x + Math.cos(angle) * cloud.r, cloud.z + Math.sin(angle) * cloud.r);
      assert.ok(edge > 120 || cloud.y - cloud.v - y > .75, `${kind} at ${x}, ${z} hangs into the road`);
    }
  }
});

test('switching the ground off gives today\'s pieces back', () => {
  const ground = createAnimeGround({ app, base, scene }), pieces = [...ground.covers];
  assert.ok(pieces.length > scene.pieces.length, 'the low hedges beside the water too');
  ground.setActive(true);
  assert.ok(pieces.every(({ visible }) => !visible));
  ground.setActive(false);
  assert.ok(pieces.every(({ visible }) => visible));
  ground.destroy();
});
