import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { campusModules } from '../scripts/campus-boot-assets.mjs';
import { nullApp } from './helpers/anime-canal-app.mjs';

// Tells when entering the world becomes slow again. A clock would answer differently on every
// machine, so nothing here is timed: what a visit has to fetch, to compute and to draw before the
// visitor can walk is counted, and the same commit gives the same counts everywhere.
//
// Over a budget? Something new stands in the way of every visitor. Look at the names in the
// message first: work done twice, or for the whole campus where a few metres would do, can be
// made smaller. If the entry has to do more, measure it (the pull request "perf(world): 첫 진입
// 시간 줄이기" tells how) and raise the number in the same change, with the measured times.
const BUDGET = Object.freeze({
  pictures: 12,                       // drawn behind the loading screen before the look is made; 8 when this was written
  files: 740, kilobytes: 2260,        // fetched before the world begins; 672 and 2056
  campus: 30, look: 390               // million blocks of code run to make them; 25 and 326
});

const world = fileURLToPath(new URL('../', import.meta.url)), ENGINE = 'vendor/playcanvas/2.22.4/playcanvas.min.mjs';
const load = name => import(new URL(`../${name}`, import.meta.url).href);
const nextTurn = () => new Promise(resolve => setImmediate(resolve));

/** Runs `work` and counts how often V8 enters a block of the world's own code: in all, in millions, and the functions with the most. */
async function counted(work) {
  const session = new Session(), counts = new Map();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
  const value = await work();
  const { result } = await session.post('Profiler.takePreciseCoverage');
  await session.post('Profiler.stopPreciseCoverage');
  session.disconnect();
  let total = 0;
  for (const { url, functions } of result) {
    const file = /\/apps\/world\/((?:src|npc-factory|data)\/.+)$/.exec(url)?.[1];
    if (file) for (const { functionName, ranges } of functions) {
      const times = ranges.reduce((sum, { count }) => sum + count, 0), name = `${functionName || '(unnamed)'} in ${file}`;
      total += times; counts.set(name, (counts.get(name) ?? 0) + times);
    }
  }
  const most = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, times]) => `${(times / 1e6).toFixed(1)} ${name}`);
  return { value, millions: total / 1e6, most };
}

const { pc, app } = await nullApp();
const PLACE = { x: 0, y: 0, z: -98 };                       // where a visit begins, before the main gate
const weather = { getRainIntensity: () => 0, getArtificialLightFactor: () => 0, getSnowAccumulation: () => 0, getGraphicsTier: () => 'low' };
const entity = (name, component, data) => { const made = new pc.Entity(name); if (component) made.addComponent(component, data); app.root.addChild(made); return made; };

test('before the world begins a visitor fetches no more than today', () => {
  const read = path => readFileSync(world + path.replace(/^\//, ''), 'utf8'), scripts = campusModules(read('campus/index.html'), read);
  const files = scripts.flat().map(name => name === 'playcanvas' ? ENGINE : name.replace(/^\/|\?.*$/g, ''));
  assert.ok(files.includes('src/main.js') && files.includes(ENGINE), 'the page still begins with the world and its engine');
  const sizes = files.map(file => [file, brotliCompressSync(readFileSync(world + file), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length / 1024]).sort((a, b) => b[1] - a[1]);
  const kilobytes = sizes.reduce((sum, [, size]) => sum + size, 0), largest = sizes.slice(0, 8).map(([file, size]) => `${Math.round(size)} ${file}`).join(', ');
  const text = `${files.length} files, ${Math.round(kilobytes)} KB; the largest: ${largest}`;
  console.log(`before the world begins: ${text}`);
  assert.ok(files.length > BUDGET.files / 2, `the imports are still found: ${text}`);
  assert.ok(files.length <= BUDGET.files && kilobytes <= BUDGET.kilobytes, `Everybody waits for more files now. What only some visitors need can be imported when they ask for it. ${text}`);
});

test('the campus, its ways and the new look are made with no more work than today', async t => {
  t.mock.method(console, 'info', () => {});
  const { createImageBitmap } = globalThis;
  t.after(() => { globalThis.createImageBitmap = createImageBitmap; });
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
  const campus = entity('campus'), sun = entity('Sun', 'light', { type: 'directional' }), camera = entity('Camera', 'camera');
  t.after(() => { for (const one of [campus, sun, camera]) one.destroy(); });
  // Nothing of this has run in this process before, so what the modules do while they load counts, too.
  const made = await counted(async () => {
    const [{ RenderChunkRegistry }, { CampusChunkRenderer }, { RenderChunkStreaming }, { createCampusNavigation }] = await Promise.all(
      ['render-chunk-registry', 'campus-chunk-renderer', 'render-chunk-streaming', 'navigation/campus-navigation'].map(name => load(`src/${name}.js`)));
    const registry = new RenderChunkRegistry(), chunkRenderer = new CampusChunkRenderer(app, campus, registry, { redrawn: true, ...weather });
    new RenderChunkStreaming(registry, chunkRenderer).update(1, PLACE);
    createCampusNavigation();
    return { registry, chunkRenderer };
  });
  const look = await counted(async () => {
    const [{ installLift }, { createAnimeCanal }] = await Promise.all(['lift-shader', 'runtime'].map(name => load(`src/anime-canal/${name}.js`)));
    installLift(app.graphicsDevice, app);
    let answer = null;
    createAnimeCanal({
      app, ...made.value, camera, lightEntity: sun, covered: () => true, getGraphicsTier: () => 'low', getPlayerPosition: () => PLACE, setPlayerPosition() {},
      screenMaps: { get: () => ({}), set() {} }, fetchImpl: async () => ({ ok: true, blob: async () => null }),
      environment: {
        copyVisualLightingState: out => Object.assign(out, { sunColor: [1, .95, .85], sunEuler: [48, 35, 0], ambientColor: [.5, .55, .6], sunIntensity: 1.2, shadowIntensity: .5, exposure: 1 }),
        copyVisualAtmosphereState: out => Object.assign(out, { clearColor: [.5, .7, .9], fogColor: [.7, .8, .9], fogType: 'none', fogStart: 0, fogEnd: 900, rainIntensity: 0, snowIntensity: 0, cloudCover: 0 })
      }
    }).then(value => { answer = { value }; }, error => { answer = { error }; });
    while (!answer) { app.fire('update', .016); await nextTurn(); }
    if (answer.error) throw answer.error;
    return answer.value;
  });
  assert.ok(look.value, 'the look was made');
  look.value.destroy();
  for (const [name, { millions, most }] of Object.entries({ campus: made, look })) {
    const text = `${millions.toFixed(1)} million blocks of code for the ${name}; the most in: ${most.join(', ')}`;
    console.log(text);
    assert.ok(millions > BUDGET[name] / 4, `the count still sees the work: ${text}`);
    assert.ok(millions <= BUDGET[name], `A slow phone computes all of it before the visitor may begin. ${text}`);
  }
});

test('the loading screen waits for the pictures it needs, and nothing is drawn behind it meanwhile', async t => {
  const [{ RenderChunkRegistry }, { CampusChunkRenderer }, { RenderChunkStreaming }, { createGraphicsPresetController }, { readViewDistance }, { createWorldRenderGate, prepareWorldInitialScene }, { waitForWorldRender }] = await Promise.all(
    ['render-chunk-registry', 'campus-chunk-renderer', 'render-chunk-streaming', 'graphics-presets', 'view-distance', 'boot/world-boot-bindings', 'lobby/lobby-loading'].map(name => load(`src/${name}.js`)));
  t.mock.method(console, 'info', () => {});
  globalThis.requestAnimationFrame ??= () => 0;             // the engine asks for its next frame; here the test gives it
  // As main.js does it: the campus, the quality of this device, the saved view distance, the frame loop, the first scene, the wait.
  const campus = entity('campus'), sun = entity('Sun', 'light', { type: 'directional' }), registry = new RenderChunkRegistry(), player = { getLocalPosition: () => PLACE };
  const streaming = new RenderChunkStreaming(registry, new CampusChunkRenderer(app, campus, registry, { redrawn: true, ...weather }));
  const graphics = createGraphicsPresetController({ app, device: app.graphicsDevice, light: sun.light, viewport: { width: 390, height: 844, dpr: 3, mobile: true, maxTextureSize: 4096 } });
  streaming.setPolicy(graphics.visualPolicy(readViewDistance(null)));
  const follow = dt => streaming.update(dt, player.getLocalPosition());
  let frames = 0, pictures = 0, drawnAtCall = null, answer = null, entered = false, shown = [];
  const count = () => { pictures++; };
  app.on('update', follow); app.on('postrender', count);
  t.after(() => { app.off('update', follow); app.off('postrender', count); graphics.destroy(); for (const one of [campus, sun]) one.destroy(); delete app.graphicsDevice.wgpu; });
  const frame = async () => { app.tick(1 + ++frames * 16); await nextTurn(); for (const next of shown.splice(0)) next(); await nextTurn(); };
  for (let i = 0; i < 3; i++) await frame();                // requests are answered while the world already turns
  prepareWorldInitialScene({ streaming, player, minimapReady() {}, minimap: () => null, previews: {}, lobbyWorld: { active: true, update() {} }, places: { update() {} } });
  app.graphicsDevice.wgpu = { queue: { onSubmittedWorkDone: () => { drawnAtCall = pictures; const asked = frames; return new Promise(resolve => { answer = () => { if (frames - asked >= 120) resolve(); }; }); } } };
  const opened = waitForWorldRender({
    ...createWorldRenderGate({ character: { ready: Promise.resolve() }, isRequiredCharacterUnavailable: () => false, lobbyWorld: { active: true, update() {} }, recovery: () => null, app, streaming, player }),
    requestFrame: next => shown.push(next)
  }).then(result => { entered = true; return result; });
  while (!entered && frames < 400) { await frame(); answer?.(); }
  assert.deepEqual(await opened, { renderedFrames: 3 });
  const text = `${pictures} pictures: ${drawnAtCall} until the campus was there, ${pictures - drawnAtCall} while the graphics queue (120 frames long here) was waited for`;
  console.log(`behind the loading screen: ${text}`);
  assert.ok(streaming.getMetrics().chunkBuilds > 5, 'the campus around the gate is there');
  assert.ok(pictures <= BUDGET.pictures, `A phone draws every one of them before the visitor may begin. ${text}`);
});
