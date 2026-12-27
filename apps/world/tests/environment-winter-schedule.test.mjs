import test from 'node:test';
import assert from 'node:assert/strict';
import { worldScheduleAt, NPC_WORLD_PERIOD_MS } from '../npc-factory/npc-world-time-contract.mjs';
import { isWinterSlot, worldEnvironmentAt, weatherForWorldSchedule } from '../src/environment/environment-world-cycle.js';
import { createEnvironmentWorldTime } from '../src/environment/environment-world-time.js';
import { worldTimeHudPresentation } from '../src/hud/world-time-hud.js';

test('winter switches at KST midnight, including leap February', () => {
  for (const year of [2026, 2027, 2028]) {
    for (const [month, after] of [[11, true], [2, false]]) {
      const boundary = Date.UTC(year, month, 1, -9);
      assert.equal(isWinterSlot(worldScheduleAt(boundary - 1).slot), !after);
      assert.equal(isWinterSlot(worldScheduleAt(boundary).slot), after);
    }
  }
  assert.equal(isWinterSlot(undefined), false);
});

test('one year of slots preserves all precipitation windows and cloudy shoulders', () => {
  const levels = new Set();
  for (let t = Date.UTC(2026, 2, 1, -9); t < Date.UTC(2027, 2, 1, -9); t += NPC_WORLD_PERIOD_MS) {
    const s = worldScheduleAt(t);
    const at = offsetSeconds => ({ ...s, offsetSeconds });
    const { rainEvent: rain, snowEvent: snow, baseWeather } = worldEnvironmentAt(s);
    assert.ok(!rain.occurs || !snow.occurs);
    if (snow.occurs) {
      const m = new Date(t + 9 * 3600000).getUTCMonth();
      assert.ok([11, 0, 1].includes(m));
      levels.add(snow.level);
      assert.equal(snow.intensity, { light: 0.35, normal: 0.65, heavy: 1 }[snow.level]);
    }
    const event = snow.occurs ? snow : rain;
    if (!event.occurs) {
      assert.equal(weatherForWorldSchedule(at(450)), baseWeather);
      continue;
    }
    assert.ok(event.durationSeconds >= 180 && event.durationSeconds <= 420);
    const { startSeconds: a, endSeconds: b } = event;
    for (const offset of [a - 60, a - 0.001, b, b + 59.999]) {
      assert.equal(weatherForWorldSchedule(at(offset)), 'CLOUDY');
    }
    for (const offset of [a, b - 0.001]) {
      assert.equal(weatherForWorldSchedule(at(offset)), snow.occurs ? 'SNOW' : 'RAIN');
    }
    if (b + 60 < 900) assert.equal(weatherForWorldSchedule(at(b + 60)), baseWeather);
  }
  assert.deepEqual([...levels].sort(), ['heavy', 'light', 'normal']);
});

test('separate clocks, resume directly into another level, thaw and HUD', () => {
  let time = 1796211256000;
  const calls = [];
  const make = () => createEnvironmentWorldTime({
    clock: { now: () => time, refreshIfDue() {}, status: () => ({ state: 'SYNCED' }) },
    environment: { setTimeOfDay() {}, setWeather: (id, options) => calls.push([id, options.snowIntensity]) }
  });
  const first = make(), second = make();
  for (const [ms, intensity, label] of [[1796211256000, 0.35, '약설'], [1796269823000, 1, '폭설']]) {
    time = ms;
    first.update();
    second.update();
    assert.deepEqual(first.status().snowEvent, second.status().snowEvent);
    assert.deepEqual(calls.at(-1), ['SNOW', intensity]);
    assert.ok(worldTimeHudPresentation(first.status()).text.includes(label));
    const n = calls.length;
    first.update();
    assert.equal(calls.length, n);
  }
  const { snowEvent, offsetSeconds } = first.status();
  time += (snowEvent.endSeconds - offsetSeconds) * 1000;
  first.update();
  assert.deepEqual(calls.at(-1), ['CLOUDY', 0]);
  assert.ok(!worldTimeHudPresentation(first.status()).text.includes('폭설'));
});
