// W09. Run the current client and an actual earlier release build on the same
// local Worker. The observer must use its own HTML, JS, CSS, model and decoder.
// WINTER_SHOTS=<evidence-dir> WINTER_CAPTURE_ONLY=1 node tests/runtime/campus-legacy-browser.mjs <#543-static-dir>
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startCampus } from './campus-clients.mjs';

assert.ok(process.argv[2], 'Pass the #543 static build directory');
const staticRoot = resolve(process.argv[2]);
assert.ok(existsSync(join(staticRoot, 'campus/index.html')));
assert.ok(!existsSync(join(staticRoot, 'src/winter/campus-play.js')), 'Expected the pre-freeplay campus');
const output = process.env.WINTER_SHOTS;
if (output) mkdirSync(output, { recursive: true });
const stack = await startCampus({ legacyRoot: staticRoot });
const viewport = { width: 480, height: 270 };
const report = { time: new Date(), browser: stack.browser.version(), views: [] };
try {
  const a = await stack.open('눈길탑승', { viewport, look: 'anime' });
  await a.place({ x: 6, z: -31 });
  await a.page.waitForFunction(
    () => window.__INHAGAME_P0__.online.transport.winter?.zone === 'AREA_CENTRAL_LAWN'
  );
  await a.page.click('#winter-play > button');
  await a.page.click('#winter-panel [data-op=campus-ride]');
  await a.page.waitForFunction(() => window.__INHAGAME_P0__.controller.onSled);

  const b = await stack.open('구버전산책', { viewport, legacy: true, look: 'anime' });
  await b.page.setViewportSize({ width: 960, height: 540 });
  await b.place({ x: 9, z: -33, yaw: Math.PI / 2, distance: 3.4 });
  await b.page.waitForFunction(() => window.__INHAGAME_P0__.online.status().avatars === 1);
  assert.equal(await b.page.locator('#winter-free').count(), 0);
  const check = async (label, riding) => {
    const z = await a.page.evaluate(() => window.__INHAGAME_P0__.player.getLocalPosition().z);
    await b.page.waitForFunction(
      ({ riding, z }) => {
        const p = window.__INHAGAME_P0__.player.parent.findByTag('remote-player')[0];
        return (
          p &&
          !!p.findByName('Rider_CampusKart')?.enabled === riding &&
          Math.abs(p.getLocalPosition().z - z) < 0.12
        );
      },
      { riding, z },
      { timeout: 10000 }
    );
    const seen = await b.page.evaluate(() => {
      const p = window.__INHAGAME_P0__.player.parent.findByTag('remote-player')[0];
      return {
        z: p.getLocalPosition().z,
        mount: p.mountKind,
        kart: !!p.findByName('Rider_CampusKart')?.enabled,
        dragon: !!p.findByName('Annyongi_GLB_Visual')?.enabled || !!p.findByName('Public_QA_Carrier')?.enabled
      };
    });
    assert.equal(seen.dragon, false);
    assert.equal(seen.mount, riding ? 'mount.campus_kart.prototype' : null);
    report.views.push({ label, z, seen, time: new Date() });
    console.log(label, z, seen);
    if (output) await b.shot(join(output, label + '.png'));
  };
  await check('late', true);
  await a.page.keyboard.down('w');
  await a.page.waitForFunction(() => window.__INHAGAME_P0__.player.getLocalPosition().z < -33);
  await a.page.keyboard.up('w');
  await a.page.keyboard.down('Space');
  await a.page.waitForFunction(() => !window.__INHAGAME_P0__.controller.groundMotion.speed);
  await a.page.keyboard.up('Space');
  await check('after-ride', true);
  await a.page.keyboard.press('m');
  await a.page.waitForFunction(() => !window.__INHAGAME_P0__.controller.mounted);
  await check('off', false);
  assert.deepEqual([...a.errors, ...b.errors], []);
  report.errors = 0;
  if (output) writeFileSync(join(output, 'legacy-browser.json'), JSON.stringify(report, null, 2));
} finally {
  await stack.close();
}
