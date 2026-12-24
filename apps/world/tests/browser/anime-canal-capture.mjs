// Before/after pictures and checks of the central canal anime look.
//
//   node apps/world/tests/browser/anime-canal-capture.mjs --out <folder>
//     [--screens pc,land,port] [--views canal,side,lawn,jungseok] [--times day,sunset,night] [--webgpu]
//
// Needs `npm ci` in this folder. Every picture uses the same camera with the look
// off and on. Draw calls and triangles come from the browser's own WebGL calls.
// The software renderer of a build machine says nothing about the speed of a phone.
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const option = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? fallback : process.argv[at + 1]; };
const list = (name, all) => option(name, all.join()).split(',').filter(item => all.includes(item));
if (!process.argv.includes('--webgpu')) process.env.WORLD_SMOKE_DISABLE_WEBGPU ??= '1';
process.env.WORLD_SMOKE_TIMEOUT_MS ??= '240000';
const { startSmoke } = await import('./harness.mjs');

const SCREENS = {
  pc: { viewport: { width: 1280, height: 720 }, contextOptions: { deviceScaleFactor: 1 } },
  land: { viewport: { width: 891, height: 411 }, contextOptions: { deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } },
  port: { viewport: { width: 390, height: 844 }, contextOptions: { deviceScaleFactor: 3, isMobile: true, hasTouch: true } }
};
// Campus coordinates: above the canal, the path beside it, inside the lawn, the long view to Jeongseok.
const VIEWS = {
  canal: { from: [48.014, 3.5, -7.331], to: [17, .3, -55] },
  side: { from: [26.8, 2, -33.6], to: [46.5, 3, -3] },
  lawn: { from: [8, 2.2, -33], to: [47, 3.6, -8] },
  jungseok: { from: [36.2, 2.6, -33.5], to: [-21, 6.4, -6] }
};
const TIERS = ['very_low', 'low', 'medium', 'high', 'ultra'];
const DOWNLOAD_GOAL = 2 * 1024 * 1024;

/** Runs inside the page: fixed camera, hidden people, counted WebGL calls. */
function install() {
  const { app, player, graphics, registry, streaming } = window.__INHAGAME_P0__, environment = window.__INHAGAME_ENVIRONMENT__;
  Object.defineProperty(app, 'autoRender', { configurable: true, get: () => false, set() {} });
  const camera = app.root.findByName('Camera'), gl = app.graphicsDevice.gl, stats = { on: false, draws: 0, triangles: 0 };
  const moves = ['setPosition', 'setLocalPosition', 'setRotation', 'setLocalRotation', 'setEulerAngles', 'setLocalEulerAngles', 'lookAt', 'translate', 'translateLocal', 'rotate', 'rotateLocal'];
  if (gl) for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = gl[name].bind(gl), elements = name.startsWith('drawElements'), instanced = name.endsWith('Instanced');
    gl[name] = (...a) => {
      if (stats.on) {
        const count = elements ? a[1] : a[2], copies = instanced ? (elements ? a[4] : a[3]) : 1;
        stats.draws++;
        stats.triangles += (a[0] === gl.TRIANGLES ? count / 3 : a[0] === gl.TRIANGLE_STRIP ? count - 2 : 0) * copies;
      }
      return draw(...a);
    };
  }
  const people = entity => entity.name === 'Player' || /^(inkyung_duck_|NPC_)|CampusShuttle/.test(entity.name ?? '');
  const frame = () => new Promise(done => { app.once('postrender', done); app.renderNextFrame = true; });
  window.__canalQa = async ({ from, to, time, tier, look }) => {
    if (tier && graphics.tier !== tier) graphics.setPreference(tier);
    if (look !== undefined) window.__INHAGAME_ANIME_CANAL__.setEnabled(look);
    environment.setTimeOfDay(time, { immediate: true });
    environment.setWeather('clear', { immediate: true });
    player.setLocalPosition(from[0], 1.1, from[2]);
    for (let i = 0; i < registry.chunks.length + 24; i++) streaming.update(.3, { x: from[0], y: 0, z: from[2] });
    for (const name of moves) delete camera[name];
    camera.setPosition(from[0], from[1], -from[2]); camera.lookAt(to[0], to[1], -to[2]); camera.camera.fov = 62;
    for (const name of moves) camera[name] = () => camera;
    const hidden = app.root.find(entity => entity.enabled && people(entity));
    for (const entity of hidden) entity.enabled = false;
    // At night the game chooses the lamps nearest to the player every fifth of a second of its own time.
    // A picture taken before that is too dark.
    let seconds = 0;
    const count = dt => { seconds += dt; };
    app.on('update', count);
    while (seconds < .6) await frame();
    app.off('update', count);
    Object.assign(stats, { on: true, draws: 0, triangles: 0 });
    // Read in the same task the frame was handed over in: WebGPU shows nothing earlier or later.
    const picture = new Promise(done => app.once('frameend', () => done(app.graphicsDevice.canvas.toDataURL('image/png'))));
    app.renderNextFrame = true;
    const image = new Image(); image.src = await picture;
    stats.on = false;
    for (const entity of hidden) entity.enabled = true;
    await image.decode();
    const pen = new OffscreenCanvas(32, 18).getContext('2d'); pen.drawImage(image, 0, 0, 32, 18);
    const empty = new Set(new Uint32Array(pen.getImageData(0, 0, 32, 18).data.buffer)).size < 16;
    return { png: image.src.split(',')[1], empty, draws: stats.draws, triangles: Math.round(stats.triangles), tier: graphics.tier, textureMB: +(app.graphicsDevice._vram.tex / 1048576).toFixed(1) };
  };
}

async function open(screen, look) {
  const smoke = await startSmoke(SCREENS[screen]), page = await smoke.context.newPage(), files = [];
  smoke.watch(page);
  page.on('response', async response => { if (response.url().includes('/anime-canal/')) files.push({ url: response.url(), bytes: (await response.body().catch(() => Buffer.alloc(0))).length }); });
  await page.goto(`${smoke.origin}/campus/?envTime=day&envWeather=clear${look ? '&look=anime' : ''}`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await page.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.()?.loading?.finished && window.__INHAGAME_ENVIRONMENT__?.status?.().settled, null, { timeout: 240000 });
  if (look) await page.waitForFunction(() => window.__INHAGAME_ANIME_CANAL__?.status().running, null, { timeout: 240000 });
  await page.evaluate(install);
  return { smoke, page, files, api: await page.evaluate(() => typeof window.__INHAGAME_ANIME_CANAL__), shot: options => page.evaluate(input => window.__canalQa(input), options) };
}

const out = resolve(option('out', 'anime-canal-qa')), views = list('views', Object.keys(VIEWS)), times = list('times', ['day', 'sunset', 'night']);
const report = { screens: {}, failures: [] }, check = (passed, text) => { if (!passed) report.failures.push(text); };
await mkdir(out, { recursive: true });
for (const screen of list('screens', Object.keys(SCREENS))) {
  const rows = report.screens[screen] = {}, before = await open(screen, false);
  check(before.files.length === 0 && before.api === 'undefined', `${screen}: the look is loaded although its switch is off`);
  const after = await open(screen, true);
  for (const time of times) for (const view of views) for (const [name, page] of [['before', before], ['after', after]]) {
    const { png, empty, ...numbers } = await page.shot({ ...VIEWS[view], time });
    check(!empty, `${screen}-${view}-${time}-${name}: the picture is empty`);
    await writeFile(join(out, `${screen}-${view}-${time}-${name}.png`), Buffer.from(png, 'base64'));
    (rows[`${view}-${time}`] ??= {})[name] = numbers;
  }
  const same = { ...VIEWS[views[0]], time: times[0] }, home = rows[`${views[0]}-${times[0]}`]?.before;
  const off = await after.shot({ ...same, look: false });
  // The traffic lights at the main gate change with time: up to three tiny draws come and go in unchanged main too.
  if (home && !process.argv.includes('--webgpu')) check(Math.abs(off.draws - home.draws) <= 3 && Math.abs(off.triangles - home.triangles) <= 30, `${screen}: switching off left ${off.draws} draws / ${off.triangles} triangles, today ${home.draws} / ${home.triangles}`);
  for (const tier of [...TIERS, ...TIERS.toReversed()]) check((await after.shot({ ...same, tier, look: true })).tier === tier, `${screen}: tier ${tier}`);
  rows.download = after.files.reduce((sum, file) => sum + file.bytes, 0);
  check(rows.download > 0 && rows.download < DOWNLOAD_GOAL, `${screen}: ${rows.download} extra bytes`);
  for (const { smoke } of [before, after]) { for (const problem of smoke.problems) check(false, `${screen}: ${problem}`); await smoke.close(); }
}
await writeFile(join(out, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify(report, null, 1));
process.exitCode = report.failures.length ? 1 : 0;
