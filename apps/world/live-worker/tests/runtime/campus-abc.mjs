// Run from apps/world/live-worker after npm ci here and in ../tests/browser.
// WORLD_SMOKE_EXECUTABLE=/usr/bin/chromium WINTER_CAPTURE_ONLY=1 node tests/runtime/campus-abc.mjs <output directory>
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { snowPosition } from '../../../src/winter/campus-ballistics.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { startCampus } from './campus-clients.mjs';

const lawn = 'AREA_CENTRAL_LAWN',
  gate = 'AREA_MAIN_GATE';
const letters = ['A', 'B', 'C'];
const spots = [
  { x: 6, z: -24, pitch: 0.32, distance: 3.8 },
  { x: 7, z: -36, yaw: 0.4, pitch: 0.3, distance: 3.5 },
  { x: 12, z: -30, yaw: Math.PI / 2, pitch: 0.39, distance: 4.8 }
];
const gateSpots = [
  { x: -14, z: -79, pitch: 0.32, distance: 4 },
  { x: -14, z: -85, yaw: 0, pitch: 0.32, distance: 4 },
  { x: -9, z: -87, yaw: 0.96, pitch: 0.35, distance: 4 }
];
async function arrive(client, location, zone, others) {
  await client.place(location);
  await client.page.waitForFunction(
    ([zone, count]) => {
      const { online, controller } = window.__INHAGAME_P0__;
      const room = online.transport.winter;
      return (
        controller.grounded &&
        room?.zone === zone &&
        room.scene?.campus === 1 &&
        online.status().avatars === count &&
        online.miniMapRemotes().length === count
      );
    },
    [zone, others],
    { timeout: 30_000 }
  );
}
async function click(page, selector) {
  if (await page.evaluate(() => !!document.pointerLockElement)) {
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForFunction(() => !document.pointerLockElement);
  }
  await page.locator(selector).click({ timeout: 10000 });
}
async function choose({ page }, action) {
  if (
    action === 'join' &&
    (await page.evaluate(() => window.__INHAGAME_P0__.online.transport.winter?.consent?.enabled))
  )
    return;
  await click(page, '#winter-play > button');
  await click(page, '#winter-panel [data-op=campus-' + action + ']');
  await page.waitForFunction(
    (op) => {
      const { online, controller } = window.__INHAGAME_P0__;
      return op === 'join' ? online.transport.winter?.consent?.enabled : controller.onSled;
    },
    action,
    { timeout: 4000 }
  );
}
async function observe(client) {
  return client.page.evaluate(() => {
    const { player, controller, orbit, online } = window.__INHAGAME_P0__;
    const objects = [player, ...player.parent.findByTag('remote-player')];
    const names = Object.fromEntries(
      online.status().remotes.map((r) => ['RemotePlayer_' + r.sessionId, r.displayName])
    );
    const models = objects.map((body) => {
      const { x, y, z } = body.getLocalPosition();
      return {
        name: body === player ? 'me' : names[body.name],
        x,
        y,
        z,
        sled: !!body.findByName('Rider_WinterSled')?.enabled
      };
    });
    return {
      time: Date.now(),
      zone: online.status().placeZone,
      channel: online.channel,
      joined: !!online.transport.winter?.consent?.enabled,
      models,
      speed: controller.groundMotion.speed,
      controls: controller.inputEnabled,
      yaw: orbit.yaw,
      pitch: orbit.pitch
    };
  });
}
// Compare the rider's actual z on each renderer. Pair only nearby samples
// during free coasting, before braking. No extrapolation in the test itself.
async function followRider({page}, index) {
  await page.evaluate(self => {
    const { app, player } = window.__INHAGAME_P0__;
    const rider = self ? player : player.parent.findByTag('remote-player')
      .find(p => p.findByName('Rider_WinterSled')?.enabled);
    const samples = [];
    const read = () => {
      if (samples.length < 600) samples.push({t:Date.now(), z:rider.getLocalPosition().z});
    };
    app.on('update',read);
    window.stopRiderTrace = () => { app.off('update',read); return samples; };
  }, index === 0);
}
function comparePositions([local, ...others]) {
  return others.map((trace, i) => {
    const gaps = [];
    for (const p of trace) {
      const a = local.findLast(s => s.t <= p.t), b = local.find(s => s.t > p.t);
      if (!a || !b || b.t - a.t > 80 || a.z > -25 || b.z < -30) continue;
      const z = a.z + (b.z - a.z) * (p.t - a.t) / (b.t - a.t);
      gaps.push(Math.abs(p.z - z));
    }
    gaps.sort((a,b) => a - b);
    return { viewer: letters[i + 1], samples:gaps.length, median:gaps[Math.floor(gaps.length/2)],
      p95:gaps[Math.floor(gaps.length*.95)], max:gaps.at(-1) };
  });
}

// Mouse right-drag uses the normal camera without requesting pointer lock. Match the fixed
// reticle on a horizontal point at the requested height, then let the room resolve the shot.
async function aim({ page }, target) {
  const { dx, dy } = await page.evaluate(({ x, y, z }) => {
    const { player, orbit } = window.__INHAGAME_P0__;
    const p = player.getLocalPosition(),
      cam = orbit.camera.camera;
    const yaw = Math.atan2(p.x - x, z - p.z);
    const turn = Math.atan2(Math.sin(yaw - orbit.yaw), Math.cos(yaw - orbit.yaw));
    const alpha = Math.atan(
      (0.24 * Math.tan((cam.fov * Math.PI) / 360)) / (cam.horizontalFov ? cam.aspectRatio : 1)
    );
    const run = Math.hypot(x - p.x, z - p.z) - 0.35;
    let low = 0.12,
      high = 1.15;
    for (let i = 0; i < 14; i++) {
      const pitch = (low + high) / 2;
      const height =
        orbit.target.y +
        Math.sin(pitch) * orbit.distance -
        Math.tan(pitch - alpha) * (run + Math.cos(pitch) * orbit.distance);
      if (height > y) low = pitch;
      else high = pitch;
    }
    return {
      dx: Math.round(-turn / (0.006 * orbit.mouseSensitivity)),
      dy: Math.round((low - orbit.pitch) / (0.005 * orbit.mouseSensitivity))
    };
  }, target);
  await page.mouse.move(390, 276);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(390 + dx, 276 + dy, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await sleep(150);
}

// Observe actual entity changes on every update. Present one frame per view/shot on slow
// renderers. Reading pixels in the update loop itself would freeze the client until GPU readback.
async function trackEffects({ page }, capture) {
  await page.evaluate((capture) => {
    const { app, player } = window.__INHAGAME_P0__;
    const results = { puffs: 0 };
    window.campusObservation = results;
    let frameReady;
    window.campusFrame = new Promise(resolve => { frameReady = resolve; });
    const previous = new Set(player.parent.findByName('CampusSnow')?.children ?? []);
    const counted = new Set();
    const update = () => {
      const group = player.parent.findByName('CampusSnow');
      for (const effect of group?.children ?? []) {
        if (!effect.enabled || previous.has(effect)) continue;
        const key = effect.name === 'campus-puff' ? 'impact' : 'flight';
        const { x, y, z } = effect.getLocalPosition();
        if (!results[key]) results[key] = { x, y, z, time: Date.now() };
        if (key === 'impact' && !counted.has(effect)) {
          counted.add(effect);
          results.puffs++;
        }
        if (key === 'impact' && effect.getLocalScale().x < 0.38) continue;
        // C's action frame should show separation from B's hand (at z ≈ -36).
        if (key === 'flight' && z < -34.8) continue;
        previous.add(effect);
        if (key === capture && !results.render) {
          results.render = { key, x, y, z, time: Date.now() };
          app.once('postrender', () => frameReady(key));
          app.renderNextFrame = true;
        }
      }
    };
    app.on('update', update);
    window.stopCampusObservation = () => {
      app.off('update', update);
      frameReady(null);
    };
  }, capture);
}

// Capture the browser as soon as PlayCanvas presents the effect. Waiting until
// the observation ends leaves a moving HTML nameplate over an older canvas frame.
async function captureEffect({ page }, path) {
  const key = await page.evaluate(() => window.campusFrame);
  if (key) await page.screenshot({ path: path + '-' + key + '.png' });
}

async function collectEffects({ page }) {
  return page.evaluate(() => {
    window.stopCampusObservation();
    return window.campusObservation;
  });
}

async function exercise(clients, directory) {
  const [A, B, C] = clients;
  const report = {
    started: new Date(),
    browser: clients[0].context.browser().version(),
    viewport: clients[0].page.viewportSize(),
    captureOnly: process.env.WINTER_CAPTURE_ONLY === '1',
    observations: [],
    shots: []
  };
  mkdirSync(directory, { recursive: true });
  const save = () => writeFileSync(join(directory, 'observations.json'), JSON.stringify(report, null, 2));
  const everyone = (fn, group = clients) => Promise.all(group.map(fn));
  const onScreen = async (label, group = clients) => {
    const views = await everyone(observe, group);
    assert.ok(
      views.every(
        (v) => v.channel === 'winter' && v.zone === views[0].zone && v.models.length === group.length && v.controls
      ),
      label
    );
    report.observations.push({ label, views });
    console.log(
      label,
      views.map((v) => v.models.find((m) => m.name === '썰매' || (m.name === 'me' && v === views[0]))?.z)
    );
    save();
    await everyone((c, i) => c.shot(join(directory, label + '-' + letters[i] + '.png')), group);
    return views;
  };
  async function shoot(label, shooter, group = clients, beforeRelease) {
    await shooter.page.keyboard.down('KeyR');
    await shooter.page.waitForFunction(
      () => document.querySelector('[data-op=campus-aim]')?.textContent === '놓아 던지기',
      null,
      { timeout: 5000 }
    );
    const offsets = group.map((c) => c.frames.length);
    await everyone(
      (client, i) => trackEffects(client, label === '06-downhill' && i === 2 ? 'flight' : 'impact'),
      group
    );
    if (beforeRelease) await beforeRelease();
    const release = async () => {
      await shooter.page.keyboard.up('KeyR');
      for (let tick = 0; tick < 120; tick++) {
        if (group.every((c, i) => c.frames.slice(offsets[i]).some((f) => f.message.t === 'campus-impact'))) break;
        await sleep(100);
      }
      await sleep(1400);
      return everyone(collectEffects, group);
    };
    const [, effects] = await Promise.all([
      everyone((c, i) => captureEffect(c, join(directory, label + '-' + letters[i])), group),
      release()
    ]);
    const events = group.map((c, i) =>
      c.frames
        .slice(offsets[i])
        .filter((f) => f.action === 'framereceived' && ['campus-shot', 'campus-impact'].includes(f.message.t))
        .map((f) => f.message)
    );
    for (const pair of events) {
      assert.deepEqual(
        pair.map((m) => m.t),
        ['campus-shot', 'campus-impact'],
        label
      );
      assert.equal(pair[0].id, pair[1].id);
      assert.deepEqual(pair, events[0]);
    }
    const [shot, impact] = events[0];
    const ids = await everyone(
      (c) => c.page.evaluate(() => window.__INHAGAME_P0__.online.transport.winter.sid),
      group
    );
    const hit = impact.hit ? letters[ids.indexOf(impact.hit)] : null;
    const event = {
      label,
      shooter: letters[ids.indexOf(shot.sid)],
      hit,
      views: events.length,
      origin: shot.origin,
      velocity: shot.velocity,
      at: impact.at,
      launchMs: shot.now,
      impactMs: impact.now,
      effects
    };
    report.shots.push(event);
    save();
    console.log(
      label,
      hit,
      impact.at,
      effects.map((e) => [e.puffs, !!e.flight])
    );
    assert.ok(
      effects.every((e) => e.puffs === 1),
      label + ' must produce exactly one burst on every connected view'
    );
    assert.equal(event.shooter, letters[group.indexOf(shooter)]);
    return event;
  }
  // A plays alone at the gate. B and C are already in the lawn room.
  {
    await everyone((c, i) =>
      arrive(c, i ? spots[i] : { x: -14, z: -76, distance: 3.5 }, i ? lawn : gate, i ? 1 : 0)
    );
    await choose(A, 'ride');
    await A.page.keyboard.down('KeyW');
    await A.page.waitForFunction(() => window.__INHAGAME_P0__.player.getLocalPosition().z < -77.8);
    await A.page.keyboard.up('KeyW');
    await A.page.keyboard.down('Space');
    await A.page.waitForFunction(() => !window.__INHAGAME_P0__.controller.groundMotion.speed, null, {
      timeout: 10000
    });
    await onScreen('01-solo-ride', [A]);
    await click(A.page, '#winter-free [data-op=campus-dismount]');
    await A.page.keyboard.up('Space');
    await choose(A, 'join');
    await aim(A, { x: -14, y: 0, z: -80 });
    assert.equal((await shoot('02-solo-throw', A, [A])).hit, null);
  }
  // Group up on the lawn. Everything after placement uses real HUD, keyboard and mouse actions.
  {
    await everyone((c, i) => arrive(c, spots[i], lawn, 2));
    await sleep(1300);
    await onScreen('03-before');
    await everyone((c) => choose(c, 'join'), [A, B]);
    await choose(A, 'ride');
    await A.page.keyboard.down('Space');
    await sleep(800);
    const mounted = await onScreen('04-mounted');
    assert.deepEqual(
      mounted.map((v) => v.joined),
      [true, true, false]
    );
    for (const v of mounted) assert.equal(v.models.filter((m) => m.sled).length, 1);
  }
  // B misses once deliberately, then releases while A is coasting downhill.
  {
    await aim(B, { x: 3, y: 0, z: -29 });
    assert.equal((await shoot('05-miss', B)).hit, null);
    await aim(B, { x: 6, y: 0.58, z: -26.2 });
    await everyone(followRider);
    const downhill = async () => {
      await A.page.keyboard.up('Space');
      await A.page.keyboard.down('KeyW');
      await A.page.waitForFunction(() => window.__INHAGAME_P0__.player.getLocalPosition().z < -24.65, null, {
        timeout: 6000
      });
      await A.page.keyboard.up('KeyW');
      await A.page.waitForFunction(() => window.__INHAGAME_P0__.player.getLocalPosition().z < -26.1, null, {
        timeout: 6000
      });
      report.observations.push({ label: '06-moving', views: await everyone(observe) });
    };
    const moving = shoot('06-downhill', B, clients, downhill);
    const brake = async () => {
      await A.page.waitForFunction(() => window.__INHAGAME_P0__.player.getLocalPosition().z < -30.2, null, {
        timeout: 15000
      });
      await A.page.keyboard.down('Space');
      await A.page.waitForFunction(() => !window.__INHAGAME_P0__.controller.groundMotion.speed, null, {
        timeout: 10000
      });
      await sleep(900);
    };
    const [event] = await Promise.all([moving, brake()]);
    report.movingGaps = comparePositions(await everyone(c => c.page.evaluate(() => window.stopRiderTrace())));
    console.log('coasting', report.movingGaps);
    const stopped = await onScreen('07-braked');
    assert.ok(!event.hit || event.hit === 'A');
    if (!event.hit) {
      const { x, z } = stopped[0].models[0];
      await aim(B, { x, y: 0.48, z });
      assert.equal((await shoot('08-on-sled', B)).hit, 'A');
    }
  }
  // Confirm a trajectory through the spectator, then walk on from the actual dismount.
  {
    const watching = await observe(C);
    const spectator = watching.models[0];
    await aim(B, { x: spectator.x, y: spectator.y - 0.7, z: spectator.z });
    const thrown = await shoot('09-spectator', B);
    assert.equal(thrown.hit, null);
    const crossing = snowPosition(thrown, (1000 * (spectator.z - thrown.origin.z)) / thrown.velocity.z);
    assert.ok(
      Math.abs(crossing.x - spectator.x) < 0.3 && crossing.y > spectator.y - 1.15 && crossing.y < spectator.y - 0.15
    );
    const stillWatching = await observe(C);
    assert.ok(stillWatching.controls && !stillWatching.joined);
    assert.deepEqual([stillWatching.yaw, stillWatching.pitch], [watching.yaw, watching.pitch]);
    const here = (await observe(A)).models[0];
    await click(A.page, '#winter-free [data-op=campus-dismount]');
    await A.page.keyboard.up('Space');
    await sleep(900);
    const off = await onScreen('10-off');
    for (const view of off)
      assert.equal(
        view.models.some((m) => m.sled),
        false
      );
    assert.ok(Math.abs(here.z - off[0].models[0].z) < 0.02);
    await A.page.keyboard.down('KeyW');
    await A.page.waitForFunction((z) => window.__INHAGAME_P0__.player.getLocalPosition().z < z - 1, here.z, {
      timeout: 6000
    });
    await A.page.keyboard.up('KeyW');
    await C.page.keyboard.down('KeyW');
    await C.page.waitForFunction((x) => window.__INHAGAME_P0__.player.getLocalPosition().x < x - 0.8, spectator.x, {
      timeout: 6000
    });
    await C.page.keyboard.up('KeyW');
    await sleep(900);
    const after = await onScreen('11-walk');
    for (const view of after.slice(1))
      assert.ok(Math.abs(view.models.find((m) => m.name === '썰매').z - after[0].models[0].z) < 0.3);
  }
  // A stands behind the solid gate sign while B throws directly at the wall.
  {
    await everyone((c, i) => arrive(c, gateSpots[i], gate, 2));
    await sleep(1000);
    await everyone((c) => choose(c, 'join'), [A, B]);
    await onScreen('12-gate-wall');
    await aim(B, { x: -14, y: 0.48, z: -79 });
    const wall = await shoot('13-cover', B);
    assert.equal(wall.hit, null);
    assert.ok(Math.abs(wall.at.z + 82.96) < 0.3);
  }
  {
    // Next initial pose: back to the thin gate wall, right hand at its edge.
    // The orbit looks up over the wall. The hand sweep should still burst immediately.
    await B.place({ x: -14, z: -83.14, yaw: 0, pitch: -0.28, distance: 3.5 });
    await B.page.evaluate(() => window.__INHAGAME_P0__.player.setLocalEulerAngles(0, 75, 0));
    await sleep(1200);
    await onScreen('14-near-hand');
    const close = await shoot('15-near-cover', B);
    assert.equal(close.hit, null);
    assert.ok(close.impactMs - close.launchMs < 30);
  }
  // Repeat at the much thinner inkyung_trunk_seat_0 collider.
  {
    const trees = [
      { x: 144.6, z: 35.15, yaw: Math.PI / 2, pitch: 0.36, distance: 3.7 },
      { x: 138.6, z: 35.15, yaw: -Math.PI / 2, pitch: 0.3, distance: 3.5 },
      { x: 141, z: 39, yaw: Math.PI, pitch: 0.32, distance: 4 }
    ];
    await everyone((c, i) => arrive(c, trees[i], 'AREA_INKYUNG_STUDENT_CENTER', 2));
    await sleep(1200);
    await everyone((c) => choose(c, 'join'), [A, B]);
    await onScreen('16-tree');
    const body = (await observe(A)).models[0];
    await aim(B, { x: body.x, y: body.y - 0.68, z: body.z });
    const tree = await shoot('17-tree-cover', B);
    assert.equal(tree.hit, null);
    assert.ok(Math.abs(tree.at.x - 141.37) < 0.3);
  }
  report.errors = clients.map((c) => c.errors.length);
  save();
  assert.deepEqual(report.errors, [0, 0, 0]);
}

const directory = resolve(process.argv[2] || 'campus-abc-evidence');
const campus = await startCampus();
const clients = [];
try {
  console.log('Chromium', campus.browser.version(), new Date().toISOString());
  // Boot sequentially in a smaller viewport so software rendering can finish initial loading.
  for (const nickname of ['썰매', '눈뭉치', '산책']) {
    const client = await campus.open(nickname, { viewport: { width: 480, height: 270 } });
    clients.push(client);
    console.log('Ready:', nickname);
  }
  await Promise.all(clients.map((c) => c.page.setViewportSize({ width: 960, height: 540 })));
  await exercise(clients, directory);
} finally {
  await campus.close();
}
