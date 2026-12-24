import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { startAnswer } from '../src/anime-canal/policy.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { finish, NEXT_FRAME, runBeside } from '../src/anime-canal/steps.js';

const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ startAnimeCanal, worldOpened }, { fetchAnimeCanalPictures }, { createAnimeCanal }, { CANAL_FRAME }, { installLift }] = await Promise.all(['start', 'textures', 'runtime', 'pool-frame', 'lift-shader'].map(load));

const settle = () => new Promise(resolve => setImmediate(resolve));
const loadingScreen = () => ({ essentialReady: false, renderReady: false, finished: false, failed: false, cancelled: false, elapsedMs: 900 });
const listeners = target => ['update', 'destroy'].map(name => target._callbacks?.get?.(name)?.length ?? 0);

test('nothing the look costs can count towards the minute the world has for its first picture', async () => {
  const loading = loadingScreen();
  assert.equal(startAnswer(undefined), 'go', 'a page without a loading screen');
  for (const elapsedMs of [900, 4_000, 9_999, 55_000]) for (const essentialReady of [false, true]) for (const renderReady of [false, true])
    assert.equal(startAnswer({ ...loading, elapsedMs, essentialReady, renderReady }), 'wait', 'the first complete picture is not there yet');
  assert.equal(startAnswer({ ...loading, elapsedMs: 59_000, finished: true }), 'go');
  assert.equal(startAnswer({ ...loading, failed: true }), 'never');
  assert.equal(startAnswer({ ...loading, cancelled: true }), 'never');
});

test('the look waits for the open world, and stops waiting when that world fails, is left or is torn down', async () => {
  const visit = async change => {
    const page = new pc.EventHandler(), loading = loadingScreen(), stop = new AbortController();
    let answer = 'waiting', wanted = true;
    worldOpened({ app: page, loading: () => loading, wanted: () => wanted, signal: stop.signal }).then(value => { answer = value; });
    for (let i = 0; i < 5; i++) { loading.essentialReady = i > 1; page.fire('update'); }
    await settle();
    assert.equal(answer, 'waiting');
    change({ page, loading, stop, want: value => { wanted = value; } });
    page.fire('update'); await settle();
    return [answer, page];
  };
  for (const [change, expected] of [
    [({ loading }) => { loading.finished = true; }, true],
    [({ loading }) => { loading.failed = true; }, false],
    [({ loading }) => { loading.cancelled = true; }, false],
    [({ page }) => { page.fire('destroy'); }, false],
    [({ stop }) => { stop.abort(); }, false]
  ]) {
    const [answer, page] = await visit(change);
    assert.equal(answer, expected);
    assert.deepEqual(listeners(page), [0, 0], 'nothing goes on listening');
  }
  assert.equal((await visit(({ loading, want }) => { loading.finished = true; want(false); }))[0], 'waiting', 'switched off, or on a tier that shall not have it');
});

test('before the world is open not even the code of the look is downloaded', async t => {
  t.after(() => { delete globalThis.__INHAGAME_ANIME_CANAL__; });
  const visit = async change => {
    const page = new pc.EventHandler(), loading = loadingScreen(), asked = [];
    const started = startAnimeCanal({
      app: page, graphics: { tier: 'low' }, player: null, params: new URLSearchParams(), loading: () => loading,
      load: async () => { asked.push('code'); return { createAnimeCanal: async ({ tiers }) => { asked.push(tiers.length); return { setEnabled() {}, status: () => ({ running: true }) }; } }; }
    });
    const handle = globalThis.__INHAGAME_ANIME_CANAL__;
    for (let i = 0; i < 4; i++) { page.fire('update'); await settle(); }
    assert.deepEqual([asked, handle.status().running, handle.status().stage], [[], false, 'waiting for the world']);
    Object.assign(loading, change);
    page.fire('update');
    return [await started, asked, handle.status()];
  };
  const [look, asked, status] = await visit({ finished: true });
  assert.ok(look);
  assert.deepEqual([asked, status.running, status.stage], [['code', 5], true, 'made']);
  assert.deepEqual((await visit({ failed: true })).slice(0, 2), [null, []]);
});

test('a job takes a small part of each frame, rests when it is told to, and cleans up whatever happens', async () => {
  const time = { now: () => at }, page = new pc.EventHandler();
  let at = 0, steps = 0, closed = 0;
  const job = function* (count, cost, each = () => undefined) {
    try { for (let i = 0; i < count; i++) { at += cost; steps++; yield each(i); } return 'made'; } finally { closed++; }
  };
  const frame = async wait => { at += wait; const before = steps; page.fire('update'); await settle(); return steps - before; };
  const run = (work, options) => { steps = closed = 0; const spent = {}, result = { answer: 'pending', spent }; runBeside(page, work, { clock: time, spent, ...options }).then(value => { result.answer = value; }, error => { result.answer = error.message; }); return result; };

  const quick = run(job(40, 3));
  assert.equal(await frame(16), 3, 'eight milliseconds at sixty frames a second');
  assert.equal(await frame(60), 10, 'four tenths of a slow frame, what the job took of it included');
  assert.equal(await frame(2000), 16, 'never more than forty-eight milliseconds');
  while (quick.answer === 'pending') await frame(2000);
  assert.deepEqual([quick.answer, steps, closed, quick.spent.longestStepMs], ['made', 40, 1, 3]);
  assert.ok(quick.spent.longestFrameMs <= 51 && quick.spent.totalMs === 120, JSON.stringify(quick.spent));

  let go = false;
  const resting = run(job(3, 1, () => NEXT_FRAME), { mayGo: () => go });
  assert.deepEqual([await frame(16), await frame(16)], [0, 0]);
  go = true;
  assert.deepEqual([await frame(16), await frame(16), await frame(16), await frame(16)], [1, 1, 1, 0], 'one step for each frame');
  assert.equal(resting.answer, 'made');

  const broken = run(job(9, 30, i => { if (i === 1) throw new Error('no memory'); }));
  await frame(200);
  assert.deepEqual([broken.answer, closed], ['no memory', 1]);

  const left = run(job(90, 30));
  await frame(50); page.fire('destroy'); await settle();
  assert.deepEqual([left.answer, closed], [null, 1]);
  assert.deepEqual(listeners(page), [0, 0]);
  assert.equal(await frame(50), 0);
  assert.equal(finish(job(5, 1)), 'made');
});

/** Pictures the fake browser below has decoded and not yet closed. */
function fakePictures(t, broken = null) {
  const { createImageBitmap } = globalThis, open = new Set();
  t.after(() => { globalThis.createImageBitmap = createImageBitmap; });
  globalThis.createImageBitmap = async () => { const picture = { width: 4, height: 4, close() { open.delete(picture); } }; open.add(picture); return picture; };
  return { open, fetchImpl: async url => ({ ok: !broken || !url.includes(broken), status: 404, blob: async () => null }) };
}

test('a clear day has fog that begins beyond the world, so nothing is built again when the haze of the look comes', () => {
  const page = Object.assign(new pc.EventHandler(), { scene: { fog: { type: pc.FOG_NONE, start: 1, end: 1000 } } }), { fog } = page.scene;
  installLift(app.graphicsDevice, page);
  page.fire('prerender');
  assert.deepEqual([fog.type, fog.start > 700, fog.end > fog.start], [pc.FOG_LINEAR, true, true], 'farther than any camera sees');
  Object.assign(fog, { type: pc.FOG_LINEAR, start: 30, end: 300 });
  page.fire('prerender');
  assert.deepEqual([fog.start, fog.end], [30, 300], 'the fog of the weather stays');
  Object.assign(fog, { type: pc.FOG_NONE, start: 30, end: 300 });
  page.fire('prerender');
  assert.ok(fog.start > 700);
});

test('when one picture cannot be loaded, the memory of the others is given back', async t => {
  const { open, fetchImpl } = fakePictures(t, 'paint');
  await assert.rejects(fetchAnimeCanalPictures({ fetchImpl }), /paint\.webp: HTTP 404/);
  assert.equal(open.size, 0);
});

/** A campus with its ground, its sun and one of its trees, and what a test wants to know about it. */
function smallCampus(t) {
  const { open, fetchImpl } = fakePictures(t), { buffers, textures } = app.graphicsDevice;
  const campus = new pc.Entity('campus'), base = new pc.Entity('CampusBase'), sun = new pc.Entity('Sun'), camera = new pc.Entity('Camera');
  for (const entity of [campus, sun, camera]) app.root.addChild(entity);
  campus.addChild(base); sun.addComponent('light', { type: 'directional' }); camera.addComponent('camera');
  t.after(() => { for (const entity of [campus, sun, camera]) entity.destroy(); });
  const oldTree = new pc.Entity('central_lawn_planting_0'), chunk = new pc.Entity('RC_0_0'), layer = new pc.Entity('RC_0_0_NEAR');
  oldTree.addComponent('render', { type: 'asset', meshInstances: [new pc.MeshInstance(pc.Mesh.fromGeometry(app.graphicsDevice, new pc.BoxGeometry()), new pc.StandardMaterial())] });
  layer.addChild(oldTree); chunk.addChild(layer); campus.addChild(chunk);
  const world = {
    app, chunkRenderer: { base, parent: campus }, camera, lightEntity: sun, fetchImpl, getPlayerPosition: () => CANAL_FRAME.center, getGraphicsTier: () => 'very_low',
    environment: {
      copyVisualLightingState: out => Object.assign(out, { sunColor: [1, .95, .85], sunEuler: [48, 35, 0], ambientColor: [.5, .55, .6], sunIntensity: 1.2, shadowIntensity: .5, exposure: 1 }),
      copyVisualAtmosphereState: out => Object.assign(out, { clearColor: [.5, .7, .9], fogColor: [.7, .8, .9], fogType: 'none', fogStart: 0, fogEnd: 900, rainIntensity: 0, snowIntensity: 0, cloudCover: 0 })
    }
  };
  const count = () => [buffers.size, textures.size ?? textures.length, app.root.children.length, open.size], before = count();
  const own = () => [...app.root.children, ...app.root.findByName('AnimeCampus')?.children ?? []].filter(({ name }) => /^Anime/.test(name) && name !== 'AnimeCampus');
  const parts = () => own().filter(({ name, enabled }) => enabled && name !== 'AnimeCanalSky').length;
  const frame = async () => { app.fire('update', .016); await settle(); };
  return { campus, oldTree, world, count, before, own, parts, frame };
}

test('the look comes in one part per frame, and can be stopped at any moment without leaving anything behind', async t => {
  const { scope } = app.graphicsDevice, { campus, oldTree, world, count, before, own, parts, frame } = smallCampus(t);

  // Torn down while it is being made: after its first steps, in the middle, and shortly before the end.
  for (const frames of [1, 12, 40, 80]) {
    let answer = 'pending';
    createAnimeCanal(world).then(value => { answer = value; });
    await settle();
    for (let i = 0; i < frames && answer === 'pending'; i++) await frame();
    if (answer === 'pending') app.fire('destroy', app); else answer.destroy();
    await settle();
    assert.deepEqual(count(), before, `after ${frames} frames`);
  }

  let look = null, indoors = true;
  const spent = {};
  createAnimeCanal({ ...world, spent, isOutdoors: () => !indoors }).then(value => { look = value; });
  while (!look) { await frame(); assert.equal(parts(), 0, 'nothing shows while it is being made'); }
  assert.ok(spent.steps > 200 && spent.frames > 3, JSON.stringify(spent));
  for (let i = 0; i < 3; i++) await frame();
  assert.equal(parts(), 0, 'no part enters while nobody can see the campus');
  indoors = false;
  const enter = async frames => { let last = parts(); for (let i = 0; i < frames; i++) { await frame(); const now = parts(); assert.ok(now - last <= 2, `${last} -> ${now}`); last = now; } };
  await enter(6);
  assert.ok(parts() > 2 && !look.status().running && oldTree.render.layers.length === 0, 'half of it is there');
  look.setEnabled(false);
  assert.equal(look.status().station.active, false, 'station exterior follows the old-look restore');
  assert.deepEqual([parts(), look.status().running, oldTree.render.layers.length > 0], [0, false, true], 'today again, at once');
  look.setEnabled(true);
  await enter(20);
  assert.equal(look.status().running, true);
  assert.deepEqual(look.status().station, {active:true,triangles:698,drawCalls:10,closed:true,navigation:false,provisional:true});
  assert.equal(oldTree.render.layers.length, 0);
  // Into a room, which the game puts where the campus was, and out again.
  const all = parts();
  indoors = true; campus.enabled = false;
  await frame();
  assert.deepEqual([own().filter(({ enabled }) => enabled).length, look.status().running], [0, true], 'nothing of the campus stands in a room');
  assert.equal(look.status().station.active,false);
  indoors = false; campus.enabled = true;
  await frame();
  assert.equal(parts(), all, 'and all of it is back at once');
  assert.equal(look.status().station.active,true);
  look.destroy();
  assert.deepEqual(count(), before);
  assert.ok(oldTree.render.layers.length > 0);
  assert.ok(scope.resolve('uAcPlan'));
});

test('whatever goes wrong, the whole look is given up, today\'s campus is there in the same frame, and the game goes on', async t => {
  const { oldTree, world, count, before, own, parts, frame } = smallCampus(t), warned = t.mock.method(console, 'warn', () => {}), { environment } = world;
  let trouble = false;
  const fails = work => (...given) => { if (trouble) throw new Error('no memory'); return work(...given); };
  const parts12 = async more => { let look = null; createAnimeCanal({ ...world, ...more }).then(value => { look = value; }); while (!look) await frame(); return look; };
  const today = look => {
    const { failed, running, entered } = look.status();
    assert.deepEqual([failed, running, entered, own().length, oldTree.render.layers.length > 0, warned.mock.callCount() > 0], ['no memory', false, 0, 0, true, true]);
    assert.deepEqual(count(), before, 'and its memory is free again');
  };
  // While its parts are coming: the last one, which hands the game other maps, cannot.
  const maps = { get: () => ({ minimap: null, fullMap: null, source: createMiniMapDataSource(), guide: {} }), set: fails(() => {}) }, documentLike = globalThis.document;
  t.after(() => { globalThis.document = documentLike; });
  globalThis.document = { head: { appendChild() {} }, createElement: tag => tag === "canvas" ? documentLike.createElement(tag) : ({ remove() {} }), getElementById: () => null };
  const first = await parts12({ screenMaps: maps });
  for (let i = 0; i < 11; i++) await frame();
  assert.ok(parts() > 8 && first.status().entered === 11 && !oldTree.render.layers.length);
  trouble = true; await frame(); trouble = false;
  today(first);
  for (let i = 0; i < 3; i++) await frame();
  first.setEnabled(true); await frame(); first.destroy();
  today(first);

  // Long after it has come: a frame in which the light cannot be worked out.
  const second = await parts12({ environment: { ...environment, copyVisualLightingState: fails(environment.copyVisualLightingState) } });
  for (let i = 0; i < 20; i++) await frame();
  assert.ok(second.status().running && parts() > 8);
  trouble = true; await frame(); trouble = false;
  today(second);
  await frame();
  today(second);
});

test('a visit in which the engine could not be prepared for hills keeps today\'s campus', async t => {
  t.after(() => { delete globalThis.__INHAGAME_ANIME_CANAL__; });
  const page = new pc.EventHandler(), asked = [];
  assert.equal(await startAnimeCanal({ app: page, graphics: { tier: 'low' }, player: null, params: new URLSearchParams(), prepared: false, loading: () => ({ ...loadingScreen(), finished: true }), load: async () => { asked.push('code'); } }), null);
  assert.deepEqual([asked, listeners(page), globalThis.__INHAGAME_ANIME_CANAL__.status().stage], [[], [0, 0], 'not prepared in time']);
});

test('a partial layer setter failure restores the saved layer even after the engine mutation', async t => {
  const { oldTree, world, count, before, own, frame } = smallCampus(t);
  const warned = t.mock.method(console, 'warn', () => {});
  const render = oldTree.render, original = [...render.layers];
  let owner = render, descriptor;
  while (owner && !(descriptor = Object.getOwnPropertyDescriptor(owner, 'layers'))) owner = Object.getPrototypeOf(owner);
  let look = null, armed = false, triggered = false;
  Object.defineProperty(render, 'layers', {
    configurable: true, get() { return descriptor.get.call(this); },
    set(next) {
      descriptor.set.call(this, next);
      if (armed && !next.length && !triggered) { triggered = true; throw Error('partial layer setter'); }
    }
  });
  t.after(() => delete render.layers);
  createAnimeCanal(world).then(value => { look = value; });
  while (!look) await frame();
  armed = true;
  for (let i = 0; i < 12 && !triggered; i++) await frame();
  assert.equal(triggered, true);
  assert.equal(look.status().failed, 'partial layer setter');
  assert.deepEqual(render.layers, original);
  assert.deepEqual(count(), before);
  assert.equal(own().length, 0);
  assert.ok(warned.mock.callCount() > 0);
});

test('a partly failing lighting provider restores last complete scene and fog state', async t => {
  const { world, frame } = smallCampus(t), warned = t.mock.method(console, 'warn', () => {});
  const { environment } = world;
  let fault = false;
  world.environment = {
    ...environment,
    copyVisualLightingState(out) {
      environment.copyVisualLightingState(out);
      if (fault) { out.exposure = 900; out.sunColor[0] = 900; throw Error('lighting state unavailable'); }
    }
  };
  let look = null;
  createAnimeCanal(world).then(value => { look = value; });
  while (!look) await frame();
  for (let i = 0; i < 20; i++) await frame();
  assert.ok(look.status().running);
  fault = true; await frame(); fault = false;
  assert.equal(look.status().failed, 'lighting state unavailable');
  assert.equal(app.scene.exposure, 1);
  assert.equal(app.scene.fog.type, 'none');
  assert.equal(app.scene.fog.start, 0);
  assert.equal(app.scene.fog.end, 900);
  const sun = world.lightEntity.light;
  assert.ok(Math.abs(sun.color.r - 1) < 1e-6 && Math.abs(sun.color.g - .95) < 1e-6 && Math.abs(sun.intensity - 1.2) < 1e-6);
  assert.ok(warned.mock.callCount() > 0);
});

test('a visit whose look loading fails retires the preparation', async t => {
  t.after(() => { delete globalThis.__INHAGAME_ANIME_CANAL__; });
  const page = new pc.EventHandler(), retired = [];
  const pending = startAnimeCanal({ app: page, graphics: { tier: 'low' }, player: null, params: new URLSearchParams(), loading: () => ({ ...loadingScreen(), finished: true }), retirePreparation: () => retired.push('retired'), load: async () => { throw Error('load failed'); } });
  page.fire('update');
  await assert.rejects(pending, /load failed/);
  assert.deepEqual(retired, ['retired']);
  assert.equal(globalThis.__INHAGAME_ANIME_CANAL__.status().stage, 'failed');
});
