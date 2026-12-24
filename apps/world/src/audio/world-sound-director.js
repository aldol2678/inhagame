import { SOUND_REQUEST_EVENT, SOUND_STAGES } from "./sound-pack.js";
import { WORLD_VISUAL_PHASES } from "../environment/environment-world-cycle.js";

// Decides WHEN each recorded sound is downloaded and which game moments play one. It only reads
// state handed to it and calls worldAudio; it never owns movement, panels, rewards or timing.
// Download order (pack guide): screen sounds with the first screen; steps, jump and landing once
// the campus is on screen; a few everyday sounds while idle; everything else when its feature
// is first used. Music and ambience beds follow the audio state and load on their own.
const RIDE_LOOPS = Object.freeze({
  bike: "sfx_bike_loop", electric: "sfx_electric_ride_loop", duckboat: "sfx_duck_boat_loop"
});
const WING_BEAT_SECONDS = 0.9;
const BUTTON_SELECTOR = "button, [role='button'], summary, select, input[type='checkbox'], input[type='radio'], a[href]";
// World cycle minutes: night is the last visual phase and the cycle then wraps to dawn.
const NIGHT_PHASE = WORLD_VISUAL_PHASES.find(phase => phase.environmentTime === "NIGHT");
const NIGHT_STARTS_AT = NIGHT_PHASE.startMinute;
const CYCLE_MINUTES = NIGHT_PHASE.endMinute;
const PRELOAD_LEAD_MINUTES = 3;
// State other systems own is sampled a few times a second; only the ride loop eases every frame.
const SAMPLE_SECONDS = 0.2;

export function createWorldSoundDirector({
  audio,
  documentLike = globalThis.document,
  inputFocus = null,
  getState = () => ({}),
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
  whenIdle = globalThis.requestIdleCallback ?? (fn => setTimeoutFn(fn, 1500)),
  now = () => (globalThis.performance?.now?.() ?? Date.now())
} = {}) {
  let disposed = false;
  const staged = new Set();
  const timers = new Set();
  const cleanups = [];
  let ride = null, rideLoop = null, rideGain = 0, wingAt = 0, mountedBefore = false;
  let blockingBefore = null, lastButtonAt = -Infinity, unreadBefore = null;
  let preloadedPhase = null, campusSeen = false;
  let fishingAttemptId = null, fishingStatus = null;
  const played = new Map();
  let sampled = {}, sinceSample = Infinity;

  const can = () => !disposed && audio;
  function stage(name) {
    if (!can() || staged.has(name) || !SOUND_STAGES[name]) return;
    staged.add(name);
    void audio.prepareSamples?.(SOUND_STAGES[name]);
  }
  function later(fn, ms) {
    const id = setTimeoutFn(() => { timers.delete(id); if (!disposed) fn(); }, ms);
    timers.add(id);
    return id;
  }
  // Play now, or as soon as the file arrives while the moment is still fresh. Sounds that are
  // fetched on first use would otherwise always miss their first occasion.
  function request(id, { withinMs = 700, ...options } = {}) {
    if (!can() || !audio.playSample) return false;
    if (audio.playSample(id, options) === true) { played.set(id, (played.get(id) ?? 0) + 1); return true; }
    if (!audio.prepareSamples || withinMs <= 0) return false;
    const startedAt = now();
    void audio.prepareSamples([id]).then(ok => {
      if (!ok || disposed || now() - startedAt > withinMs) return;
      if (audio.playSample(id, options) === true) played.set(id, (played.get(id) ?? 0) + 1);
    }, () => {});
    return false;
  }

  // Screen sounds: one delegated listener. A control may name its own sound with data-sound.
  function onClick(event) {
    const target = event?.target;
    const control = target?.closest?.("[data-sound]") ?? target?.closest?.(BUTTON_SELECTOR);
    if (!control) return;
    const stamp = now();
    if (stamp - lastButtonAt < 60) return;
    lastButtonAt = stamp;
    const named = control.dataset?.sound;
    if (named) { request(named); return; }
    const refused = control.disabled === true || control.getAttribute?.("aria-disabled") === "true";
    request(refused ? "sfx_ui_denied" : "sfx_ui_button", { withinMs: 0 });
  }
  documentLike?.addEventListener?.("click", onClick, { capture: true, passive: true });
  cleanups.push(() => documentLike?.removeEventListener?.("click", onClick, { capture: true }));

  // Sounds asked for by features that do not hold the audio runtime (see requestSound).
  const onSoundRequest = event => {
    const id = event?.detail?.id;
    if (typeof id === "string") request(id, { withinMs: 900 });
  };
  documentLike?.addEventListener?.(SOUND_REQUEST_EVENT, onSoundRequest);
  cleanups.push(() => documentLike?.removeEventListener?.(SOUND_REQUEST_EVENT, onSoundRequest));

  // A panel that takes the input (menu, shop, phone, dialogue) opening or closing.
  if (inputFocus?.subscribe) {
    const unsubscribe = inputFocus.subscribe(snapshot => {
      const blocking = snapshot?.focusClass === "BLOCKING_UI";
      if (blockingBefore !== null && blocking !== blockingBefore) {
        request(blocking ? "sfx_ui_window_open" : "sfx_ui_window_close", { withinMs: 0 });
      }
      blockingBefore = blocking;
    }, { emitCurrent: true });
    cleanups.push(() => unsubscribe?.());
  }

  function stopRide() {
    rideLoop?.stop();
    rideLoop = null; rideGain = 0;
  }
  function updateRide(state, dt) {
    const next = state.mounted === true ? state.ride ?? "other" : null;
    if (state.mounted === true && !mountedBefore) {
      const loop = RIDE_LOOPS[next];
      void audio.prepareSamples?.(loop ? ["sfx_mount_call", loop] : ["sfx_mount_call"]);
      request("sfx_mount_call", { withinMs: 900 });
    }
    mountedBefore = state.mounted === true;
    if (next !== ride) { stopRide(); ride = next; wingAt = 0; }
    const loopId = RIDE_LOOPS[ride];
    if (loopId) {
      if (!rideLoop) {
        rideLoop = audio.startSampleLoop?.(loopId) ?? null;
        if (rideLoop) { rideLoop.base = rideLoop.gain.gain.value; rideLoop.gain.gain.value = 0; }
      }
      if (rideLoop) {
        // Heard only while actually rolling; ease in and out instead of switching.
        const target = state.moving === true ? 1 : 0;
        rideGain += (target - rideGain) * Math.min(1, Math.max(0, dt) * 6);
        rideLoop.gain.gain.value = rideLoop.base * rideGain;
      }
    } else if (ride === "annyong" && state.moving === true) {
      wingAt -= dt;
      if (wingAt <= 0) { request("sfx_annyong_wing", { withinMs: 400 }); wingAt = WING_BEAT_SECONDS; }
    }
  }

  function updateStages(state) {
    if (state.lobby !== true && !campusSeen) {
      campusSeen = true;
      // Behind the first campus frames, then the everyday set once the browser is idle.
      later(() => { stage("campus"); whenIdle(() => { if (!disposed) stage("idle"); }, { timeout: 6000 }); }, 0);
    }
    if (state.snowing === true || state.snowCovered === true) stage("snow");
    if (state.combat === true) stage("combat");
    if (state.fishingOpen === true) stage("fishing");
    // Shortly before sunset or sunrise: fetch the next time of day's music and ambience.
    const minute = state.cycleMinute;
    if (campusSeen && Number.isFinite(minute) && audio.preloadState) {
      const next = minute >= NIGHT_STARTS_AT - PRELOAD_LEAD_MINUTES && minute < NIGHT_STARTS_AT ? "night"
        : minute >= CYCLE_MINUTES - PRELOAD_LEAD_MINUTES ? "day" : null;
      if (next && next !== preloadedPhase) { preloadedPhase = next; void audio.preloadState({ phase: next }); }
      else if (!next) preloadedPhase = null;
    }
  }

  function updatePhone(state) {
    const unread = state.phoneUnread;
    if (!Number.isFinite(unread)) return;
    if (unreadBefore !== null && unread > unreadBefore && state.lobby !== true) request("sfx_phone_notify", { withinMs: 1500 });
    unreadBefore = unread;
  }

  stage("firstScreen");

  return {
    request,
    // Once per frame with a cheap snapshot of state other systems already own.
    update(dt = 0) {
      if (!can()) return;
      sinceSample += Math.max(0, Number(dt) || 0);
      try {
        if (sinceSample >= SAMPLE_SECONDS) {
          sinceSample = 0;
          sampled = getState() ?? {};
          updateStages(sampled); updatePhone(sampled);
        }
        updateRide(sampled, dt);
      } catch { /* Optional feedback never interrupts a frame. */ }
    },
    // Fishing attempt as the server reported it: cast and float on start, the bite at its
    // server time, the catch on success.
    onFishing({ attempt = null, serverNowMs = null } = {}) {
      if (!can()) return;
      stage("fishing");
      const id = attempt?.attemptId ?? attempt?.id ?? null;
      if (attempt?.status === "ACTIVE" && id !== fishingAttemptId) {
        fishingAttemptId = id; fishingStatus = "ACTIVE";
        request("sfx_fishing_cast", { withinMs: 900 });
        later(() => request("sfx_fishing_float_splash", { withinMs: 400 }), 650);
        const wait = Number(attempt.biteAtMs) - Number(serverNowMs);
        if (Number.isFinite(wait) && wait > 0 && wait < 120_000) {
          later(() => { if (fishingAttemptId === id && fishingStatus === "ACTIVE") request("sfx_fishing_bite", { withinMs: 300 }); }, wait);
        }
      } else if (attempt && id === fishingAttemptId && attempt.status !== fishingStatus) {
        fishingStatus = attempt.status;
        if (attempt.status === "SUCCEEDED") request("sfx_fishing_catch", { withinMs: 900 });
      } else if (!attempt) { fishingAttemptId = null; fishingStatus = null; }
    },
    status: () => ({ staged: [...staged].sort(), ride, rideLoop: rideLoop !== null, played: Object.fromEntries(played) }),
    dispose() {
      if (disposed) return;
      disposed = true;
      stopRide();
      for (const id of timers) clearTimeoutFn(id);
      timers.clear();
      for (const cleanup of cleanups) { try { cleanup(); } catch { /* Already released. */ } }
    }
  };
}
