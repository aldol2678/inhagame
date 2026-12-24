// Footsteps, doors and body cues. The recorded sound pack plays when its file is decoded
// (worldAudio.playSample); otherwise the small procedural cue below sounds as before.
// Every source routes through worldAudio and its existing master volume. No extra AudioContext or timers.
export const MAX_ACTIVITY_SOURCES = 3;
const SURFACES = ({
  'hard-outdoor': { duration: .12, tone: 185, noise: .26, smoothing: .32, gain: .17 },
  'soft-outdoor': { duration: .17, tone: 110, noise: .7, smoothing: .2, gain: .13 },
  'indoor-hard': { duration: .15, tone: 290, noise: .2, smoothing: .48, gain: .15 },
  'indoor-soft': { duration: .13, tone: 95, noise: .18, smoothing: .08, gain: .12 }
});
// Snow has no procedural profile of its own: it falls back to the soft outdoor one.
SURFACES.snow = SURFACES['soft-outdoor'];
const SURFACE_SAMPLES = Object.freeze({
  'hard-outdoor': 'sfx_footstep_hard_outdoor', 'soft-outdoor': 'sfx_footstep_soft_outdoor',
  'indoor-hard': 'sfx_footstep_indoor_hard', 'indoor-soft': 'sfx_footstep_indoor_soft', snow: 'sfx_footstep_snow'
});
const DOOR_SAMPLES = Object.freeze({ wood: 'sfx_door_wood', glass: 'sfx_door_glass', threshold: 'sfx_door_auto' });
// Recorded only: no procedural cue existed for these, so they stay silent without the file.
const BODY_SAMPLES = Object.freeze({ jump: 'sfx_jump', land: 'sfx_land', sit: 'sfx_sit' });
// One file per surface: step through a few playback rates so a walk does not sound stamped.
const STEP_RATES = Object.freeze([1, 0.94, 1.05, 0.97, 1.08, 0.92]);
const DOORS = Object.freeze({
  wood: { duration: .28, tone: 155, noise: .25, smoothing: .13, gain: .2 },
  glass: { duration: .24, tone: 460, noise: .2, smoothing: .35, gain: .14 },
  threshold: { duration: .2, tone: 240, noise: .38, smoothing: .2, gain: .14 }
});
function makeBuffer(context, profile, variant, door) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * profile.duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 9173 + variant * 3907, smooth = 0;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    smooth += (((seed / 4294967296) * 2 - 1) - smooth) * profile.smoothing;
    const time = i / context.sampleRate, progress = time / profile.duration;
    const envelope = Math.min(1, time / .003) * Math.exp(-progress * 7) * (1 - progress);
    const tone = Math.sin(2 * Math.PI * profile.tone * (1 + variant * .025) * time);
    // A quiet second latch impulse distinguishes a doorway from a single foot contact.
    const latchTime = time - profile.duration * .58;
    const latch = door && latchTime > 0 ? Math.sin(2 * Math.PI * profile.tone * 2.3 * latchTime) *
      Math.min(1, latchTime / .002) * Math.exp(-latchTime * 75) * .2 : 0;
    data[i] = (tone * (1 - profile.noise) + smooth * profile.noise) * envelope * .65 + latch;
  }
  return buffer;
}

export function createActivityCueRenderer({ audio } = {}) {
  const voices = new Set(), buffers = new Map();
  let disposed = false, sequence = 0, sampleSteps = 0, samplesPlayed = 0;
  function playRecorded(cue, door) {
    if (!audio?.playSample) return false;
    const id = door ? DOOR_SAMPLES[cue.family] : cue.kind === 'footstep' ? SURFACE_SAMPLES[cue.surface] : BODY_SAMPLES[cue.kind];
    if (!id) return false;
    const step = cue.kind === 'footstep';
    const run = step && cue.gait === 'RUN';
    const rate = step ? STEP_RATES[sampleSteps % STEP_RATES.length] * (run ? 1.08 : 1) : 1;
    let played = false;
    try { played = audio.playSample(id, { rate, gain: run ? 1.12 : 1 }) === true; }
    catch { played = false; }
    if (played) { samplesPlayed++; if (step) sampleSteps++; }
    return played;
  }
  function release(voice, stop = false) {
    if (!voices.delete(voice)) return;
    voice.source.onended = null;
    if (stop) { try { voice.source.stop(); } catch { /* Already ended. */ } }
    voice.source.disconnect();
    voice.gain.disconnect();
  }
  function stop() { for (const voice of [...voices]) release(voice, true); }
  return {
    play(cue) {
      if (disposed) return false;
      const door = cue?.kind === 'door';
      if (playRecorded(cue ?? {}, door)) return true;
      const profile = door ? DOORS[cue.family] : cue?.kind === 'footstep' ? SURFACES[cue.surface] : null;
      if (!profile || !audio?.playCue) return false;
      if (voices.size >= MAX_ACTIVITY_SOURCES) {
        if (!door) return false;
        release([...voices].find(voice => voice.kind === 'footstep') ?? voices.values().next().value, true);
      }
      let rendered = false;
      const accepted = audio.playCue((context, output) => {
        let source = null, gain = null;
        try {
          const variant = sequence++ % 3;
          const key = `${door ? cue.family : cue.surface}:${variant}`;
          let buffer = buffers.get(key);
          if (!buffer) { buffer = makeBuffer(context, profile, variant, door); buffers.set(key, buffer); }
          source = context.createBufferSource(); gain = context.createGain();
          source.buffer = buffer;
          source.playbackRate.value = (cue.gait === 'RUN' ? 1.1 : 1) + variant * .015;
          gain.gain.value = profile.gain * (cue.gait === 'RUN' ? 1.12 : 1);
          source.connect(gain); gain.connect(output);
          const voice = { source, gain, kind: cue.kind };
          voices.add(voice);
          source.onended = () => release(voice);
          try { source.start(); } catch (error) { release(voice, true); throw error; }
          rendered = true;
        } catch {
          source?.disconnect(); gain?.disconnect();
          // Optional feedback must never interrupt movement or room transitions.
        }
      });
      return accepted === true && rendered;
    },
    // Jump, landing and sitting are recorded only: silent until their file is decoded.
    playBody(kind) { return !disposed && Object.hasOwn(BODY_SAMPLES, kind) && playRecorded({ kind }, false); },
    stop,
    status: () => ({ activeSources: voices.size, sourceBudget: MAX_ACTIVITY_SOURCES, cachedBuffers: buffers.size, samplesPlayed }),
    dispose() { if (disposed) return; disposed = true; stop(); buffers.clear(); }
  };
}
