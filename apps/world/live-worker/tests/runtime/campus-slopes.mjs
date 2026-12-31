// Full /campus/ + local workerd. Deterministic physics replay, not a rendered FPS measurement.
// Place and seed the actual player's motion for equal-speed comparisons. The same PlayerController,
// terrain, collision set, input listeners, avatar and camera as an ordinary frame stay in charge.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startCampus } from './campus-clients.mjs';

const dir = process.env.WINTER_SHOTS;
if (dir) mkdirSync(dir, { recursive: true });
const campus = await startCampus();
const report = { chromium: campus.browser.version(), time: new Date(), probes: [] };
function log(probe) {
  report.probes.push(probe);
  console.log(JSON.stringify(probe));
  if (dir) writeFileSync(join(dir, 'slopes.json'), JSON.stringify(report, null, 2));
}

async function exercise(look) {
  const { page, context, shot, place, errors } = await campus.open('눈길측정', { look });
  const capture = async name => {
    if (dir) await shot(join(dir, look + '-' + name + '.png'));
  };
  const click = async selector => {
    await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); });
    await page.waitForFunction(() => !document.pointerLockElement);
    await page.locator(selector).first().click();
  };
  const board = async () => {
    await click('#winter-play > button');
    await click('#winter-panel [data-op=campus-ride]');
    await page.waitForSelector('#winter-free [data-op=campus-brake]:visible');
  };
  const state = () => page.evaluate(() => {
    const { controller: c, player, orbit, online } = window.__INHAGAME_P0__;
    return {
      xyz: player.getLocalPosition().toArray().map(n => +n.toFixed(4)),
      speed: +c.groundMotion.speed.toFixed(4), mounted: c.onSled,
      visual: !!player.findByName('Rider_WinterSled')?.enabled, camera: orbit.distance,
      zone: online.transport.winter?.zone, anime: !!window.__INHAGAME_ANIME_CANAL__?.status().running
    };
  });

  // The ordinary world frame caps dt at .05. Freeze its time while replaying the controller
  // at exactly 60 and 10 Hz, including .1 s steps to stress collision beyond that cap.
  const replay = (fps, seconds, start) => page.evaluate(async ({ fps, seconds, start }) => {
    const { controller: c, player, orbit } = window.__INHAGAME_P0__;
    const { canOccupy, cameraObstaclesNear } = await import('/src/world-collision.js');
    const { SLED_SHAPE, canBoardSled } = await import('/src/mounts/winter-sled.js');
    const { overPondWater } = await import('/src/landmark-detail-layout.js');
    const round = n => +n.toFixed(4);
    const sample = () => [...player.getLocalPosition().toArray(), c.groundMotion.speed].map(round);
    if (start) {
      const [x, z, yaw, speed] = start;
      player.setLocalPosition(x, c.groundY + c.space.groundHeight(x, z), z);
      if (!canBoardSled(player.getLocalPosition(), c.space)) throw new Error('Unsafe start ' + start);
      player.setLocalEulerAngles(0, yaw, 0);
      orbit.yaw = -yaw * Math.PI / 180;
      c.groundMotion = { speed, yaw, vx: -Math.sin(orbit.yaw) * speed, vz: Math.cos(orbit.yaw) * speed };
    }
    const obstacles = cameraObstaclesNear(player.getLocalPosition(), 16);
    const initial = sample(), keys = [...c.keys];
    let peak = 0;
    for (let i = 0; i < seconds * fps; i++) {
      c.update(1 / fps, orbit.yaw);
      const p = player.getLocalPosition();
      if (!c.onSled || !canOccupy(p, SLED_SHAPE, obstacles) || overPondWater(p.x, p.z) ||
          Math.abs(p.y - c.groundY - c.space.groundHeight(p.x, p.z)) > .0001) throw new Error('Unsafe step ' + sample());
      peak = Math.max(c.groundMotion.speed, peak);
    }
    return { fps, seconds, keys, initial, end: sample(), peak: round(peak) };
  }, { fps, seconds, start });

  try {
    await place({ x: 6, z: -24, distance: 3.7 });
    await page.waitForFunction(() => window.__INHAGAME_P0__.online.transport.winter?.zone === 'AREA_CENTRAL_LAWN');
    if (look === 'anime') await page.waitForFunction(() => window.__INHAGAME_ANIME_CANAL__?.status().running);
    await page.waitForTimeout(800);
    await page.evaluate(() => { window.__INHAGAME_P0__.app.timeScale = 0; });
    await board();
    await page.waitForFunction(() => window.__INHAGAME_P0__.player.findByName('Rider_WinterSled')?.enabled);
    const riding = await state();
    log({ look, riding });
    assert.ok(riding.mounted && riding.visual);
    assert.equal(riding.anime, look === 'anime');
    await capture('start');
    const cases = [
      ['down', 1, [6, -24, 180, 2.5]], ['flat', 1, [6, -31, 180, 2.5]],
      ['up', 1, [6, -29, 0, 2.5]], ['stop', 5, [6, -31, 180, 2.5]]
    ];
    if (look === 'today') cases.push(
      ['building', .7, [73.458824074, 54.019764, 90, 13]],
      ['tree', .7, [101, 16.94284784, 90, 13]], ['pond', .7, [100, 5, 90, 13]],
      ['steps', .7, [89.4632015, -70.46283083, 118.0750652, 13]]
    );
    const results = {};
    for (const [name, seconds, start] of cases) {
      for (const fps of [10, 60]) {
        const result = await replay(fps, seconds, start);
        log({ look, name, ...result });
        assert.deepEqual(result.keys, []);
        assert.ok(result.peak <= 13);
        if (fps === 60) assert.deepEqual(result.end, results[name]);
        results[name] = result.end;
      }
      if (!['flat', 'up', 'stop'].includes(name)) {
        // Show the runners and terrain together from the ordinary orbit camera.
        if (name !== 'building') await page.evaluate(() => { window.__INHAGAME_P0__.orbit.yaw += .95; });
        await page.waitForTimeout(500);
        await capture(name);
      }
    }
    assert.ok(results.down[3] > 2.5 && results.flat[3] < 2.5 && results.flat[3] > results.up[3]);
    assert.equal(results.stop[3], 0);
    if (look === 'today') {
      assert.ok(results.building[2] > 56 && results.building[3] < 7);
      for (const name of ['tree', 'pond', 'steps']) assert.equal(results[name][3], 0);
    }
    // Resume live input at the same controls. No player position writes from the push through walking.
    await replay(60, 0, [6, -31, 180, 0]);
    await page.waitForFunction(() => window.__INHAGAME_P0__.online.transport.winter?.zone === 'AREA_CENTRAL_LAWN');
    await page.keyboard.down('w');
    const push = await replay(60, .5);
    await page.keyboard.up('w');
    await page.keyboard.down('Space');
    const brake = await replay(10, .5);
    await page.keyboard.up('Space');
    log({ look, push, brake });
    assert.ok(push.end[3] > 4);
    assert.equal(brake.end[3], 0);
    await capture('brake');
    await click('#winter-free [data-op=campus-dismount]');
    await page.waitForFunction(() => {
      const { controller, player } = window.__INHAGAME_P0__;
      return !controller.mounted && !player.findByName('Rider_WinterSled')?.enabled;
    });
    const arrival = await state();
    assert.deepEqual(arrival.xyz, brake.end.slice(0, 3));
    assert.ok(!arrival.visual);
    await page.evaluate(() => { window.__INHAGAME_P0__.app.timeScale = 1; });
    await page.keyboard.down('w');
    await page.waitForFunction(z => window.__INHAGAME_P0__.player.getLocalPosition().z < z - .4, arrival.xyz[2]);
    await page.keyboard.up('w');
    await capture('walk');
    log({ look, arrival, walk: await state(), pageErrors: errors.length });
    assert.deepEqual(errors, []);
  } catch (error) {
    log({ look, failure: error.message.slice(0, 240), state: await state(), errors: errors.slice(0, 2) });
    await capture('failure');
    throw error;
  } finally { await context.close(); }
}
try {
  for (const look of (process.env.WINTER_LOOKS || 'today,anime').split(',')) await exercise(look);
} finally { await campus.close(); }
