import * as pc from 'playcanvas';
import { animeCanalLightState, ease } from './light-state.js';
import { NO_FOG } from './lift-shader.js';
import { linear } from './palette.js';

const mix = (a, b, t) => a + (b - a) * t;
const toSrgb = v => Math.max(0, v) ** (1 / 2.2);
// The engine's plain materials dim a flat floor by the sun angle; the anime
// materials do not. This keeps both at a similar brightness.
const PLAIN_LIGHT_GAIN = 1.42;
const LAMP = linear('#ffb765').map(v => v * 1.15);

/**
 * Writes the mixed light into the scene each frame, after the environment
 * director. At weight 0 it writes the director's own values once and stops.
 */
export function createAnimeLightRig({ app, lightEntity, environment, getSnow = () => 0 }) {
  const { scene } = app, scope = app.graphicsDevice.scope;
  // Double buffer: an environment callback may partly fill its output then fail.
  // Never overwrite the last complete base/atmosphere pair used for rollback.
  let base = {}, atmosphere = {}, nextBase = {}, nextAtmosphere = {};
  const color = new pc.Color();
  const ids = new Map();
  const set = (name, value) => {
    if (!ids.has(name)) ids.set(name, scope.resolve(name));
    ids.get(name).setValue(value);
  };
  let active = false, state = null, drift = 0;

  function restore() {
    const light = lightEntity.light, k = base.ambientLightScale ?? 1;
    const restoreAll = [
      () => scene.ambientLight.set(...base.ambientColor.map(v => v * k)),
      () => { scene.exposure = base.exposure; },
      () => { light.color.set(...base.sunColor); light.color = light.color; },
      () => { light.intensity = base.sunIntensity * (base.sunLightScale ?? 1); },
      () => { light.shadowIntensity = base.shadowIntensity; },
      () => lightEntity.setEulerAngles(...base.sunEuler),
      () => { scene.fog.type = atmosphere.fogType; },
      () => scene.fog.color.set(...atmosphere.fogColor),
      () => { scene.fog.start = atmosphere.fogStart; },
      () => { scene.fog.end = atmosphere.fogEnd; }
    ];
    // Do not call the same potentially failed environment provider during rollback.
    // One engine property failure must not prevent the others being restored.
    let firstError;
    for (const work of restoreAll) {
      try { work(); } catch (error) { firstError ??= error; }
    }
    active = false;
    if (firstError) throw firstError;
  }

  /** `aloft` is how high the camera is above the ground: from up there the far town lies behind more air. */
  function uniforms(dt, wind, aloft) {
    drift = (drift + Math.max(0, Math.min(dt, .1)) * .00022) % 1;
    set('uAcZenith', state.zenith); set('uAcMid', state.mid); set('uAcHorizon', state.horizon);
    set('uAcHorizonSun', state.horizonSun); set('uAcSunColor', state.disc);
    set('uAcCloudLit', state.cloudLit); set('uAcCloudMid', state.cloudMid); set('uAcCloudLow', state.cloudLow);
    set('uAcWallLit', state.wallLit); set('uAcWallShade', state.wallShade);
    set('uAcLeafLit', state.leafLit); set('uAcLeafDark', state.leafDark); set('uAcHaze', state.haze);
    const lamp = state.lamps;
    set('uAcWindow', [1.0 * lamp, .72 * lamp, .36 * lamp]);
    set('uAcSun', [...state.sun, state.sun[1] > -.10 ? Math.min(1, (state.sun[1] + .10) * 12) : 0]);
    set('uAcMoon', [...state.moon, Math.max(0, 1 - state.daylight * 1.6) * (1 - state.overcast) * (state.moon[1] > -.03 ? 1 : 0)]);
    set('uAcSkyMix', [state.overcast, state.stars, drift, state.thick * .92]);
    const height = Math.max(1, app.graphicsDevice.height), degreesPerPixel = 62 / height;
    set('uAcSkyLod', [Math.max(0, Math.log2(degreesPerPixel * 13) - .35), Math.max(0, Math.log2(degreesPerPixel * 7) - .5), 1.2 / height, .62 * ease(6, 46, aloft)]);
    set('uAcKeyDir', state.keyDirection);
    set('uAcKeyColor', state.key.map(v => v * state.keyStrength));
    const level = ease(-.02, .06, state.keyDirection[1]);
    set('uAcLand', [...state.skyFill.map((v, i) => (v + state.key[i] * state.keyStrength * level) * state.exposure), state.daylight]);
    set('uAcFar', [state.fogStart, state.fogEnd - state.fogStart]);
    set('uAcLampColor', LAMP);
    set('uAcLight', [state.shadow, 1 / PLAIN_LIGHT_GAIN, state.lamps, state.daylight]);
    set('uAcWeather', [state.wetness, state.snow, state.rain, state.overcast]);
    set('uAcWind', wind);
  }

  return {
    get state() { return state; },
    update(dt, weight, wind, aloft = 0) {
      environment.copyVisualLightingState(nextBase);
      environment.copyVisualAtmosphereState(nextAtmosphere);
      const nextState = animeCanalLightState(nextBase, nextAtmosphere, { snow: getSnow(), wetness: environment.wetnessFactor?.() ?? 0 });
      [base, nextBase] = [nextBase, base];
      [atmosphere, nextAtmosphere] = [nextAtmosphere, atmosphere];
      state = nextState;
      uniforms(dt, wind, aloft);
      // Indoors the light of the game itself comes back.
      const plainFill = base.ambientColor.map(v => (v * (base.ambientLightScale ?? 1)) ** 2.2);
      set('uAcFillSky', state.skyFill.map((v, i) => mix(plainFill[i], v, weight)));
      set('uAcFillGround', state.groundFill.map((v, i) => mix(plainFill[i], v, weight)));
      if (weight <= 0) { if (active) restore(); return state; }
      active = true;
      const light = lightEntity.light, ambientScale = base.ambientLightScale ?? 1;
      const fill = state.skyFill.map((v, i) => toSrgb(v * .56 + state.groundFill[i] * .44));
      scene.ambientLight.set(...fill.map((v, i) => mix(base.ambientColor[i] * ambientScale, v, weight)));
      scene.exposure = mix(base.exposure, state.exposure, weight);
      const key = state.key.map(toSrgb);
      color.set(...key.map((v, i) => mix(base.sunColor[i], v, weight)));
      light.color = color;
      const useMoon = state.byMoon && weight > .5;
      const target = state.byMoon ? (useMoon ? state.keyStrength * (weight - .5) * 2 : 0) : state.keyStrength;
      light.intensity = mix(base.sunIntensity * (base.sunLightScale ?? 1), target * PLAIN_LIGHT_GAIN, weight);
      light.shadowIntensity = mix(base.shadowIntensity, .62 * state.shadow + .10, weight);
      lightEntity.setEulerAngles(...(useMoon ? state.keyEuler : base.sunEuler));
      // One kind of fog all the time, see lift-shader.js.
      scene.fog.type = pc.FOG_LINEAR;
      const clear = atmosphere.fogType === 'linear' ? 0 : 1;
      scene.fog.color.set(...state.haze.map((v, i) => mix(atmosphere.fogColor[i], toSrgb(v), weight)));
      scene.fog.start = mix(clear ? NO_FOG.start : atmosphere.fogStart, state.fogStart, weight);
      scene.fog.end = mix(clear ? NO_FOG.end : atmosphere.fogEnd, state.fogEnd, weight);
      return state;
    },
    restore() { if (active) restore(); }
  };
}
