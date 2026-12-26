// Takes the pictures of the loading screen in the World itself: the campus behind the main gate, and Induck walking.
//
//   node apps/world/scripts/capture-loading-scene.mjs [--png <folder>]
//
// Needs `npm ci` in tests/browser. The World runs offline with its new graphics (?look=anime) on a clear day, and
// the public character model. Nothing is drawn by hand or generated: every pixel is what a player sees from there.
// People, the shuttle and Induck are left out of the picture; Induck is photographed alone, step by step, from the
// same camera, once before black and once before white, which gives the soft edge. After a change of buildings,
// plants or the sky at the gate run it again, then put the new hashes into ASSET_PROVENANCE.json and reference.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { LOADING_PICTURES, LOADING_WALK, heightAt, lens, pictureView, wayPoint } from './loading-scene-view.mjs';

process.env.WORLD_SMOKE_DISABLE_WEBGPU ??= '1';
const { startSmoke } = await import('../tests/browser/harness.mjs');
const world = new URL('../', import.meta.url), at = process.argv.indexOf('--png'), keep = at < 0 ? null : process.argv[at + 1];
if (keep) await mkdir(keep, { recursive: true });

/** Runs inside the page. */
function install() {
  const { app, player, registry, streaming, character } = window.__INHAGAME_P0__, device = app.graphicsDevice;
  const camera = app.root.findByName('Camera'), sky = camera.camera.clearColor.clone();
  const moves = ['setPosition', 'setLocalPosition', 'setRotation', 'setLocalRotation', 'setEulerAngles', 'setLocalEulerAngles', 'lookAt', 'translate', 'translateLocal', 'rotate', 'rotateLocal'];
  const moving = entity => /^(inkyung_duck_|NPC_)|CampusShuttle/.test(entity.name ?? '');
  Object.defineProperty(app, 'autoRender', { configurable: true, get: () => false, set() {} });
  const frame = () => new Promise(done => { app.once('frameend', done); app.renderNextFrame = true; });
  const step = character.update.bind(character);
  let clock = 0; // the walk goes on only when a picture asks for the next step
  character.update = (dt, state) => { step(clock, { ...state, mounted: false, moving: true, grounded: true }); clock = 0; };
  async function aim({ pos, look, fov }) {
    for (const name of moves) delete camera[name];
    camera.setPosition(pos.x, pos.y, -pos.z); camera.lookAt(look.x, look.y, -look.z); camera.camera.fov = fov;
    for (const name of moves) camera[name] = () => camera;
  }
  const picture = async () => {
    await frame();
    const taken = new Promise(done => app.once('frameend', () => done(createImageBitmap(device.canvas))));
    app.renderNextFrame = true;
    return taken;
  };
  const encode = async (canvas, quality) => {
    const read = blob => new Promise(done => { const reader = new FileReader(); reader.onload = () => done(reader.result.split(',')[1]); reader.readAsDataURL(blob); });
    return { webp: await read(await canvas.convertToBlob({ type: 'image/webp', quality })), png: await read(await canvas.convertToBlob({ type: 'image/png' })) };
  };
  window.__campus = async ({ pose, width, height, quality }) => {
    for (let i = 0; i < registry.chunks.length + 24; i++) streaming.update(.3, { x: 0, y: 0, z: -60 });
    const hidden = [player, ...app.root.find(entity => entity.enabled && moving(entity))];
    for (const entity of hidden) entity.enabled = false;
    await aim(pose);
    // Induck walks over this crossing, so the picture waits for the green man (the lights go round once in 47 s).
    while (window.__INHAGAME_TRAFFIC_SIGNALS__.status().phaseId !== 'PED_WALK') await frame();
    for (let i = 0; i < 8; i++) await frame();
    const canvas = new OffscreenCanvas(width, height), pen = canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high'; pen.drawImage(await picture(), 0, 0, width, height);
    for (const entity of hidden) entity.enabled = true;
    return encode(canvas, quality);
  };
  window.__induck = async ({ pose, from, to, box, frames, width, height, quality }) => {
    // Everything but Induck and the lights goes, so that only the ground colour is behind the outline.
    const own = new Set([player, camera]);
    for (const root of [player, camera]) for (let up = root.parent; up; up = up.parent) own.add(up);
    const lit = entity => entity.light || entity.findComponents?.('light').length;
    const hidden = [];
    const walk = entity => { for (const child of entity.children) { if (!child.enabled || child === player || child === camera) continue; if (own.has(child)) walk(child); else if (!lit(child)) { child.enabled = false; hidden.push(child); } else walk(child); } };
    walk(app.root);
    for (const entity of [...app.root.children]) for (const render of entity.findComponents?.('render') ?? []) if (render.enabled && !render.entity.isDescendantOf(player)) { render.enabled = false; hidden.push(render); }
    const layers = camera.camera.layers, scene = app.scene, look = window.__INHAGAME_ANIME_CANAL__;
    const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }, heading = Math.atan2(to.x - from.x, to.z - from.z) * 180 / Math.PI;
    const canvas = new OffscreenCanvas(width * frames, height), pen = canvas.getContext('2d', { willReadFrequently: true });
    for (let k = 0; k < frames; k++) {
      clock = 2 * Math.PI / 11 / frames; // the legs of the game swing with 11 a second
      const shots = [];
      for (const ground of [0, 1]) {
        player.setLocalPosition(middle.x, player.getLocalPosition().y, middle.z); player.setLocalEulerAngles(0, heading, 0);
        camera.camera.clearColor.set(ground, ground, ground, 1); camera.camera.clearColor = camera.camera.clearColor;
        await aim(pose);
        const shot = await picture(), cut = new OffscreenCanvas(width, height), cutter = cut.getContext('2d');
        cutter.imageSmoothingQuality = 'high';
        cutter.drawImage(shot, box.x * shot.width, box.y * shot.height, box.width * shot.width, box.height * shot.height, 0, 0, width, height);
        shots.push(cutter.getImageData(0, 0, width, height));
      }
      const [dark, light] = shots, out = dark;
      const zero = [0, 1, 2].map(c => dark.data[c]), full = [0, 1, 2].map(c => light.data[c]);
      for (let i = 0; i < out.data.length; i += 4) {
        let clear = 0;
        for (let c = 0; c < 3; c++) clear += (light.data[i + c] - dark.data[i + c]) / Math.max(1, full[c] - zero[c]) / 3;
        const solid = Math.max(0, Math.min(1, 1 - clear));
        for (let c = 0; c < 3; c++) out.data[i + c] = solid > .004 ? Math.min(255, Math.max(0, (dark.data[i + c] - zero[c] * (1 - solid)) / solid)) : 0;
        out.data[i + 3] = Math.round(solid * 255);
      }
      pen.putImageData(out, k * width, 0);
    }
    camera.camera.clearColor = sky;
    for (const one of hidden) one.enabled = true;
    return { ...await encode(canvas, quality), corner: [...pen.getImageData(0, 0, 1, 1).data], layers: layers.length, stage: look?.status().stage, exposure: scene.exposure };
  };
}

async function open(viewport) {
  const smoke = await startSmoke({ viewport });
  const duck = Buffer.from(await readFile(new URL('private-qa/induck-legacy-production-202610.glb.base64', world), 'utf8'), 'base64');
  await smoke.context.route('**/assets/induck-v3.glb*', route => route.fulfill({ status: 200, contentType: 'model/gltf-binary', body: duck }));
  const page = await smoke.context.newPage(); smoke.watch(page);
  await page.goto(`${smoke.origin}/campus/?look=anime&envTime=day&envWeather=clear`, { waitUntil: 'domcontentloaded', timeout: 240_000 });
  await page.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.().loading?.finished && window.__INHAGAME_ANIME_CANAL__?.status().running && window.__INHAGAME_P0__.character.modelState === 'glb', null, { timeout: 240_000 });
  await page.evaluate(install);
  return { smoke, page };
}
async function save(file, { webp, png }) {
  const bytes = Buffer.from(webp, 'base64');
  await writeFile(new URL(`src/lobby/${file}`, world), bytes);
  if (keep) await writeFile(join(keep, file.replace('.webp', '.png')), Buffer.from(png, 'base64'));
  console.log(file, bytes.length, 'bytes');
}

await Promise.all(Object.entries(LOADING_PICTURES).map(async ([name, { file, width, height }]) => {
  const view = pictureView(name), { smoke, page } = await open({ width, height });
  try {
    await save(file, await page.evaluate(input => window.__campus(input), { pose: view.pose, width, height, quality: name === 'wide' ? .62 : .6 }));
    if (name !== 'wide') return;
    // Near enough to fill a sheet of its own: the same direction as in the picture, only closer.
    const from = wayPoint(.55), to = wayPoint(.95), middle = { x: (from.x + to.x) / 2, y: 0, z: (from.z + to.z) / 2 };
    const pose = { ...view.pose, look: { ...middle, y: .44 }, fov: 13 }, shown = 1.12, project = lens(pose, width / height), tall = heightAt(project, middle);
    const boxHeight = tall * shown, feet = project(middle).y;
    const box = { height: boxHeight, width: boxHeight * (LOADING_WALK.width / LOADING_WALK.height) * height / width, y: feet + tall * .05 - boxHeight };
    box.x = .5 - box.width / 2;
    const sheet = await page.evaluate(input => window.__induck(input), { pose, from, to, box, ...LOADING_WALK, quality: .82 });
    if (sheet.corner[3] !== 0) throw new Error(`something else is behind Induck: ${sheet.corner}`);
    await save(LOADING_WALK.file, sheet);
  } finally { if (smoke.problems.length) console.warn(smoke.problems); await smoke.close(); }
}));
