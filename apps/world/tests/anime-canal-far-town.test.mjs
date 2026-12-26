import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { FAR_AROUND, FAR_RINGS, farHeight, farHills, farPoint, farTowers } from '../src/anime-canal/far-town.js';
import { wideHeight } from '../src/anime-canal/land-heights.js';
import { ANIME_CANAL_TIER_POLICY as POLICY } from '../src/anime-canal/policy.js';
import { beyond, LAND, landHeight, townPlan } from '../src/anime-canal/town-plan.js';

// The town and the hills beyond the mapped streets, out to 6.6 km.
const { pc, app } = await nullApp();
const [{ createAnimeTown }, { wgslOf }] = await Promise.all(['town', 'shader-common'].map(name => import(`../src/anime-canal/${name}.js`)));
const evidence = new URL('../data/reality/evidence/surroundings/far.json', import.meta.url), source = JSON.parse(readFileSync(evidence, 'utf8'));
const hills = (x, z) => Math.max(LAND.minX, Math.min(LAND.maxX, x)) * .012 + 3, X = (LAND.minX + LAND.maxX) / 2, Z = (LAND.minZ + LAND.maxZ) / 2;
const RIM = { minX: LAND.minX - LAND.reach, maxX: LAND.maxX + LAND.reach, minZ: LAND.minZ - LAND.reach, maxZ: LAND.maxZ + LAND.reach };

test('the far town is what the script makes of its source, and the source names its licences and nobody else', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [new URL('../scripts/bake-anime-far-town.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }));
  const words = JSON.stringify([source.source, source.sourceUrl, source.licenses]);
  for (const word of ['OpenStreetMap', 'ODbL', 'Overture', 'Copernicus']) assert.ok(words.includes(word), word);
  assert.ok([...source.towers, ...source.photographed].flat().every(value => typeof value === 'number' || /^([wr]\d+|white|beige|slate|glass)$/.test(value)), 'numbers of the map and tones, no names');
});

test('tall houses stand beyond the campus, each on ground of its own', () => {
  const towers = farTowers(), mast = towers.slice(-2), houses = towers.slice(0, -2);
  assert.ok(houses.length > 600 && houses.length < 760, `${houses.length}`);
  for (const { x, z, wide, deep, high } of towers) {
    assert.ok(wide > 0 && deep > 0 && high > 8 && high < 90 && beyond(x, z) > Math.hypot(wide, deep) / 2, `${x}, ${z}: ${wide} x ${deep} x ${high}`);
    assert.ok(Number.isFinite(farHeight(x, z, hills)));
  }
  // Those the open map lacks were measured in photographs. None of them stands in a house of the map.
  const inside = (p, { x, z, wide, deep, yaw }) => { const dx = p.x - x, dz = p.z - z; return Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < wide / 2 && Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < deep / 2; };
  const near = houses.filter(({ x, z }) => x > RIM.minX && x < RIM.maxX && z > RIM.minZ && z < RIM.maxZ), mapped = townPlan().houses;
  assert.ok(near.length > 5, `${near.length}`);
  for (const tower of near) assert.ok(!mapped.some(house => inside(tower, house) || inside(house, tower)), `${tower.x}, ${tower.z}`);
  // The mast on the hill: its top 180 m above the lawns at the canal, wherever the hill ends.
  assert.ok(mast.every(({ x, z }) => x === source.mast[0] && z === source.mast[1]));
  assert.ok(Math.abs(farHeight(mast[0].x, mast[0].z) + mast[1].high - source.mast[2]) < 3);
});

test('the far land takes over where the mapped land ends, without a step or a hole', () => {
  for (let k = 0; k < FAR_AROUND; k++) {
    const { x, z, y, kind } = farPoint(0, k), next = farPoint(0, k + 1);
    assert.ok(Math.abs(Math.max(Math.abs(x - X) / (RIM.maxX - X), Math.abs(z - Z) / (RIM.maxZ - Z)) - 1) < 1e-9, `${x}, ${z} on the rim`);
    assert.ok(x === next.x || z === next.z || Math.min(Math.abs(x - next.x), Math.abs(z - next.z)) < .2, `the rim turns only at its corners: ${x}, ${z} -> ${next.x}, ${next.z}`);
    assert.ok(Math.abs(y - landHeight(x, z, hills)) < 1e-6 && Math.abs(y - wideHeight(x, z)) < 1e-6 && kind >= 0);
    for (const share of [.9995, 1.0005]) {               // a step inwards and one outwards
      const [px, pz] = [X + (x - X) * share, Z + (z - Z) * share];
      assert.ok(Math.abs(farHeight(px, pz, hills) - y) < .3, `${px}, ${pz}: ${farHeight(px, pz, hills)} beside ${y}`);
    }
  }
  let sea = 0, woods = 0;
  for (let j = 1; j < FAR_RINGS; j++) for (let k = 0; k < FAR_AROUND; k++) {
    const { x, z, y, kind } = farPoint(j, k), before = farPoint(j - 1, k);
    assert.ok(Math.hypot(x - X, z - Z) > Math.hypot(before.x - X, before.z - Z) + 5, 'every ring lies outside the one before');
    assert.ok(y > -11 && y < 101 && [-1, 0, 1].includes(kind));
    assert.ok(Math.abs(farHeight(x, z) - y) < 1e-6, 'a house on a point of the mesh stands at its height');
    if (kind < 0) sea++; else woods += kind;
  }
  assert.ok(sea > 100 && woods > 150 && woods < 900, `${sea} points at sea, ${woods} in the woods`);
});

test('the hills on the horizon lie where they are: anticlockwise from east, as the sky counts', () => {
  const list = farHills(), degrees = code => code / 32 - .3, highest = row => list.reduce((best, pair, i) => pair[row] > list[best][row] ? i : best, 0);
  assert.equal(list.length, 360);
  assert.ok(list.flat().every(code => Number.isInteger(code) && code >= 0 && code < 64));
  for (const [row, name] of [[0, 'near'], [1, 'far']]) {
    const bearing = (450 - highest(row)) % 360, measured = source.land[name];
    assert.ok(Math.abs(measured[bearing] - Math.max(...measured)) < .05, `${name}: ${bearing} degrees`);
    assert.ok(list.every((pair, i) => Math.abs(degrees(pair[row]) - Math.max(-.3, measured[(450 - i) % 360])) < .02), `${name} rises as measured`);
  }
});

test('the far land is one light mesh that is drawn last and casts nothing', () => {
  const town = createAnimeTown({ app, groundAt: hills }), land = app.root.findByName('anime_town_far');
  town.setActive(true);
  const [part] = land.render.meshInstances;
  assert.ok(!part.cull && part.drawBucket === 1 && !land.render.castShadows && !land.render.receiveShadows);
  assert.ok(part.mesh.primitive[0].count / 3 < 6000, `${part.mesh.primitive[0].count / 3} triangles`);
  for (const tier of ['low', 'high']) { town.setPolicy(POLICY[tier]); assert.equal(part.material.getDefine('AC_LITE'), POLICY[tier].lite, tier); }
  // One draw each for flat and gabled roofs, however many houses stand there.
  assert.ok(app.root.findByName('AnimeTown').children.length <= 4);
  assert.equal(town.status().houses, townPlan().houses.length + farTowers().length);
  town.destroy();
  assert.equal(app.root.findByName('AnimeTown'), null);
});

test('the haze over the town thins out only beyond 400 units, on the lines the pinned engine has', () => {
  const town = createAnimeTown({ app }), material = app.root.findByName('anime_town_far').render.meshInstances[0].material;
  for (const [language, words] of [[pc.SHADERLANGUAGE_GLSL, 'min(depth, 400.0)'], [pc.SHADERLANGUAGE_WGSL, 'min(depth, 400.0)']]) {
    const own = material.getShaderChunks(language).get('fogPS'), engine = pc.ShaderChunks.get(app.graphicsDevice, language).get('fogPS');
    assert.equal(own.split(words).length, 2, language);
    assert.ok(own !== engine && own.length > engine.length);
  }
  town.destroy();
});

test('a shader written once reads the same in both languages', () => {
  const lines = {
    'uniform vec3 view_position;': 'uniform view_position: vec3f;',
    'varying vec4 vAcFar;': 'varying vAcFar: vec4f;',
    'float acSun = 0.0;': 'var<private> acSun: f32 = 0.0;',
    'vec3 acDrawn(vec2 p, float high) { return vec3(p.x, high, p.y); }': 'fn acDrawn(p: vec2f, high: f32) -> vec3f { return vec3f(p.x, high, p.y); }',
    'void getAlbedo() {': 'fn getAlbedo() {',
    '  vec2 at = vec2(uAcSun.x, view_position.y);': '  var at = vec2f(uniform.uAcSun.x, uniform.view_position.y);',
    '  float turn = atan(at.x, at.y);': '  var turn = atan2(at.x, at.y);',
    '  vec4 paint = texture2DLod(uAcPaint, at * .5, 0.0);': '  var paint = textureSampleLevel(uAcPaint, uAcPaintSampler, at * .5, 0.0);',
    '  for (int i = 0; i < 4; i++) {': '  for (var i = 0; i < 4; i++) {',
    '  vAcKind = at.x;': '  output.vAcKind = at.x;'
  };
  for (const [glsl, wgsl] of Object.entries(lines)) assert.equal(wgslOf(glsl), wgsl);
  assert.match(wgslOf('uniform sampler2D uAcPaint;'), /var uAcPaint: texture_2d<f32>;\s*var uAcPaintSampler: sampler;/);
});
