import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { ANIME_CANAL_LEAVES } from '../src/anime-canal/palette.js';
import { PLANT_DATA } from '../src/anime-canal/plant-data.js';
import { cloudsOf, growPlants, unpackPlants } from '../src/anime-canal/plant-list.js';
import { lumpsOf, PLANT_KINDS, PLANT_SHAPES } from '../src/anime-canal/plant-shapes.js';
import { isOldPlant, OLD_PLANTS } from '../src/anime-canal/old-plants.js';
import { insideRing } from '../src/anime-canal/campus-map.js';
import { LIBRARY_RING } from '../src/anime-canal/library-frame.js';
import { hillSoil } from '../src/anime-canal/raised-ground.js';
import { wideHeight } from '../src/anime-canal/land-heights.js';
import { beyond, LAND, landHeight, townPlan } from '../src/anime-canal/town-plan.js';
import { BUILDINGS } from '../src/basic-campus.js';
import { campusReliefHeight } from '../src/campus-relief.js';
import { hallApproachHeight } from '../src/main-hall-approach.js';
import { MATCHING_TREE } from '../src/matching-tree-layout.js';
import { WALKWAY_COLORS } from '../src/north-walkway-layout.js';
import { EXTERIOR_WORLD_BOUNDS as WORLD_BOUNDS } from '../src/world-exterior-bounds.js';

const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const { packPlants } = await import('../scripts/anime-packing.mjs');
const [{ plantMesh, LEVELS }, { leafCode }, { CampusChunkRenderer }, { RenderChunkRegistry }] =
  await Promise.all([load('plant-mesh'), load('trees'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
const bytes = Uint8Array.from(Buffer.from(PLANT_DATA, 'base64')), plants = growPlants(unpackPlants(bytes));

test('the plant list is what its tables make of the campus', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [new URL('../scripts/bake-anime-plants.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }));
});

test('plants survive being packed', () => {
  assert.deepEqual(packPlants(unpackPlants(bytes)), bytes);
  assert.ok(plants.length > 1500 && bytes.length === plants.length * 8);
  assert.ok(bytes.length < 40_000, 'a small download');
});

test('every plant stands on the ground of the game, in a colour and shape of ours, outside the houses', () => {
  // 정석 as the look shows it, a few metres further on.
  const rings = BUILDINGS.map(({ id, vertices }) => id === 'bldg_jungseok' ? LIBRARY_RING : vertices);
  for (const { kind, colour, x, z, y, size } of plants) {
    assert.ok(PLANT_SHAPES[kind] && ANIME_CANAL_LEAVES[colour] && size > .2 && size < 2.5, `${kind} ${colour} ${size}`);
    assert.equal(y, hillSoil(x, z) ?? Math.max(campusReliefHeight(x, z), hallApproachHeight(x, z)));
    assert.equal(beyond(x, z), 0, 'on the terrain');
    assert.ok(!rings.some(ring => insideRing(x, z, ring)), `${kind} at ${x}, ${z} stands in a house`);
  }
});

test('every plant shape gets lighter with its distance and keeps its size', () => {
  for (const kind of PLANT_KINDS) {
    const size = LEVELS.map(level => plantMesh(kind, { leafCards: 17, coreRings: 2, level }).indices.length / 3);
    assert.ok(size[0] > size[1] && size[1] >= size[2], `${kind}: ${size}`);
    assert.ok(size[2] <= 72, `${kind}: ${size[2]} from afar`);
    const { pads, crown } = PLANT_SHAPES[kind], lumps = lumpsOf(pads, 3);
    assert.ok(lumps.length <= 3);
    const top = list => Math.max(...list.map(([, y, , r, v]) => y + (v ?? r)));
    assert.ok(Math.abs(top(lumps) - top(pads)) < crown.high * .25, `${kind} from afar`);
  }
  const [plant] = plants;
  assert.ok(cloudsOf(plant, 1).length === 1 && cloudsOf(plant).length === PLANT_SHAPES[plant.kind].pads.length);
});

test('the leaves of the matching tree hang where its branches end', () => {
  const crown = plants.find(({ kind }) => kind === 'fork'), clouds = cloudsOf(crown);
  assert.ok(Math.hypot(crown.x - MATCHING_TREE.center.x, crown.z - MATCHING_TREE.center.z) < .02);
  for (const { u, v, y } of MATCHING_TREE.crowns) {
    const there = MATCHING_TREE.at(u, v, y);
    assert.ok(clouds.some(cloud => Math.hypot(cloud.x - there.x, cloud.z - there.z) < .12 && Math.abs(cloud.y - y) < .3), `${u}, ${v}`);
  }
});

test('leaf colours are whole numbers a float can hold', () => {
  for (const colour of Object.keys(ANIME_CANAL_LEAVES)) for (const tint of [0, .5, .999]) {
    const code = leafCode(colour, tint);
    assert.ok(Number.isInteger(code) && code > 0 && code < 2 ** 24);
    assert.equal(Math.fround(code), code);
  }
});

test('the plants of today that give way are really there, and the matching tree keeps its trunk', () => {
  const campus = new pc.Entity('CampusCoordinateFrame');
  campus.setLocalScale(1, 1, -1);
  app.root.addChild(campus);
  const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), names = new Set();
  base.forEach(entity => { if (entity.render) names.add(entity.name); });
  assert.deepEqual(OLD_PLANTS.filter(name => !names.has(name)), ['bldg_60th_details_657a47'], 'gone from the campus: old-plants.js needs a look');
  assert.equal(WALKWAY_COLORS.leaf, '#657a47', 'the one that streams in with its building');
  assert.ok(names.has('lmk_matching_tree_details_776750') && !isOldPlant('lmk_matching_tree_details_776750'), 'the trunk people sit on stays');
  assert.ok(isOldPlant('central_lawn_planting_617d4b') && !isOldPlant('back_furniture_6c5942'));
});

test('the town around the campus stands where nobody can walk and joins the terrain without a step', () => {
  const { houses, plants: greens } = townPlan(), ground = (x, z) => Math.max(-192, Math.min(320, x)) * .01 + 2;
  assert.ok(houses.length > 1000 && greens.length > 500);
  for (const { x, z, wide, deep, high, yaw } of houses) {
    assert.ok(high > 0 && high < 100, `${high}`);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const dx = u * wide / 2, dz = v * deep / 2, px = x + dx * Math.cos(yaw) + dz * Math.sin(yaw), pz = z - dx * Math.sin(yaw) + dz * Math.cos(yaw);
      assert.ok(px < WORLD_BOUNDS.minX || px > WORLD_BOUNDS.maxX || pz < WORLD_BOUNDS.minZ || pz > WORLD_BOUNDS.maxZ, `a house at ${x}, ${z} reaches ${px}, ${pz}`);
    }
  }
  assert.ok(greens.every(({ x, z }) => beyond(x, z) > 0));
  assert.deepEqual(townPlan(), townPlan(), 'the same town every time');
  assert.equal(landHeight(100, 100, ground), ground(100, 100));
  assert.ok(Math.abs(landHeight(LAND.maxX + .01, 0, ground) - ground(LAND.maxX, 0)) < .001);
  // At its rim, where the far town goes on, it has the height the real land has there.
  for (const z of [-250, 0, 120, 300]) assert.ok(Math.abs(landHeight(LAND.maxX + LAND.reach, z, ground) - wideHeight(LAND.maxX + LAND.reach, z)) < 1e-6);
  for (const [x, z, dx, dz] of [[LAND.maxX, 20, 1, 0], [LAND.minX, 60, -1, 0], [40, LAND.maxZ, 0, 1], [140, LAND.minZ, 0, -1]]) for (let away = 0; away < LAND.reach; away += 2) {
    const [near, far] = [away, away + 2].map(d => landHeight(x + dx * d, z + dz * d, ground));
    assert.ok(Math.abs(far - near) < 2, `a cliff ${away} beyond ${x}, ${z}: ${near} -> ${far}`);
  }
});
