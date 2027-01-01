// C10 in the full offline World. No account, forced position, simulated ticks or ledger setup.
//   node apps/world/tests/browser/life-loop-regression-smoke.mjs [off|on|winter]
// The optional mode selects one case. Each uses a new profile. Pictures and the request list
// go in apps/world/test-results/life-loop/regression/<mode>/.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startSmoke, TIMEOUT_MS } from './harness.mjs';
import { chromiumArgs, paceSoftwareRenderer } from './life-loop-software.mjs';

process.env.WORLD_SMOKE_DISABLE_WEBGPU ??= '1';
const modes = ['off', 'on', 'winter'];
const world = new URL('../../', import.meta.url);
const viewport = { width: 1280, height: 720 };

async function exercise(mode) {
  assert.ok(modes.includes(mode), 'choose off, on or winter');
  const out = fileURLToPath(new URL(`test-results/life-loop/regression/${mode}/`, world));
  await mkdir(out, { recursive: true });
  const smoke = await startSmoke({ chromiumArgs, viewport, contextOptions: { acceptDownloads: true } });
  const { context, origin, problems } = smoke;
  const report = { mode, viewport, problems, steps: [], lifeRequests: [], api: [], sockets: [] };
  const note = (step, details = {}) => {
    report.steps.push({ step, ...details });
    console.log(mode, step, JSON.stringify(details));
  };
  let page;
  try {
    await paceSoftwareRenderer(context, origin);
    const duck = Buffer.from(await readFile(new URL('private-qa/induck-legacy-production-202610.glb.base64', world), 'utf8'), 'base64');
    await context.route('**/assets/induck-v3.glb*', route => route.fulfill({ contentType: 'model/gltf-binary', body: duck }));
    await context.routeWebSocket(/.*/, socket => {
      report.sockets.push(new URL(socket.url()).pathname);
      return socket.close();
    });
    if (mode === 'winter') {
      // Channel selection ships in the release adapter. Exercise its actual guest path
      // (LocalOnlyTransport), retaining the two dev-only names imported by src/main.js.
      const adapter = await readFile(new URL('release/cloudflare-live/overrides/src/online/world-online.js', world), 'utf8');
      const bridge = '\nexport { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../config/supabase-public-config.js";\n';
      await context.route(origin + '/src/online/world-online.js', route => route.fulfill({
        contentType: 'text/javascript', body: adapter + bridge
      }));
      // This preview endpoint expects JSON even when no rehearsal is scheduled.
      await context.route(origin + '/api/world-live/winter-schedule', route =>
        route.fulfill({ json: { now: Date.now(), schedule: null } }));
    }
    page = await context.newPage();
    const fatal = smoke.watch(page);
    page.setDefaultTimeout(45_000);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname.includes('/life-loop/')) report.lifeRequests.push(url.pathname);
      if (url.pathname.startsWith('/api/')) report.api.push(request.method() + ' ' + url.pathname);
    });
    await page.addInitScript(() => {
      window.lifeNetworkCalls = [];
      function watch(object, method) {
        const original = object[method];
        object[method] = function (...args) {
          if (new Error().stack.includes('/src/life-loop/')) window.lifeNetworkCalls.push(method);
          return original.apply(this, args);
        };
      }
      watch(window, 'fetch');
      watch(XMLHttpRequest.prototype, 'open');
      watch(Navigator.prototype, 'sendBeacon');
    });
    const until = (predicate, arg, timeout = TIMEOUT_MS) => Promise.race([fatal, page.waitForFunction(predicate, arg, { timeout })]);
    const hit = async selector => {
      if (await page.evaluate(() => !!document.pointerLockElement)) {
        await page.evaluate(() => document.exitPointerLock());
        await until(() => !document.pointerLockElement);
      }
      await page.locator(selector).click();
    };
    async function shot(name) {
      if (process.env.LIFE_LOOP_LOW) await page.evaluate(() => new Promise(resolve => {
        window.__LIFE_PHOTO__ = true;
        window.__INHAGAME_P0__.app.once('postrender', () => {
          window.__LIFE_PHOTO__ = false;
          requestAnimationFrame(() => resolve());
        });
      }));
      await page.screenshot({ path: out + name + '.png' });
    }
    const resolution = async ratio => {
      const frame = await page.evaluate(ratio => {
        const { app } = window.__INHAGAME_P0__;
        app.graphicsDevice.maxPixelRatio = ratio;
        app.resizeCanvas();
        return app.frame;
      }, ratio);
      await until(frame => window.__INHAGAME_P0__.app.frame >= frame + 2, frame);
    };
    const phone = () => hit('#phone-toggle');
    const at = () => page.evaluate(() => {
      const { x, z } = window.__INHAGAME_P0__.player.getLocalPosition();
      return [x, z].map(n => Number(n.toFixed(2)));
    });
    async function forward(label) {
      const from = await at();
      await page.keyboard.down('w');
      try {
        await until(([x, z]) => {
          const p = window.__INHAGAME_P0__.player.getLocalPosition();
          return Math.hypot(x - p.x, z - p.z) > 1;
        }, from, 20_000);
      } finally { await page.keyboard.up('w'); }
      note(label, { from, to: await at() });
    }
    async function savePng(selector, name) {
      const [download] = await Promise.all([page.waitForEvent('download'), hit(selector)]);
      await download.saveAs(out + name + '.png');
      const bytes = await readFile(out + name + '.png');
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      const size = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
      note(name, { size, bytes: bytes.length });
      return size;
    }

    const params = 'campusUi=phone&campusWalk=1&campusJournal=1&envTime=day&envWeather=clear';
    report.path = '/campus/?' + params + (mode === 'off' ? '' : '&life=loop');
    await page.goto(origin + report.path, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS });
    await until(() => {
      const world = window.__INHAGAME_P0__, status = world?.getStatus?.();
      if (status?.renderer === 'UNAVAILABLE') throw new Error(status.error || 'World renderer unavailable');
      return status?.loading?.finished;
    });
    if (await page.locator('#main-gate-start').isVisible()) await hit('#main-gate-start');
    await until(() => window.__INHAGAME_P0__.controller.inputEnabled);
    note('loaded');
    if (process.env.LIFE_LOOP_LOW) { await resolution(.65); await page.evaluate(() => { window.__LIFE_IDLE__ = true; }); }
    if (mode !== 'off') await page.locator('#life-loop-chip').waitFor();
    await forward('walking');
    await shot('gate');
    if (mode === 'off') {
      await phone();
      await hit('[data-walk=tour]');
      await page.locator('#nav-guidance[data-walk-action=start]').waitFor();
      assert.equal(await page.evaluate(() => !!window.__INHAGAME_LIFE_LOOP__), false);
      assert.equal(await page.locator('#life-loop-chip, #life-loop-panel').count(), 0);
      assert.deepEqual(report.lifeRequests, []);
      note('no life resources or UI');
    } else if (mode === 'on') {
      await phone();
      await hit('[data-campus-action="open-mobility-book"]');
      await page.locator('.mobility-search').fill('킥보드');
      await hit('[data-mobility-id="vehicle.kickboard.campus_prototype"] .mobility-card-main');
      await hit('.mobility-primary');
      await until(() => window.__INHAGAME_P0__.controller.mountId === 'mount.campus_kickboard.prototype');
      await forward('kickboard');
      await shot('kickboard');
      await page.keyboard.press('m');
      await until(() => !window.__INHAGAME_P0__.controller.mounted);

      await phone();
      await hit('[data-walk=tour]');
      await page.locator('#nav-guidance[data-walk-action=start]').waitFor();
      await hit('#life-loop-chip');
      await page.locator('#life-loop-panel[data-view=bag]').waitFor();
      await page.keyboard.press('Escape');
      await phone();
      await hit('.lake-tile');
      await hit('[data-lake=keep]');
      assert.equal(await page.evaluate(() => window.__INHAGAME_P0__.navigation.destination?.poiId), 'poi.main-hall');
      note('bag and lake cancellation preserve the walk');
      await phone();
      await hit('.lake-tile');
      await hit('[data-lake=guide]');
      await until(() => window.__INHAGAME_LAKE_WALK__.status().stage === 'guiding');
      await hit('#campus-walk-action');
      await page.locator('#nav-guidance[data-walk-action=pause]').waitFor();
      await shot('walk');
      const from = await at();
      await page.locator('#campus-arrival .walk-reveal').waitFor({ timeout: 360_000 });
      note('lake arrival by in-game guidance', { from, to: await at() });
      await hit('#campus-arrival .walk-reveal');
      if (process.env.LIFE_LOOP_LOW) await resolution(1);
      await hit('[data-lake=topic-0]');
      await until(() => window.__INHAGAME_LAKE_WALK__.status().stage === 'camera' && document.getElementById('life-loop-chip').hidden);
      // The shutter reads a non-preserved canvas on the very next frameend.
      // A software-render pause on that frame would make a valid shot transparent.
      if (process.env.LIFE_LOOP_LOW) await page.evaluate(() => { window.__LIFE_PHOTO__ = true; });
      try { await savePng('[data-photo-control=capture]', 'lake-photo'); }
      finally {
        if (process.env.LIFE_LOOP_LOW) await page.evaluate(() => { window.__LIFE_PHOTO__ = false; });
      }
      await page.locator('.lake-status').filter({ hasText: '앨범에 저장했어요' }).waitFor();
      await shot('lake-result');
      await hit('[data-lake=finish]');
      const { counts } = await page.evaluate(() => window.__INHAGAME_LAKE_WALK__.status());
      assert.deepEqual([counts.guided, counts.captured, counts.albumSaved, counts.finished], [1, 1, 1, 1]);
      await phone();
      await hit('.journal-tile');
      assert.equal(await page.locator('.journal-paper canvas').getAttribute('aria-label'), '인경호 풍경 · 인경호');
      await shot('journal');
      assert.deepEqual(await savePng('.journal-save', 'walk-postcard'), [1080, 1350]);
    } else {
      async function switchTo(channel) {
        await phone();
        await hit('.campus-tabs button:nth-child(2)');
        await hit(`.campus-grid [data-world-channel=${channel}]`);
        await until(key => document.documentElement.dataset.worldChannel === key, channel);
        await hit('.smartphone-header button:last-child');
      }
      await switchTo('winter');
      await hit('#winter-play > button');
      await hit('#winter-panel [data-tab=sled]');
      await page.locator('#winter-panel [data-tab=sled][aria-pressed=true]').waitFor();
      assert.match(await page.locator('#winter-panel').innerText(), /로그인/);
      await shot('winter-guest');
      await hit('#life-loop-chip');
      await page.locator('#life-loop-panel[data-view=bag]').waitFor();
      await page.locator('#winter-play').waitFor({ state: 'hidden' });
      await page.keyboard.press('Escape');
      await page.locator('#winter-panel').waitFor();
      await hit('#winter-play > button');
      await forward('winter walking');
      await switchTo('normal');
      await page.locator('#winter-play').waitFor({ state: 'hidden' });
      await page.locator('#life-loop-chip').waitFor();
      note('winter guest menu, life panel focus and return to normal');
    }
    report.lifeNetworkCalls = await page.evaluate(() => window.lifeNetworkCalls);
    assert.deepEqual(report.lifeNetworkCalls, []);
    assert.deepEqual(report.sockets, []);
    assert.deepEqual(problems, []);
    report.status = 'PASS';
    note('PASS');
  } catch (error) {
    report.status = 'FAIL';
    report.error = String(error).split('\n')[0];
    await page?.screenshot({ path: out + 'failed.png', timeout: 10_000 }).catch(() => {});
    throw error;
  } finally {
    await writeFile(out + 'result.json', JSON.stringify(report, null, 2));
    await smoke.close();
  }
}

for (const mode of process.argv[2] ? [process.argv[2]] : modes) await exercise(mode);
