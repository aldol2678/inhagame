import {
  ANIME_CANAL_LIGHT_ROWS as EVENING, ANIME_CANAL_MORNING_ROWS as MORNING,
  ANIME_CANAL_OVERCAST as OVERCAST, linear
} from './palette.js';

// Turns the shared clock and weather into one set of light values. Pure maths:
// it reads what the environment director already decided and never drives it.

const RAD = Math.PI / 180;
const clamp01 = value => Math.min(1, Math.max(0, value));
export const ease = (from, to, value) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const isColor = value => typeof value === 'string';
const prepare = rows => rows.map(row => Object.fromEntries(
  Object.entries(row).map(([key, value]) => [key, isColor(value) ? linear(value) : value])));

const evening = prepare([EVENING.night, EVENING.dusk, EVENING.sunset, EVENING.golden, EVENING.day]);
const morning = prepare([EVENING.night, MORNING.dusk, MORNING.sunset, EVENING.golden, EVENING.day]);
const closed = { day: prepare([OVERCAST.day])[0], night: prepare([OVERCAST.night])[0] };

const mix = (a, b, t) => a + (b - a) * t;
const mixColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Direction from the ground to the sun for the director's Euler angles (render space). */
export function sunDirection([pitch, yaw]) {
  const s = Math.sin(pitch * RAD);
  return [s * Math.sin(yaw * RAD), Math.cos(pitch * RAD), s * Math.cos(yaw * RAD)];
}

function rowAt(altitude, isMorning) {
  const rows = isMorning ? morning : evening;
  if (altitude <= rows[0].altitude) return { ...rows[0] };
  for (let i = 1; i < rows.length; i++) {
    if (altitude > rows[i].altitude) continue;
    const a = rows[i - 1], b = rows[i], t = ease(a.altitude, b.altitude, altitude), out = {};
    for (const key of Object.keys(a)) out[key] = Array.isArray(a[key]) ? mixColor(a[key], b[key], t) : mix(a[key], b[key], t);
    return out;
  }
  return { ...rows.at(-1) };
}

/**
 * @param {object} lighting copyVisualLightingState() of the environment director
 * @param {object} atmosphere copyVisualAtmosphereState() of the environment director
 * @param {{ snow?: number, wetness?: number }} ground
 */
export function animeCanalLightState(lighting, atmosphere, { snow = 0, wetness = 0 } = {}) {
  const [pitch, yaw] = lighting.sunEuler;
  const sun = sunDirection(lighting.sunEuler);
  const altitude = Math.asin(Math.min(1, Math.max(-1, sun[1]))) / RAD;
  const azimuth = ((yaw % 360) + 360) % 360;
  const light = rowAt(altitude, azimuth < 180);
  const daylight = ease(-8, 8, altitude);

  // Closed cloud flattens colour and shadow; it never makes the ground black.
  const cover = clamp01(atmosphere.cloudCover ?? 0);
  const overcast = ease(.40, .95, cover);
  const grey = {};
  for (const key of ['zenith', 'horizon', 'cloud', 'cloudLow', 'haze', 'key', 'fill'])
    grey[key] = mixColor(closed.night[key], closed.day[key], daylight);
  const warmth = .30 * ease(-6, 4, altitude) * (1 - ease(10, 26, altitude));
  for (const key of ['horizon', 'cloud', 'haze', 'zenith']) grey[key] = mixColor(grey[key], light.horizon, warmth);
  light.zenith = mixColor(light.zenith, grey.zenith, overcast * .92);
  light.mid = mixColor(light.mid, mixColor(grey.zenith, grey.horizon, .5), overcast * .92);
  light.horizon = mixColor(light.horizon, grey.horizon, overcast * .90);
  light.horizonSun = mixColor(light.horizonSun, grey.horizon, overcast * .90);
  light.cloudLit = mixColor(light.cloudLit, grey.cloud, overcast * .85);
  light.cloudMid = mixColor(light.cloudMid, mixColor(grey.cloud, grey.cloudLow, .45), overcast * .85);
  light.cloudLow = mixColor(light.cloudLow, grey.cloudLow, overcast * .85);
  light.haze = mixColor(light.haze, grey.haze, overcast * .90);
  light.wallLit = mixColor(light.wallLit, mixColor(light.wallLit, light.wallShade, .45), overcast);
  light.key = mixColor(light.key, grey.key, overcast * .85);
  light.keyStrength *= mix(1, .52, overcast);
  light.skyFill = mixColor(light.skyFill, grey.fill, overcast * .7).map(v => v * mix(1, 1.16, overcast));
  light.groundFill = mixColor(light.groundFill, grey.fill, overcast * .5).map(v => v * mix(1, 1.05, overcast));
  light.shadow *= mix(1, .32, overcast);
  light.stars *= 1 - overcast;
  light.lamps = Math.max(light.lamps, clamp01(lighting.artificialLightFactor ?? 0));

  // The sun hands over to the moon while both are weak, so the light never jumps.
  const moonUp = ease(-7, -13, altitude);
  const sunUp = ease(-6.5, -2, altitude);
  const moon = [-sun[0], -sun[1], -sun[2]];
  const byMoon = moonUp > 0;
  light.keyStrength *= byMoon ? moonUp : sunUp;
  light.shadow *= byMoon ? moonUp : sunUp;

  const fogEnd = atmosphere.fogEnd ?? 700;
  const thick = atmosphere.fogType === 'linear' ? 1 - ease(150, 640, fogEnd) : 0;
  return {
    ...light,
    altitude, daylight, overcast, cover, sun, moon,
    keyDirection: byMoon ? moon : sun,
    keyEuler: byMoon ? [180 - pitch, yaw + 180, 0] : [pitch, yaw, 0],
    byMoon, thick,
    fogStart: mix(46, atmosphere.fogStart ?? 46, thick),
    fogEnd: mix(1180, fogEnd, thick),
    rain: clamp01(atmosphere.rainIntensity ?? 0),
    snow: clamp01(snow),
    wetness: clamp01(wetness)
  };
}
