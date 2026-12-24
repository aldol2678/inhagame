import { SOUND_PACK, SOUND_PACK_BASE_URI, soundUri } from "./sound-pack.js";

// Fetches, decodes and plays the recorded sound pack. Every sound is requested on its own, at the
// moment a caller asks for it, and a missing or broken file only makes play() return false so the
// caller can keep its procedural cue. Nothing here owns game state.
export const MAX_SAMPLE_VOICES = 10;
export const MAX_VOICES_PER_SOUND = 3;
// A decoded 30 s ambience bed is about 5 MB; phones keep the current bed and the next one only.
export const MAX_DECODED_BEDS = 2;
const RETRY_AFTER_MS = 30_000;

async function fetchSoundBytes(uri) {
  const options = { cache: "force-cache" };
  if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) options.signal = AbortSignal.timeout(20_000);
  const response = await fetch(uri, options);
  if (!response.ok) throw new Error(`E_SOUND_HTTP:${response.status}`);
  return response.arrayBuffer();
}

export function createSampleBank({
  catalog = SOUND_PACK,
  baseUri = SOUND_PACK_BASE_URI,
  getContext,
  getOutput,
  loadBytes = fetchSoundBytes,
  now = () => Date.now()
} = {}) {
  const entries = new Map();
  const voices = new Set();
  let disposed = false;
  let bytesFetched = 0;

  const known = id => Object.hasOwn(catalog, id);
  const running = () => {
    const context = getContext?.() ?? null;
    return !disposed && context?.state === "running" && getOutput?.() ? context : null;
  };
  function entryFor(id) {
    let entry = entries.get(id);
    if (!entry) {
      entry = { id, bytes: null, loading: null, buffer: null, decoding: null, failedAt: null, error: null, usedAt: 0 };
      entries.set(id, entry);
    }
    return entry;
  }

  function fetchEntry(entry) {
    if (entry.bytes || entry.loading) return entry.loading ?? Promise.resolve(true);
    if (entry.failedAt !== null && now() - entry.failedAt < RETRY_AFTER_MS) return Promise.resolve(false);
    entry.failedAt = null; entry.error = null;
    const loading = (async () => {
      try {
        const loaded = await loadBytes(soundUri(entry.id, baseUri), entry.id);
        const bytes = loaded instanceof ArrayBuffer ? loaded : await loaded?.arrayBuffer?.();
        if (!(bytes instanceof ArrayBuffer) || bytes.byteLength === 0) throw new Error("E_SOUND_BYTES");
        if (disposed) return false;
        entry.bytes = bytes;
        bytesFetched += bytes.byteLength;
        return true;
      } catch (error) {
        entry.failedAt = now();
        entry.error = error?.message || "E_SOUND_LOAD";
        return false;
      } finally {
        if (entry.loading === loading) entry.loading = null;
      }
    })();
    entry.loading = loading;
    return loading;
  }

  function decodeEntry(entry) {
    if (entry.buffer) return Promise.resolve(true);
    if (entry.decoding) return entry.decoding;
    const context = getContext?.() ?? null;
    if (!entry.bytes || !context?.decodeAudioData || disposed) return Promise.resolve(false);
    const decoding = (async () => {
      try {
        // decodeAudioData detaches its input; the compact file bytes stay for a later re-decode.
        const buffer = await context.decodeAudioData(entry.bytes.slice(0));
        if (disposed) return false;
        entry.buffer = buffer;
        trimBeds(entry.id);
        return true;
      } catch (error) {
        entry.failedAt = now();
        entry.error = error?.message || "E_SOUND_DECODE";
        entry.bytes = null;
        return false;
      } finally {
        if (entry.decoding === decoding) entry.decoding = null;
      }
    })();
    entry.decoding = decoding;
    return decoding;
  }

  const isBed = id => id.startsWith("ambient_");
  const inUse = id => [...voices].some(voice => voice.id === id);
  function trimBeds(keepId) {
    const beds = [...entries.values()].filter(entry => entry.buffer && isBed(entry.id));
    if (beds.length <= MAX_DECODED_BEDS) return;
    beds.sort((a, b) => a.usedAt - b.usedAt);
    for (const entry of beds) {
      if (beds.filter(item => item.buffer).length <= MAX_DECODED_BEDS) break;
      if (entry.id === keepId || inUse(entry.id)) continue;
      entry.buffer = null;
    }
  }

  // Fetch now; decode as soon as an unlocked AudioContext exists.
  async function prepare(ids) {
    const list = (Array.isArray(ids) ? ids : [ids]).filter(known);
    const results = await Promise.all(list.map(async id => {
      const entry = entryFor(id);
      if (!await fetchEntry(entry)) return false;
      return getContext?.() ? decodeEntry(entry) : true;
    }));
    return results.length > 0 && results.every(Boolean);
  }

  // Called when the AudioContext unlocks: decode what was fetched while it was locked.
  function warm() {
    for (const entry of entries.values()) if (entry.bytes && !entry.buffer) void decodeEntry(entry);
  }

  function releaseVoice(voice, stop = false) {
    if (!voices.delete(voice)) return;
    voice.source.onended = null;
    if (stop) { try { voice.source.stop(); } catch { /* Already ended. */ } }
    try { voice.source.disconnect(); voice.gain.disconnect(); } catch { /* Already disconnected. */ }
  }

  function startVoice(id, { gain = 1, rate = 1, looping = false, output = null, delaySeconds = 0 } = {}) {
    const context = running();
    const spec = catalog[id];
    const entry = entries.get(id);
    if (!context || !spec || !entry?.buffer) return null;
    let source = null, node = null;
    try {
      source = context.createBufferSource();
      node = context.createGain();
      source.buffer = entry.buffer;
      if (source.playbackRate) source.playbackRate.value = rate;
      if (looping && spec.loop) {
        source.loop = true;
        source.loopStart = spec.loop.startSeconds;
        source.loopEnd = spec.loop.endSeconds;
      }
      node.gain.value = spec.gain * gain;
      source.connect(node);
      node.connect(output ?? getOutput());
      const voice = { id, source, gain: node, looping };
      voices.add(voice);
      source.onended = () => releaseVoice(voice);
      try { source.start(context.currentTime + Math.max(0, delaySeconds)); }
      catch (error) { releaseVoice(voice, true); throw error; }
      entry.usedAt = now();
      return voice;
    } catch {
      try { source?.disconnect(); node?.disconnect(); } catch { /* Never connected. */ }
      return null;
    }
  }

  // One-shot. Returns false when the file is not decoded yet (and starts fetching it), so the
  // caller's existing procedural cue can sound instead.
  function play(id, options = {}) {
    if (!known(id) || disposed) return false;
    const entry = entryFor(id);
    if (!entry.buffer) { void prepare([id]); return false; }
    if (!running()) return false;
    const spec = catalog[id];
    const same = [...voices].filter(voice => voice.id === id && !voice.looping);
    if (spec.overlap === "single") for (const voice of same) releaseVoice(voice, true);
    else if (same.length >= MAX_VOICES_PER_SOUND) releaseVoice(same[0], true);
    const oneShots = [...voices].filter(voice => !voice.looping);
    if (oneShots.length >= MAX_SAMPLE_VOICES) releaseVoice(oneShots[0], true);
    return startVoice(id, options) !== null;
  }

  // Looping bed or ride sound. Returns null until the file is decoded.
  function startLoop(id, options = {}) {
    if (!known(id) || disposed || !catalog[id].loop) return null;
    const entry = entryFor(id);
    if (!entry.buffer) { void prepare([id]); return null; }
    const voice = startVoice(id, { ...options, looping: true });
    if (!voice) return null;
    return {
      id, source: voice.source, gain: voice.gain,
      stop() { releaseVoice(voice, true); trimBeds(null); }
    };
  }

  return {
    prepare, warm, play, startLoop,
    has: known,
    ready: id => Boolean(entries.get(id)?.buffer),
    failed: id => { const entry = entries.get(id); return Boolean(entry && entry.failedAt !== null && !entry.bytes); },
    pending: id => { const entry = entries.get(id); return Boolean(entry && (entry.loading || entry.decoding)); },
    stopAll() { for (const voice of [...voices]) releaseVoice(voice, true); },
    status() {
      const all = [...entries.values()];
      return {
        fetched: all.filter(entry => entry.bytes).map(entry => entry.id).sort(),
        decoded: all.filter(entry => entry.buffer).map(entry => entry.id).sort(),
        failed: all.filter(entry => entry.failedAt !== null && !entry.bytes).map(entry => entry.id).sort(),
        bytesFetched, activeVoices: voices.size
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const voice of [...voices]) releaseVoice(voice, true);
      entries.clear();
    }
  };
}
