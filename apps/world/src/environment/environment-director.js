import {
  DEFAULT_ENVIRONMENT_TIME,
  environmentPreset,
  environmentLightingAtCycleSeconds,
  resolveEnvironmentTime
} from './environment-presets.js';
import {
  DEFAULT_ENVIRONMENT_WEATHER,
  environmentWeatherPreset,
  resolveEnvironmentWeather
} from './environment-weather.js';

const clamp01 = value => Math.min(1, Math.max(0, value));

function mutableFrame(source) {
  return {
    sunColor: [...source.sunColor],
    sunIntensity: source.sunIntensity,
    sunEuler: [...source.sunEuler],
    ambientColor: [...source.ambientColor],
    exposure: source.exposure,
    clearColor: [...source.clearColor],
    shadowIntensity: source.shadowIntensity,
    artificialLightFactor: source.artificialLightFactor
  };
}

function mutableFogFrame(source) {
  return {
    fogStart: source.fogStart,
    fogEnd: source.fogEnd,
    fogColorMix: source.fogColorMix,
    fogTint: [...source.fogTint],
    rainIntensity: source.rainIntensity,
    snowIntensity: source.snowIntensity,
    wetness: source.wetness,
    cloudCover: source.cloudCover,
    sunLightScale: source.sunLightScale,
    ambientLightScale: source.ambientLightScale
  };
}

function copyTuple(out, source) {
  for (let i = 0; i < out.length; i++) out[i] = source[i];
}

function copyFrame(out, source) {
  copyTuple(out.sunColor, source.sunColor);
  out.sunIntensity = source.sunIntensity;
  copyTuple(out.sunEuler, source.sunEuler);
  copyTuple(out.ambientColor, source.ambientColor);
  out.exposure = source.exposure;
  copyTuple(out.clearColor, source.clearColor);
  out.shadowIntensity = source.shadowIntensity;
  out.artificialLightFactor = source.artificialLightFactor;
}

function copyFogFrame(out, source) {
  out.fogStart = source.fogStart;
  out.fogEnd = source.fogEnd;
  out.fogColorMix = source.fogColorMix;
  copyTuple(out.fogTint, source.fogTint);
  out.rainIntensity = source.rainIntensity;
  out.snowIntensity = source.snowIntensity;
  out.wetness = source.wetness;
  out.cloudCover = source.cloudCover;
  out.sunLightScale = source.sunLightScale;
  out.ambientLightScale = source.ambientLightScale;
}

function mixTuple(out, from, to, t) {
  for (let i = 0; i < out.length; i++) out[i] = from[i] + (to[i] - from[i]) * t;
}

function mixFrame(out, from, to, t) {
  mixTuple(out.sunColor, from.sunColor, to.sunColor, t);
  out.sunIntensity = from.sunIntensity + (to.sunIntensity - from.sunIntensity) * t;
  mixTuple(out.sunEuler, from.sunEuler, to.sunEuler, t);
  mixTuple(out.ambientColor, from.ambientColor, to.ambientColor, t);
  out.exposure = from.exposure + (to.exposure - from.exposure) * t;
  mixTuple(out.clearColor, from.clearColor, to.clearColor, t);
  out.shadowIntensity = from.shadowIntensity + (to.shadowIntensity - from.shadowIntensity) * t;
  out.artificialLightFactor = from.artificialLightFactor + (to.artificialLightFactor - from.artificialLightFactor) * t;
}

function mixFogFrame(out, from, to, t) {
  out.fogStart = from.fogStart + (to.fogStart - from.fogStart) * t;
  out.fogEnd = from.fogEnd + (to.fogEnd - from.fogEnd) * t;
  out.fogColorMix = from.fogColorMix + (to.fogColorMix - from.fogColorMix) * t;
  mixTuple(out.fogTint, from.fogTint, to.fogTint, t);
  out.rainIntensity = from.rainIntensity + (to.rainIntensity - from.rainIntensity) * t;
  out.snowIntensity = from.snowIntensity + (to.snowIntensity - from.snowIntensity) * t;
  out.wetness = from.wetness + (to.wetness - from.wetness) * t;
  out.cloudCover = from.cloudCover + (to.cloudCover - from.cloudCover) * t;
  out.sunLightScale = from.sunLightScale + (to.sunLightScale - from.sunLightScale) * t;
  out.ambientLightScale = from.ambientLightScale + (to.ambientLightScale - from.ambientLightScale) * t;
}

function setColor(target, tuple) {
  target?.set?.(tuple[0], tuple[1], tuple[2]);
}

function mixFogColor(out, clearColor, fogTint, mix) {
  for (let i = 0; i < out.length; i++)
    out[i] = clearColor[i] + (fogTint[i] - clearColor[i]) * mix;
}

function applyFrame({ scene, lightEntity, camera }, frame, fogFrame, fogType, fogColor, celestialSunEuler = null) {
  if (scene?.ambientLight?.set) {
    scene.ambientLight.set(
      frame.ambientColor[0] * fogFrame.ambientLightScale,
      frame.ambientColor[1] * fogFrame.ambientLightScale,
      frame.ambientColor[2] * fogFrame.ambientLightScale
    );
  }
  if (scene) scene.exposure = frame.exposure;

  const light = lightEntity?.light;
  setColor(light?.color, frame.sunColor);
  if (light) {
    light.intensity = frame.sunIntensity * fogFrame.sunLightScale;
    light.shadowIntensity = frame.shadowIntensity;
  }
  lightEntity?.setEulerAngles?.(...(celestialSunEuler ?? frame.sunEuler));

  setColor(camera?.camera?.clearColor, frame.clearColor);

  const fog = scene?.fog;
  if (fog) {
    mixFogColor(fogColor, frame.clearColor, fogFrame.fogTint, fogFrame.fogColorMix);
    fog.type = fogType;
    setColor(fog.color, fogColor);
    fog.start = fogFrame.fogStart;
    fog.end = fogFrame.fogEnd;
    // P1 intentionally uses linear fog only; density remains inert for future EXP/EXP2 weather.
    fog.density = 0;
  }
}

export function createEnvironmentDirector({
  scene,
  lightEntity,
  camera,
  initialTime = DEFAULT_ENVIRONMENT_TIME,
  initialWeather = DEFAULT_ENVIRONMENT_WEATHER,
  transitionSeconds = 3,
  fogTransitionSeconds = 2.5
}) {
  const initialId = resolveEnvironmentTime(initialTime);
  const initialWeatherId = resolveEnvironmentWeather(initialWeather);
  const current = mutableFrame(environmentPreset(initialId));
  const from = mutableFrame(current);
  const target = mutableFrame(current);
  const fogCurrent = mutableFogFrame(environmentWeatherPreset(initialWeatherId));
  const fogFrom = mutableFogFrame(fogCurrent);
  const fogTarget = mutableFogFrame(fogCurrent);
  const fogColor = [0, 0, 0];
  const bindings = { scene, lightEntity, camera };

  let targetTime = initialId;
  let elapsed = Math.max(0, transitionSeconds);
  let progress = 1;

  let targetWeather = initialWeatherId;
  let fogElapsed = Math.max(0, fogTransitionSeconds);
  let fogProgress = 1;
  let fogType = environmentWeatherPreset(initialWeatherId).fogType;
  let celestialSunEuler = null;
  let lightingMode = 'preset';
  let worldTime = null;
  const worldLighting = {};

  function applyCurrentFrame() {
    if (lightingMode === 'world' && worldTime) {
      environmentLightingAtCycleSeconds(worldTime.cycleSeconds, worldLighting);
      current.sunIntensity = worldLighting.sunIntensity;
      current.exposure = worldLighting.exposure;
      current.shadowIntensity = worldLighting.shadowIntensity;
    }
    applyFrame(bindings, current, fogCurrent, fogType, fogColor, celestialSunEuler);
  }

  applyCurrentFrame();

  function setTimeOfDay(value, { immediate = false, worldDriven = false } = {}) {
    lightingMode = worldDriven ? 'world' : 'manual';
    targetTime = resolveEnvironmentTime(value);
    copyFrame(from, current);
    copyFrame(target, environmentPreset(targetTime));
    elapsed = 0;

    if (immediate || transitionSeconds <= 0) {
      copyFrame(current, target);
      progress = 1;
      applyCurrentFrame();
    } else {
      progress = 0;
    }
    return targetTime;
  }

  // Clock samples are authoritative, not a frame-delta accumulator. A manual
  // override can hold while the latest world time continues to be recorded.
  function setWorldTime(cycleSeconds, time, { immediate = false } = {}) {
    if (!Number.isFinite(cycleSeconds)) return false;
    worldTime = { cycleSeconds, time: resolveEnvironmentTime(time) };
    if (lightingMode === 'manual') return false;
    lightingMode = 'world';
    if (targetTime !== worldTime.time)
      setTimeOfDay(worldTime.time, { immediate, worldDriven: true });
    applyCurrentFrame();
    return true;
  }

  function resumeWorldTime({ immediate = false } = {}) {
    if (!worldTime) return false;
    lightingMode = 'world';
    setTimeOfDay(worldTime.time, { immediate, worldDriven: true });
    applyCurrentFrame();
    return true;
  }

  function setWeather(value, { immediate = false, snowIntensity = 1 } = {}) {
    targetWeather = resolveEnvironmentWeather(value);
    const next = environmentWeatherPreset(targetWeather);
    copyFogFrame(fogFrom, fogCurrent);
    copyFogFrame(fogTarget, next);
    if (targetWeather === 'SNOW' && Number.isFinite(snowIntensity)) {
      const strength = clamp01(snowIntensity);
      fogTarget.snowIntensity = strength;
      fogTarget.fogEnd += 160 * (1 - strength);
      fogTarget.fogColorMix *= 0.5 + 0.5 * strength;
    }
    fogElapsed = 0;

    // Enable the linear shader path before fading fog inward. When clearing,
    // keep it enabled until the fade-out reaches the canonical CLEAR frame.
    if (next.fogType !== 'none') fogType = next.fogType;

    if (immediate || fogTransitionSeconds <= 0) {
      copyFogFrame(fogCurrent, fogTarget);
      fogProgress = 1;
      fogType = next.fogType;
      applyCurrentFrame();
    } else {
      fogProgress = 0;
    }
    return targetWeather;
  }

  function setCelestialPose(value) {
    const next = value?.sunEuler;
    if (!Array.isArray(next) || next.length < 3 || next.slice(0, 3).some(item => !Number.isFinite(item)))
      return false;
    celestialSunEuler = next.slice(0, 3);
    applyCurrentFrame();
    return true;
  }

  function update(dt) {
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    let changed = false;

    if (progress < 1) {
      elapsed += safeDt;
      progress = clamp01(elapsed / transitionSeconds);
      if (progress >= 1) copyFrame(current, target);
      else mixFrame(current, from, target, progress);
      changed = true;
    }

    if (fogProgress < 1) {
      fogElapsed += safeDt;
      fogProgress = clamp01(fogElapsed / fogTransitionSeconds);
      if (fogProgress >= 1) {
        copyFogFrame(fogCurrent, fogTarget);
        fogType = environmentWeatherPreset(targetWeather).fogType;
      } else {
        mixFogFrame(fogCurrent, fogFrom, fogTarget, fogProgress);
      }
      changed = true;
    }

    if (changed) applyCurrentFrame();
    return changed;
  }

  function status() {
    return Object.freeze({
      targetTime,
      lightingMode,
      worldCycleSeconds: worldTime?.cycleSeconds ?? null,
      progress,
      settled: progress >= 1,
      exposure: current.exposure,
      artificialLightFactor: current.artificialLightFactor,
      targetWeather,
      weatherProgress: fogProgress,
      weatherSettled: fogProgress >= 1,
      fog: Object.freeze({
        type: fogType,
        start: fogCurrent.fogStart,
        end: fogCurrent.fogEnd,
        color: Object.freeze([...fogColor])
      }),
      rainIntensity: fogCurrent.rainIntensity,
      snowIntensity: fogCurrent.snowIntensity,
      wetness: fogCurrent.wetness,
      cloudCover: fogCurrent.cloudCover,
      sunLightScale: fogCurrent.sunLightScale,
      ambientLightScale: fogCurrent.ambientLightScale,
      celestialSunEuler: celestialSunEuler ? Object.freeze([...celestialSunEuler]) : null
    });
  }

  function artificialLightFactor() {
    return current.artificialLightFactor;
  }

  function rainIntensity() {
    return fogCurrent.rainIntensity;
  }

  function snowIntensity() {
    return fogCurrent.snowIntensity;
  }

  function wetnessFactor() {
    return fogCurrent.wetness;
  }

  function copyVisualAtmosphereState(out) {
    if (!out) return null;
    if (!Array.isArray(out.clearColor) || out.clearColor.length < 3) out.clearColor = [0, 0, 0];
    if (!Array.isArray(out.fogColor) || out.fogColor.length < 3) out.fogColor = [0, 0, 0];
    copyTuple(out.clearColor, current.clearColor);
    copyTuple(out.fogColor, fogColor);
    out.targetTime = targetTime;
    out.targetWeather = targetWeather;
    out.artificialLightFactor = current.artificialLightFactor;
    out.fogType = fogType;
    out.fogStart = fogCurrent.fogStart;
    out.fogEnd = fogCurrent.fogEnd;
    out.rainIntensity = fogCurrent.rainIntensity;
    out.snowIntensity = fogCurrent.snowIntensity;
    out.cloudCover = fogCurrent.cloudCover;
    return out;
  }

  function copyVisualLightingState(out) {
    if (!out) return null;
    if (!Array.isArray(out.sunColor) || out.sunColor.length < 3) out.sunColor = [0, 0, 0];
    if (!Array.isArray(out.sunEuler) || out.sunEuler.length < 3) out.sunEuler = [0, 0, 0];
    if (!Array.isArray(out.ambientColor) || out.ambientColor.length < 3) out.ambientColor = [0, 0, 0];
    copyTuple(out.sunColor, current.sunColor);
    copyTuple(out.sunEuler, celestialSunEuler ?? current.sunEuler);
    copyTuple(out.ambientColor, current.ambientColor);
    out.sunIntensity = current.sunIntensity;
    out.shadowIntensity = current.shadowIntensity;
    out.exposure = current.exposure;
    out.artificialLightFactor = current.artificialLightFactor;
    out.sunLightScale = fogCurrent.sunLightScale;
    out.ambientLightScale = fogCurrent.ambientLightScale;
    return out;
  }

  function copySkyVisualState(out) {
    if (!out) return null;
    if (!Array.isArray(out.sunColor) || out.sunColor.length < 3) out.sunColor = [0, 0, 0];
    if (!Array.isArray(out.sunEuler) || out.sunEuler.length < 3) out.sunEuler = [0, 0, 0];
    copyTuple(out.sunColor, current.sunColor);
    copyTuple(out.sunEuler, celestialSunEuler ?? current.sunEuler);
    out.sunIntensity = current.sunIntensity;
    out.artificialLightFactor = current.artificialLightFactor;
    out.rainIntensity = fogCurrent.rainIntensity;
    out.snowIntensity = fogCurrent.snowIntensity;
    out.cloudCover = fogCurrent.cloudCover;
    out.sunLightScale = fogCurrent.sunLightScale;
    return out;
  }

  return Object.freeze({
    setTimeOfDay,
    setWorldTime,
    resumeWorldTime,
    setWeather,
    setCelestialPose,
    update,
    status,
    artificialLightFactor,
    rainIntensity,
    snowIntensity,
    wetnessFactor,
    copyVisualAtmosphereState,
    copyVisualLightingState,
    copySkyVisualState
  });
}
