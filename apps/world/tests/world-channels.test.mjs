import test from 'node:test';
import assert from 'node:assert/strict';
import { worldScheduleAt } from '../npc-factory/npc-world-time-contract.mjs';
import { initialWorldChannel } from '../src/network/live-wire.js';
import { worldEnvironmentAt } from '../src/environment/environment-world-cycle.js';
import { createEnvironmentWorldTime } from '../src/environment/environment-world-time.js';
import { nullApp } from './helpers/anime-canal-app.mjs';

test('winter is explicit and unambiguous, extra launch options are allowed', () => {
  assert.equal(initialWorldChannel('?lobby=1&channel=winter'), 'winter');
  for (const search of ['', '?channel=normal', '?channel=summer', '?channel=winter&channel=normal',
    '?channel=winter/AREA_MAIN_GATE', '?campusUi=phone']) {
    assert.equal(initialWorldChannel(search), 'normal');
  }
});

test('winter shares the normal clock and sun, always snows in every month, and has no rain windows', () => {
  const levels = new Set();
  for (let month = 0; month < 12; month++) {
    for (let s = 0; s < 4500; s += 1) {
      const schedule = worldScheduleAt(Date.UTC(2027, month, 2) + s * 1000);
      const a = worldEnvironmentAt(schedule), b = worldEnvironmentAt(schedule, true);
      assert.equal(b.weather, 'SNOW');
      assert.equal(b.snowEvent.active, true);
      assert.equal(b.rainEvent.occurs, false);
      assert.equal(b.phase, a.phase);
      assert.deepEqual(b.celestial, a.celestial);
      const elapsed = schedule.offsetSeconds;
      const intensity = elapsed < 300 ? 0.35 : elapsed < 600 ? 0.65 : elapsed < 720 ? 1 : 0.65;
      assert.equal(b.snowEvent.intensity, intensity);
      levels.add(b.snowEvent.level);
    }
  }
  assert.equal(levels.size, 3);
});

test('clock outage, first sync, heavy snow, holdover expiry and normal restoration', () => {
  let now = null;
  let scene = { targetWeather: 'RAIN', snowIntensity: 0 };
  const controller = createEnvironmentWorldTime({
    clock: { now: () => now, refreshIfDue() {} },
    environment: {
      status: () => scene, setTimeOfDay() {},
      setWeather: (targetWeather, options) => { scene = { targetWeather, ...options }; }
    }
  });
  controller.setWinterChannel(true);
  assert.deepEqual(scene, { targetWeather: 'SNOW', snowIntensity: 0.65, immediate: true });
  controller.setWinterChannel(false);
  assert.equal(scene.targetWeather, 'RAIN');
  controller.setWinterChannel(true);
  now = Date.UTC(2027, 6, 1, 0, 10);
  controller.update();
  assert.equal(scene.snowIntensity, 1);
  const original = worldEnvironmentAt(worldScheduleAt(now));
  now = null;
  controller.update();
  assert.equal(scene.targetWeather, 'SNOW');
  controller.setWinterChannel(false);
  assert.equal(scene.targetWeather, original.weather);
  assert.equal(controller.status().snowEvent.active, false);
  now = Date.UTC(2027, 6, 1, 0, 2);
  controller.setWinterChannel(true);
  assert.equal(scene.snowIntensity, 0.35);
  now += 315000;
  controller.update();
  assert.equal(scene.snowIntensity, 0.65);
  controller.setWinterChannel(false);
  assert.equal(scene.targetWeather, worldEnvironmentAt(worldScheduleAt(now)).weather);
});

test('snow fields start full, survive long stalls, do not transfer tracks or snow into normal', async () => {
  const { pc, app } = await nullApp();
  const { createSnowWeatherEffects } = await import('../src/environment/snow-weather-effects.js');
  const root = new pc.Entity('winter-test');
  app.root.addChild(root);
  let x = 0, strength = 0;
  const snow = createSnowWeatherEffects({ app, root, getGraphicsTier: () => 'low',
    getPlayerPosition: () => ({ x, y: 1, z: 0 }), getSnowIntensity: () => strength });
  snow.update(1);
  assert.equal(snow.getAccumulation(), 0);
  for (let i = 0; i < 5; i++) {
    strength = 0.35;
    snow.setWinterChannel(true);
    assert.equal(snow.getAccumulation(), 1);
    for (let j = 0; j < 8; j++) { x += 0.3; snow.update(0.1); }
    assert.equal(snow.status().footprintDrawMeshes, 1);
    strength = 0;
    snow.update(1000);
    assert.equal(snow.getAccumulation(), 1);
    snow.setWinterChannel(false);
    assert.equal(snow.status().footprintDrawMeshes, 0);
    assert.equal(snow.getAccumulation(), 0);
  }
  strength = 1;
  snow.update(2);
  const partial = snow.getAccumulation();
  assert.ok(partial > 0 && partial < 1);
  snow.setWinterChannel(true);
  snow.setWinterChannel(false);
  assert.equal(snow.getAccumulation(), partial);
  snow.destroy();
  app.destroy();
});

test('preview rehearsal follows relay time, survives offline restore, and returns to normal exactly once', async t => {
  const { bindWorldChannels, winterAdmissionClosed } = await import('../src/ui/world-channels.js');
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000000 });
  let banner;
  const doc = Object.assign(new EventTarget(), {
    documentElement: { dataset: {} },
    createElement: () => ({ setAttribute() {} }),
    body: { append(element) { banner = element; } }, head: { append() {} },
    querySelector: () => null, querySelectorAll: () => []
  });
  let url, switches = 0, clears = 0, snow;
  const win = Object.assign(new EventTarget(), {
    setTimeout, clearTimeout,
    location: { hostname: 'localhost', href: 'http://localhost/campus/?lobby=1&channel=winter' },
    history: { replaceState(state, title, next) { url = String(next); } },
    fetch: async () => Response.json({ now: 5000, schedule: '6000,7000,8000' })
  });
  const online = { channel: 'winter', switchChannel(next) { switches++; this.channel = next; return true; } };
  bindWorldChannels({
    doc, win, online, environmentWorldTime: { setWinterChannel() {} },
    snowWeatherEffects: { setWinterChannel(on) { snow = on; } },
    unavailable: () => 'outside', clearSocial: () => { clears++; }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(banner.hidden, true);
  t.mock.timers.tick(1000);
  assert.match(banner.textContent, /KST/);
  assert.equal(winterAdmissionClosed(doc), false);
  win.dispatchEvent(new Event('offline'));
  t.mock.timers.tick(1000);
  assert.equal(winterAdmissionClosed(doc), true);
  assert.equal(online.channel, 'winter');
  assert.match(banner.textContent, /신규 입장 마감/);
  t.mock.timers.setTime(1003100);
  win.dispatchEvent(new Event('pageshow'));
  win.dispatchEvent(new Event('pageshow'));
  assert.equal(online.channel, 'normal');
  assert.equal(url, 'http://localhost/campus/?lobby=1');
  assert.equal(snow, false);
  assert.equal(switches, 1);
  assert.equal(clears, 1);
});
