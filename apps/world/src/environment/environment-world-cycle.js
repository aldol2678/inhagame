import { NPC_WORLD_CYCLE_MINUTES, NPC_WORLD_EPOCH_MS, NPC_WORLD_PERIOD_MS } from '../../npc-factory/npc-world-time-contract.mjs';

const clamp01 = value => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
const wrapDegrees = value => ((Number(value) % 360) + 360) % 360;
const WORLD_PERIOD_SECONDS = NPC_WORLD_PERIOD_MS / 1000;
const RAIN_MIN_SECONDS = 3 * 60;
const RAIN_MAX_SECONDS = 7 * 60;
const RAIN_CLOUD_LEAD_SECONDS = 60;
const RAIN_CLOUD_TRAIL_SECONDS = 60;

const phase = (id, startMinute, endMinute, environmentTime) => Object.freeze({
  id, startMinute, endMinute, environmentTime
});

export const WORLD_VISUAL_PHASES = Object.freeze([
  phase('dawn', 0, 4, 'DAWN'),
  phase('morning', 4, 15, 'DAY'),
  phase('day', 15, 40, 'DAY'),
  phase('afternoon', 40, 50, 'DAY'),
  phase('golden_hour', 50, 54, 'GOLDEN_HOUR'),
  phase('sunset', 54, 58, 'SUNSET'),
  phase('dusk', 58, 60, 'DUSK'),
  phase('night', 60, NPC_WORLD_CYCLE_MINUTES, 'NIGHT')
]);

// Base weather excludes precipitation. Rain or snow is a shorter event layered inside each
// authoritative 15-minute world period, so a rainy period is never 15 minutes
// of uninterrupted precipitation.
export const BASE_WEATHER_WEIGHTS_BY_WORLD_PERIOD = Object.freeze({
  morning: Object.freeze([
    ['CLEAR', 0.526], ['CLOUDY', 0.295], ['FOG', 0.179]
  ]),
  class_time: Object.freeze([
    ['CLEAR', 0.625], ['CLOUDY', 0.341], ['FOG', 0.034]
  ]),
  lunch: Object.freeze([
    ['CLEAR', 0.667], ['CLOUDY', 0.311], ['FOG', 0.022]
  ]),
  evening: Object.freeze([
    ['CLEAR', 0.591], ['CLOUDY', 0.386], ['FOG', 0.023]
  ]),
  night: Object.freeze([
    ['CLEAR', 0.488], ['CLOUDY', 0.442], ['FOG', 0.070]
  ])
});

// Event incidence is intentionally higher than the old whole-period RAIN
// probability because each event lasts only 3..7 of the 15 minutes. With an
// average duration of five minutes, expected precipitation time remains approximately
// 5% / 12% / 10% / 12% / 14% across the five gameplay periods.
export const RAIN_EVENT_CHANCE_BY_WORLD_PERIOD = Object.freeze({
  morning: 0.15,
  class_time: 0.36,
  lunch: 0.30,
  evening: 0.36,
  night: 0.42
});

function cycleMinute(cycleSeconds) {
  const cycleSecondsMax = NPC_WORLD_CYCLE_MINUTES * 60;
  const wrapped = ((Number(cycleSeconds) % cycleSecondsMax) + cycleSecondsMax) % cycleSecondsMax;
  return wrapped / 60;
}

export function visualPhaseAtCycleSeconds(cycleSeconds) {
  const minute = cycleMinute(cycleSeconds);
  const selected = WORLD_VISUAL_PHASES.find(item =>
    minute >= item.startMinute && minute < item.endMinute
  ) ?? WORLD_VISUAL_PHASES[WORLD_VISUAL_PHASES.length - 1];
  const duration = selected.endMinute - selected.startMinute;
  return Object.freeze({
    id: selected.id,
    environmentTime: selected.environmentTime,
    cycleMinute: minute,
    progress: duration > 0 ? clamp01((minute - selected.startMinute) / duration) : 1
  });
}

export function solarHourAtCycleSeconds(cycleSeconds) {
  const minute = cycleMinute(cycleSeconds);
  // 0..60 real minutes model 06:00..18:00; the 15-minute night compresses
  // 18:00..06:00 so NPC cadence stays untouched while celestial motion continues.
  return minute < 60
    ? 6 + minute * 0.2
    : 18 + (minute - 60) * 0.8;
}

export function celestialPoseAtCycleSeconds(cycleSeconds) {
  const solarHour = solarHourAtCycleSeconds(cycleSeconds);
  const solarAngle = ((solarHour - 6) / 12) * Math.PI;
  const sine = Math.sin(solarAngle);
  const sunAltitudeDegrees = sine >= 0 ? 60 * sine : 45 * sine;
  const sunAzimuthDegrees = wrapDegrees(90 + ((solarHour - 6) / 12) * 180);
  const moonAltitudeDegrees = -sunAltitudeDegrees;
  const moonAzimuthDegrees = wrapDegrees(sunAzimuthDegrees + 180);

  return Object.freeze({
    solarHour,
    sunAltitudeDegrees,
    sunAzimuthDegrees,
    sunEuler: Object.freeze([
      90 - sunAltitudeDegrees,
      sunAzimuthDegrees,
      0
    ]),
    moonAltitudeDegrees,
    moonAzimuthDegrees
  });
}

function deterministicUnit(slot, salt = 0) {
  let x = ((Number(slot) >>> 0) ^ Math.imul((Number(salt) >>> 0) + 1, 0x9e3779b9)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 0x100000000;
}

function weightedWeather(weights, roll) {
  let cursor = 0;
  for (const [weather, weight] of weights) {
    cursor += weight;
    if (roll < cursor) return weather;
  }
  return weights[weights.length - 1][0];
}

export function baseWeatherForWorldSchedule(schedule) {
  const weights = BASE_WEATHER_WEIGHTS_BY_WORLD_PERIOD[schedule?.period] ??
    BASE_WEATHER_WEIGHTS_BY_WORLD_PERIOD.class_time;
  return weightedWeather(weights, deterministicUnit(schedule?.slot ?? 0, 11));
}

function precipitationWindow(schedule) {
  const period = String(schedule?.period ?? 'class_time');
  const chance = RAIN_EVENT_CHANCE_BY_WORLD_PERIOD[period] ??
    RAIN_EVENT_CHANCE_BY_WORLD_PERIOD.class_time;
  const slot = schedule?.slot ?? 0;
  const occurs = deterministicUnit(slot, 23) < chance;

  if (!occurs) return NO_EVENT;

  const durationSeconds = Math.round(
    RAIN_MIN_SECONDS +
    deterministicUnit(slot, 29) * (RAIN_MAX_SECONDS - RAIN_MIN_SECONDS)
  );
  const availableStartSpan = Math.max(
    0,
    WORLD_PERIOD_SECONDS - durationSeconds - RAIN_CLOUD_LEAD_SECONDS - RAIN_CLOUD_TRAIL_SECONDS
  );
  const startSeconds = Math.round(
    RAIN_CLOUD_LEAD_SECONDS + deterministicUnit(slot, 31) * availableStartSpan
  );
  const endSeconds = startSeconds + durationSeconds;
  const offsetSeconds = Math.max(0, Number(schedule?.offsetSeconds) || 0);

  return Object.freeze({
    occurs: true,
    active: offsetSeconds >= startSeconds && offsetSeconds < endSeconds,
    cloudLeadActive:
      offsetSeconds >= Math.max(0, startSeconds - RAIN_CLOUD_LEAD_SECONDS) &&
      offsetSeconds < startSeconds,
    cloudTrailActive:
      offsetSeconds >= endSeconds &&
      offsetSeconds < Math.min(WORLD_PERIOD_SECONDS, endSeconds + RAIN_CLOUD_TRAIL_SECONDS),
    startSeconds,
    endSeconds,
    durationSeconds
  });
}

// KST midnight aligns with a shared 15-minute slot. No client clock or locale.
export function isWinterSlot(slot) {
  if (!Number.isSafeInteger(slot) || slot < 0) return false;
  const month = new Date(NPC_WORLD_EPOCH_MS + slot * NPC_WORLD_PERIOD_MS + 9 * 3600000).getUTCMonth();
  return month === 11 || month === 0 || month === 1;
}

const NO_EVENT = Object.freeze({
  occurs: false, active: false, cloudLeadActive: false, cloudTrailActive: false,
  startSeconds: null, endSeconds: null, durationSeconds: 0
});
const SNOW_LEVELS = Object.freeze([
  Object.freeze({ level: 'light', intensity: 0.35 }),
  Object.freeze({ level: 'normal', intensity: 0.65 }),
  Object.freeze({ level: 'heavy', intensity: 1 })
]);

function precipitation(schedule) {
  const event = precipitationWindow(schedule);
  const slot = schedule?.slot;
  if (event.occurs && isWinterSlot(slot) && deterministicUnit(slot, 41) < 0.70) {
    const roll = deterministicUnit(slot, 43);
    const level = SNOW_LEVELS[roll < 0.45 ? 0 : roll < 0.85 ? 1 : 2];
    return { rainEvent: NO_EVENT, snowEvent: Object.freeze({ ...event, ...level }) };
  }
  return { rainEvent: event, snowEvent: NO_EVENT };
}

export function rainEventForWorldSchedule(schedule) {
  return precipitation(schedule).rainEvent;
}

function scheduledWeather(schedule) {
  const { rainEvent, snowEvent } = precipitation(schedule);
  const baseWeather = baseWeatherForWorldSchedule(schedule);
  const event = snowEvent.occurs ? snowEvent : rainEvent;
  const weather = event.active ? (snowEvent.active ? 'SNOW' : 'RAIN')
    : event.cloudLeadActive || event.cloudTrailActive ? 'CLOUDY' : baseWeather;
  return { weather, baseWeather, rainEvent, snowEvent };
}

export function weatherForWorldSchedule(schedule) {
  return scheduledWeather(schedule).weather;
}

// A complete 15-minute world period. Keep daylight, NPCs and the server
// clock shared, but never schedule rain, a clear gap or a local timer here.
function winterStage(start, end, level) {
  return Object.freeze({
    weather: 'SNOW', baseWeather: 'SNOW', rainEvent: NO_EVENT,
    snowEvent: Object.freeze({
      occurs: true, active: true, cloudLeadActive: false, cloudTrailActive: false,
      startSeconds: start, endSeconds: end, durationSeconds: end - start, ...SNOW_LEVELS[level]
    })
  });
}
const WINTER_STAGES = [
  winterStage(0, 300, 0), winterStage(300, 600, 1),
  winterStage(600, 720, 2), winterStage(720, WORLD_PERIOD_SECONDS, 1)
];

export function winterWeatherAt(schedule) {
  if (!Number.isFinite(schedule?.offsetSeconds)) return WINTER_STAGES[1];
  return WINTER_STAGES.find(stage => schedule.offsetSeconds < stage.snowEvent.endSeconds) ?? WINTER_STAGES[0];
}

export function worldEnvironmentAt(schedule, winter = false) {
  const visual = visualPhaseAtCycleSeconds(schedule?.cycleSeconds ?? 0);
  return Object.freeze({
    phase: visual.id,
    phaseProgress: visual.progress,
    cycleMinute: visual.cycleMinute,
    environmentTime: visual.environmentTime,
    ...(winter ? winterWeatherAt(schedule) : scheduledWeather(schedule)),
    celestial: celestialPoseAtCycleSeconds(schedule?.cycleSeconds ?? 0)
  });
}
