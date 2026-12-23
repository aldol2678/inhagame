import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { ANIME_CANAL_TIER_POLICY as POLICY } from '../src/anime-canal/policy.js';
import { CANAL_FRAME } from '../src/anime-canal/pool-frame.js';
import { growPlants } from '../src/anime-canal/plant-list.js';
import { PLANT_KINDS } from '../src/anime-canal/plant-shapes.js';

const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ createAnimeTrees }, { createAnimeTown }, { createAnimeGrass, createAnimePlanting }, { createAnimeLamps }, { createAnimeFacades, isGlassMaterial }, { createAnimeGround }, { hideFromCamera }, { createAnimeCanal }, { CENTRAL_CANAL_COLORS }] = await Promise.all(
  [load('trees'), load('town'), load('plants'), load('lamps'), load('facades'), load('ground'), load('hide'), load('runtime'), import('../src/campus-grounds.js')]);
const view = { eye: { x: 26, y: 2, z: 42 }, forward: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 }, tanX: 1.2, tanY: .7 };

function box(name, material, [x, y, z], [w, h, d]) {
  const entity = new pc.Entity(name), instance = new pc.MeshInstance(pc.Mesh.fromGeometry(app.graphicsDevice, new pc.BoxGeometry()), material);
  entity.addComponent('render', { type: 'asset', meshInstances: [instance] });
  entity.setLocalScale(w, h, d); entity.setLocalPosition(x, y, z);
  return { entity, instance };
}
function paint(name) { const material = new pc.StandardMaterial(); material.name = name; return material; }
const chunks = material => material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).size + material.getShaderChunks(pc.SHADERLANGUAGE_WGSL).size;

test('hiding an object remembers its layers although the engine reuses the array', () => {
  const { entity } = box('old tree', paint('leaf'), [0, 0, 0], [1, 1, 1]);
  app.root.addChild(entity);
  const before = [...entity.render.layers], kept = hideFromCamera(entity.render);
  assert.ok(before.length > 0);
  assert.equal(entity.render.layers.length, 0);
  assert.equal(entity.enabled && entity.render.enabled, true, 'its own on/off state is not touched');
  entity.render.layers = kept;
  assert.deepEqual([...entity.render.layers], before);
  entity.destroy();
});

test('changing the graphics tier while the look is on never draws a freed mesh', () => {
  const plants = growPlants(PLANT_KINDS.map((kind, i) => ({ kind, colour: 'pine', x: 14 + i * 2, z: -58, size: 1, yaw: i })));
  const pines = createAnimeTrees({ app, plants }), parts = [pines, createAnimeTown({ app }), createAnimePlanting({ app, material: pines.material }), createAnimeGrass({ app }), createAnimeLamps({ app })];
  for (const part of parts) part.setActive(true);
  for (const tier of ['high', 'medium', 'low', 'very_low', 'ultra', 'very_low', 'high']) {
    for (const part of parts) { part.setPolicy?.(POLICY[tier]); part.follow?.(view); }
    let drawn = 0;
    app.root.forEach(entity => {
      if (!/^(anime_(canal|town)_|AnimeCanalGrass)/.test(entity.name)) return;
      for (const { mesh } of entity.render?.meshInstances ?? []) {
        drawn++;
        assert.ok(mesh.vertexBuffer && mesh.indexBuffer[0], `${entity.name} on ${tier}`);
      }
    });
    assert.ok(drawn >= 5, `${tier}: ${drawn}`);
    assert.equal(!!app.root.findByName('AnimeCanalGrass').render, POLICY[tier].grassTufts > 0);
  }
  for (const part of parts) part.destroy();
  for (const name of ['AnimeCanalTrees', 'AnimeTown', 'AnimeCanalPlanting', 'AnimeCanalGrass', 'AnimeCanalLamps']) assert.equal(app.root.findByName(name), null, name);
});

test('buildings take the new paint, the ground is drawn anew, and today comes back', () => {
  const base = new pc.Entity('base'), streamed = new pc.Entity('streamed'), chunk = new pc.Entity('RC_1_1');
  app.root.addChild(base); app.root.addChild(streamed); streamed.addChild(chunk);
  const near = [CANAL_FRAME.center.x, 4, -CANAL_FRAME.center.z], wall = paint('campus-material-wall:#ddd6c4'), grass = paint('campus-material-neutral:#86995b'), hedgePaint = paint(`campus-material-foliage:${CENTRAL_CANAL_COLORS.hedge}`), detail = paint('campus-material-glass:#548d99');
  const house = box('house', wall, near, [10, 8, 10]), away = box('away', wall, [near[0] + 80, 4, near[2]], [10, 8, 10]), lawn = box('lawn', grass, [near[0], 0, near[2]], [40, .02, 40]), hedge = box('hedge', hedgePaint, [near[0], .2, near[2]], [4, .3, 1]), window = box('window', detail, near, [1, 2, 1]);
  for (const { entity } of [house, away, lawn, hedge]) base.addChild(entity);
  chunk.addChild(window.entity);
  const ground = createAnimeGround({ app, base }), facades = createAnimeFacades({ base, streamed, covered: ground.covers });
  assert.deepEqual([ground.status().pieces, ground.status().tiles], [1, 1]);
  for (let round = 0; round < 2; round++) {
    facades.setActive(true); ground.setActive(true); facades.scan();
    assert.notEqual(house.instance.material, wall);
    assert.equal(away.instance.material, house.instance.material, 'one copy for all that share a material');
    assert.equal(app.root.findByName('AnimeGround').enabled, true);
    assert.equal(lawn.instance.visible, false, 'the tiles take its place');
    assert.equal(hedge.instance.visible, false, 'the new hedge takes its place');
    assert.equal(lawn.instance.material, grass);
    assert.equal(window.instance.material, detail, 'fading layers keep their own material');
    assert.ok(chunks(detail) > 0);
    for (const part of [facades, ground]) part.setPolicy({ lite: round === 0 });
    facades.setActive(false); ground.setActive(false);
    assert.equal(house.instance.material, wall);
    assert.equal(app.root.findByName('AnimeGround').enabled, false);
    assert.equal(lawn.instance.visible && hedge.instance.visible, true);
    assert.equal(chunks(detail), 0);
    assert.equal(chunks(wall), 0, 'the shared material is never edited');
  }
  facades.destroy(); ground.destroy(); base.destroy(); streamed.destroy();
  assert.equal(app.root.findByName('AnimeGround'), null);
  assert.ok(isGlassMaterial('campus-material-glass:#548d99') && !isGlassMaterial('campus-material-wall:#ddd6c4') && !isGlassMaterial(undefined));
});

test('a building that streams in takes the new look in the same frame, also when another one leaves', async t => {
  const { createImageBitmap } = globalThis;
  t.after(() => { globalThis.createImageBitmap = createImageBitmap; });
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4 });
  const parent = new pc.Entity('campus'), base = new pc.Entity('CampusBase'), sun = new pc.Entity('Sun'), camera = new pc.Entity('Camera');
  app.root.addChild(parent); app.root.addChild(sun); app.root.addChild(camera); parent.addChild(base);
  sun.addComponent('light', { type: 'directional' }); camera.addComponent('camera');
  const stream = id => {
    const chunk = new pc.Entity(id), layer = new pc.Entity(`${id}_NEAR`), at = [CANAL_FRAME.center.x, 4, -CANAL_FRAME.center.z], glass = paint('campus-material-glass:#548d99');
    const pane = box('pane', glass, at, [1, 2, 1]), tree = box('central_lawn_planting_0', paint('leaf'), at, [1, 1, 1]);
    layer.addChild(pane.entity); layer.addChild(tree.entity); chunk.addChild(layer); parent.addChild(chunk);
    return { chunk, glass, tree: tree.entity.render };
  };
  const first = stream('RC_1_1');
  const { scope, buffers } = app.graphicsDevice;
  const made = () => [scope.resolve('uAcClouds').value ? 1 : 0, scope.resolve('uAcPlan').value ? 1 : 0, buffers.size, app.root.children.length];
  let open = false, look = null;
  const before = made();
  createAnimeCanal({
    app, chunkRenderer: { base, parent }, camera, lightEntity: sun,
    environment: {
      copyVisualLightingState: out => Object.assign(out, { sunColor: [1, .95, .85], sunEuler: [48, 35, 0], ambientColor: [.5, .55, .6], sunIntensity: 1.2, shadowIntensity: .5, exposure: 1 }),
      copyVisualAtmosphereState: out => Object.assign(out, { clearColor: [.5, .7, .9], fogColor: [.7, .8, .9], fogType: 'none', fogStart: 0, fogEnd: 900, rainIntensity: 0, snowIntensity: 0, cloudCover: 0 })
    },
    mayStart: () => open, getPlayerPosition: () => CANAL_FRAME.center, getGraphicsTier: () => 'very_low', fetchImpl: async () => ({ ok: true, blob: async () => null })
  }).then(value => { look = value; });
  const frame = () => app.fire('update', .016), settle = () => new Promise(resolve => setImmediate(resolve)), dressed = ({ glass, tree }) => [chunks(glass) > 0, tree.layers.length === 0];
  for (let i = 0; i < 3; i++) { await settle(); frame(); }
  await settle();
  assert.equal(look, null);
  assert.deepEqual(made(), before, 'only downloads until today\'s campus has drawn');
  open = true; frame(); await settle();
  assert.ok(made().every((count, i) => count > before[i]), `${before} -> ${made()}`);
  frame();
  assert.deepEqual(dressed(first), [true, true]);
  first.chunk.destroy();
  const second = stream('RC_2_1');   // as many chunks and layers as before
  frame();
  assert.deepEqual(dressed(second), [true, true]);
  look.setEnabled(false);
  assert.deepEqual(dressed(second), [false, false], 'today is back');
  look.setEnabled(true); frame();
  assert.deepEqual(dressed(second), [true, true]);
  look.destroy();
  assert.deepEqual(dressed(second), [false, false]);
  for (const entity of [parent, sun, camera]) entity.destroy();
});

test('WebGL2 and WebGPU shaders use the same inputs and helpers, on chunks the pinned engine has', async () => {
  const [plant, ground, facade, sky, water, pond, town, building] = await Promise.all(['plant-shader', 'ground-shader', 'facade-shader', 'sky-shader', 'water-shader', 'pond-shader', 'town-shader', 'building-shader'].map(load));
  const chunked = { leaf: plant.LEAF_CHUNKS, lamp: plant.LAMP_CHUNKS, tuft: plant.TUFT_CHUNKS, ground: ground.GROUND_CHUNKS, facade: facade.FACADE_CHUNKS, land: town.LAND_CHUNKS, houses: town.HOUSE_CHUNKS, buildings: building.BUILDING_CHUNKS };
  const whole = {
    sky: [sky.SKY_VERTEX_GLSL + sky.SKY_FRAGMENT_GLSL, sky.SKY_VERTEX_WGSL + sky.SKY_FRAGMENT_WGSL],
    water: [water.WATER_VERTEX_GLSL + water.WATER_FRAGMENT_GLSL, water.WATER_VERTEX_WGSL + water.WATER_FRAGMENT_WGSL],
    pond: [pond.POND_VERTEX_GLSL + pond.POND_FRAGMENT_GLSL, pond.POND_VERTEX_WGSL + pond.POND_FRAGMENT_WGSL],
    ...Object.fromEntries(Object.entries(chunked).map(([name, { glsl, wgsl }]) => [name, [Object.values(glsl).join('\n'), Object.values(wgsl).join('\n')]]))
  };
  const names = (text, pattern) => [...new Set([...text.replace(/\/\/.*$/gm, '').matchAll(pattern)].map(match => match[1].replace(/Sampler$/, '')))].sort();
  for (const [name, [glsl, wgsl]] of Object.entries(whole)) {
    assert.deepEqual(names(wgsl, /\b(uAc\w+)/g), names(glsl, /\b(uAc\w+)/g), `${name} inputs`);
    const helpers = names(wgsl, /\b(ac[A-Z]\w*)\s*\(/g);
    for (const helper of names(glsl, /\b(ac[A-Z]\w*)\s*\(/g)) assert.ok(helpers.includes(helper), `${name}: ${helper} in WGSL`);
    for (const language of [glsl, wgsl]) assert.equal((language.match(/[({[]/g) ?? []).length, (language.match(/[)}\]]/g) ?? []).length, `${name} brackets`);
  }
  const engine = readFileSync(new URL('../vendor/playcanvas/2.22.4/playcanvas.min.mjs', import.meta.url), 'utf8');
  for (const [name, { glsl, wgsl }] of Object.entries(chunked)) for (const chunk of new Set([...Object.keys(glsl), ...Object.keys(wgsl)]))
    assert.ok((engine.match(new RegExp(`\\b${chunk}\\b`, 'g')) ?? []).length >= 2, `${name}: the engine no longer has ${chunk}`);
});
