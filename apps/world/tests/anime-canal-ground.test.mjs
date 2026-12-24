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
const [{ KIND, collectGround, groundTiles, paintBytes }, { layRoads }, { createAnimeGround }, { CAMPUS_FRAME, CAMPUS_MAP, GRASS_CODE, campusLamps, paintCampusMap }, { loadLiftField }, { CampusChunkRenderer }, { RenderChunkRegistry }] =
  await Promise.all([load('ground-tiles'), load('road-plan'), load('ground'), load('campus-map'), load('lift'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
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

test('the tiles show every bit of the ground once, in its own colour, cut along the slopes', () => {
  const field = loadLiftField(), steps = groundTiles(app.graphicsDevice, scene, field);
  let step;
  do step = steps.next(); while (!step.done);
  const flatArea = (corners, indices) => {
    let sum = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => indices[t + k] * 3), u = [0, 1, 2].map(i => corners[b + i] - corners[a + i]), v = [0, 1, 2].map(i => corners[c + i] - corners[a + i]);
      sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    }
    return sum;
  };
  const looks = new Set(scene.paints.map(paint => paintBytes(paint).join())), seen = new Set();
  let area = 0;
  for (const mesh of step.value) {
    const position = [], indices = [], colors = [];
    mesh.getPositions(position); mesh.getIndices(indices); mesh.getColors(colors);
    area += flatArea(position, indices);
    for (let k = 0; k < colors.length; k += 4) seen.add(colors.slice(k, k + 4).map(v => Math.round(v <= 1 ? v * 255 : v)).join());
    mesh.destroy();
  }
  const before = flatArea(scene.faces.corners, Uint32Array.from({ length: scene.faces.count * 3 }, (_, k) => k));
  assert.ok(Math.abs(area / before - 1) < .002, `${before} -> ${area}`);
  assert.ok([...seen].every(look => looks.has(look)));
  assert.ok(step.value.length <= 56, `${step.value.length} draw calls if all could be seen at once`);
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
