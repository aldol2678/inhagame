// W06: on a local, isolated workerd + full release campus. Two synthetic browser contexts.
// Only initial locations and the spectator's viewpoint are staged. The rider crosses on W.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startCampus } from './campus-clients.mjs';

const dir = process.env.WINTER_SHOTS;
if (dir) mkdirSync(dir, { recursive: true });
const campus = await startCampus();
const report = { chromium: campus.browser.version(), events: [] };
function log(event, data) {
  report.events.push({ event, time: new Date(), ...data });
  console.log(JSON.stringify(report.events.at(-1)));
  if (dir) writeFileSync(join(dir, 'rejoin.json'), JSON.stringify(report, null, 2));
}
const lawn = 'AREA_CENTRAL_LAWN', gate = 'AREA_MAIN_GATE';
const viewport = { width: 480, height: 270 };
const display = { width: 960, height: 540 };
const shot = async (c, name) => dir && c.shot(join(dir, name + '.png'));
const room = (c, zone) => c.page.waitForFunction(zone => {
  const { online } = window.__INHAGAME_P0__;
  return online?.transport.winter?.zone === zone && online.transport.winter.scene?.campus === 1;
}, zone, { timeout: 25_000 });
const state = c => c.page.evaluate(() => {
  const { player, controller, online } = window.__INHAGAME_P0__;
  const body = entity => ({
    xyz: entity.getLocalPosition().toArray().map(n => +n.toFixed(3)),
    sled: !!entity.findByName('Rider_WinterSled')?.enabled
  });
  return {
    ...body(player), remotes: player.parent.findByTag('remote-player').map(body),
    channel: online.channel, zone: online.status().placeZone, joined: !!online.transport.winter?.consent?.enabled,
    connected: online.status().state, input: controller.inputEnabled,
    hud: !!document.querySelector('#winter-free:not([hidden])')
  };
});
const observe = c => c.page.waitForFunction(() => {
  const peers = window.__INHAGAME_P0__.player.parent.findByTag('remote-player');
  return peers.length === 1 && peers[0].findByName('Rider_WinterSled')?.enabled;
}, null, { timeout: 20_000 });
async function select(c, op) {
  const { page } = c;
  if (await page.evaluate(() => !!document.pointerLockElement)) {
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForFunction(() => !document.pointerLockElement);
  }
  await page.click('#winter-play > button', { timeout: 15_000 });
  await page.click('#winter-panel [data-op=campus-' + op + ']', { timeout: 15_000 });
  await page.waitForFunction(action => {
    const { player, online } = window.__INHAGAME_P0__;
    return action === 'join' ? online.transport.winter?.consent?.enabled :
      player.findByName('Rider_WinterSled')?.enabled;
  }, op, { timeout: 12_000 });
}

let rider, observer;
try {
  rider = await campus.open('눈길탑승', { viewport });
  await rider.page.setViewportSize(display);
  await rider.place({ x: 6, z: -53, distance: 4 });
  await room(rider, lawn);
  await select(rider, 'join');
  await select(rider, 'ride');
  const original = await rider.page.evaluateHandle(() => window.__INHAGAME_P0__.online.transport.winter);
  log('board', await state(rider));

  observer = await campus.open('눈길산책', { viewport });
  const arrive = async () => {
    await observer.page.setViewportSize(display);
    await observer.place({ x: 9, z: -53, yaw: Math.PI / 2, distance: 3.8 });
    await room(observer, lawn);
    await observe(observer);
  };
  await arrive();
  await observer.page.waitForFunction(() => {
    const remote = document.querySelector('.remote-nameplate[data-sled-behind-label]');
    return remote && getComputedStyle(remote).visibility === 'visible' &&
      getComputedStyle(document.querySelector('#nameplate')).visibility === 'hidden';
  });
  log('late', { ...await state(observer), localLabelClear:true });
  await shot(observer, 'late');
  await observer.page.setViewportSize(viewport);
  await observer.page.reload({ waitUntil: 'domcontentloaded' });
  await observer.enter();
  await arrive();
  const refreshed = await state(observer);
  assert.ok(!refreshed.joined && !refreshed.sled && refreshed.remotes.length === 1);
  log('reload', refreshed);

  const { page } = rider;
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__INHAGAME_P0__.player.getLocalPosition().z < -63, null, { timeout: 15_000 });
  await page.keyboard.up('w');
  await page.keyboard.down('Space');
  await room(rider, gate);
  await page.waitForFunction(() => {
    const { controller, online } = window.__INHAGAME_P0__;
    return controller.groundMotion.speed === 0 && online.transport.winter?.consent?.enabled;
  }, null, { timeout: 10_000 });
  await page.keyboard.up('Space');
  await observer.page.waitForFunction(() => window.__INHAGAME_P0__.online.status().avatars === 0);
  await observer.page.waitForFunction(() => getComputedStyle(document.querySelector('#nameplate')).visibility === 'visible');
  const moved = await state(rider), empty = await state(observer);
  assert.ok(moved.sled && moved.input && moved.xyz[2] < -63 && empty.remotes.length === 0);
  const stale = await page.evaluate(old => window.__INHAGAME_P0__.online.transport
    .sendWinter(old, { op: 'campus-join', enabled: false, seq: 99 }), original);
  assert.equal(stale, false);
  await original.dispose();
  log('handoff', { moved, empty, staleCommandSent: stale });
  await observer.place({ x: 9, z: moved.xyz[2], yaw: Math.PI / 2, distance: 3.8 });
  await room(observer, gate);
  await observe(observer);
  log('restored-at-gate', await state(observer));
  await shot(observer, 'gate');
  await observer.context.close();

  // Browser offline triggers the real transport loss callback. Reconfigure only this local
  // workerd while offline, then use the browser's online event to fetch the new schedule.
  const opens = await page.evaluate(() => window.__INHAGAME_P0__.online.transport.stats.opened);
  await rider.context.setOffline(true);
  await page.waitForFunction(() => {
    const { player, controller } = window.__INHAGAME_P0__;
    return !controller.onSled && !player.findByName('Rider_WinterSled')?.enabled;
  }, null, { timeout: 10_000 });
  log('offline', await state(rider));
  const now = Date.now();
  await campus.stack.setLive('1', [now - 1000, now + 25_000, now + 30_000].join(','));
  await rider.context.setOffline(false);
  await room(rider, gate);
  await page.waitForSelector('#winter-notice:visible', { timeout: 10_000 });
  const fresh = await state(rider);
  assert.ok(!fresh.sled && !fresh.joined && fresh.input);
  assert.ok(await page.evaluate(() => window.__INHAGAME_P0__.online.transport.stats.opened) > opens);
  log('new-socket', fresh);
  await select(rider, 'join');
  await select(rider, 'ride');
  log('reboarded', await state(rider));
  await page.waitForFunction(() => {
    const { controller, online } = window.__INHAGAME_P0__;
    return online.channel === 'normal' && online.status().state === 'ONLINE' &&
      !controller.mounted && !document.querySelector('#winter-free:not([hidden])');
  }, null, { timeout: 50_000 });
  const normal = await state(rider);
  assert.ok(!normal.joined && !normal.sled && normal.input);
  await page.keyboard.down('w');
  await page.waitForFunction(z => window.__INHAGAME_P0__.player.getLocalPosition().z < z - .4, normal.xyz[2]);
  await page.keyboard.up('w');
  log('ended', { normal, walking: await state(rider), pageErrors: rider.errors.length + observer.errors.length });
  await shot(rider, 'normal');
  assert.deepEqual([...rider.errors, ...observer.errors], []);
} catch (error) {
  log('failure', { error: error.message.slice(0, 250), rider: rider && await state(rider).catch(() => null),
    observer: observer && await state(observer).catch(() => null) });
  if (rider) await shot(rider, 'failure');
  throw error;
} finally { await campus.close(); }
