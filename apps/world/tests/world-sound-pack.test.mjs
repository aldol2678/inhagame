import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

import { SOUND_PACK, SOUND_PACK_BASE_URI, SOUND_STAGES, soundUri } from "../src/audio/sound-pack.js";
import { createSampleBank, MAX_DECODED_BEDS } from "../src/audio/sample-bank.js";
import { resolveAmbientBed } from "../src/audio/audio-zones.js";
import { createWorldAudio } from "../src/audio/world-audio.js";
import { createActivityCueRenderer } from "../src/audio/activity-cues.js";
import { createPlayerActivityAudio } from "../src/audio/player-activity-audio.js";
import { createWorldSoundDirector } from "../src/audio/world-sound-director.js";
import { createGateCues } from "../src/jeongseok/gate-panel.js";

const world = new URL("../", import.meta.url);
const tick = () => new Promise(resolve => setImmediate(resolve));
const stageBytes = name => SOUND_STAGES[name].reduce((sum, id) => sum + SOUND_PACK[id].bytes, 0);

// Minimal Web Audio double: enough to count sources and read gains.
function audioRig() {
  const sources = [], contexts = [], decoded = [];
  class Param {
    value = 0;
    cancelScheduledValues() {}
    setValueAtTime(value) { this.value = value; }
    linearRampToValueAtTime(value) { this.value = value; }
    setTargetAtTime(value) { this.value = value; }
  }
  class Node { connect(next) { this.to = next; return next; } disconnect() { this.to = null; } }
  class Context {
    constructor() { this.state = "suspended"; this.currentTime = 0; this.sampleRate = 1000; this.destination = new Node(); contexts.push(this); }
    createGain() { const node = new Node(); node.gain = new Param(); node.gain.value = 1; return node; }
    createBiquadFilter() { const node = new Node(); node.frequency = new Param(); return node; }
    createBufferSource() {
      const node = new Node(); node.loop = false; node.playbackRate = new Param(); node.playbackRate.value = 1;
      node.start = () => { node.started = true; }; node.stop = () => { node.stopped = true; };
      sources.push(node); return node;
    }
    createBuffer(_channels, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    async decodeAudioData(bytes) { const buffer = { bytes: bytes.byteLength }; decoded.push(buffer); return buffer; }
    async resume() { this.state = "running"; }
    async suspend() { this.state = "suspended"; }
    async close() { this.state = "closed"; }
  }
  return { Context, sources, contexts, decoded, Node };
}
function documentDouble() {
  const listeners = new Map();
  return {
    visibilityState: "visible",
    addEventListener(type, handler) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(handler); },
    removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
    emit(type, event = {}) { for (const handler of [...(listeners.get(type) ?? [])]) handler(event); },
    count() { return [...listeners.values()].reduce((n, group) => n + group.size, 0); }
  };
}
function worldRig({ fail = () => false } = {}) {
  const rig = audioRig(), documentLike = documentDouble(), timers = new Map(), requested = [];
  let timerId = 0;
  const audio = createWorldAudio({
    documentLike, AudioContextClass: rig.Context,
    sampleLoader: async (uri, id) => {
      requested.push(id);
      if (fail(id)) throw new Error("offline");
      return new ArrayBuffer(SOUND_PACK[id].bytes);
    },
    setTimeoutFn: handler => { const id = ++timerId; timers.set(id, handler); return id; },
    clearTimeoutFn: id => timers.delete(id)
  });
  const flush = () => { for (const [id, handler] of [...timers]) { timers.delete(id); handler(); } };
  return { ...rig, audio, documentLike, requested, flush };
}

test("the catalog is exactly the 46 delivered files, with their sizes and measured loop points", () => {
  const dir = new URL("assets/audio/v1/", world);
  // Music (bgm_*) lives in the same folder and is listed by data/music/music.json.
  const files = readdirSync(dir).filter(name => name.endsWith(".mp3") && !name.startsWith("bgm_")).sort();
  assert.equal(files.length, 46);
  assert.deepEqual(files, Object.keys(SOUND_PACK).map(id => `${id}.mp3`).sort());
  const ids = Object.keys(SOUND_PACK);
  assert.equal(ids.filter(id => id.startsWith("ambient_")).length, 6);
  assert.equal(ids.filter(id => id.startsWith("sfx_")).length, 40);
  for (const id of ids) {
    const bytes = readFileSync(new URL(`${id}.mp3`, dir));
    assert.equal(bytes.length, SOUND_PACK[id].bytes, id);
    assert.equal(soundUri(id), `${SOUND_PACK_BASE_URI}${id}.mp3`);
    assert.ok(SOUND_PACK[id].gain > 0 && SOUND_PACK[id].gain <= 0.6, `${id} gain`);
    if (SOUND_PACK[id].overlap === "loop") {
      const { startSeconds, endSeconds } = SOUND_PACK[id].loop;
      assert.ok(startSeconds > 0 && endSeconds > startSeconds, `${id} loop`);
    } else assert.equal(SOUND_PACK[id].loop, null);
  }
  // Loop points come from the delivered list; spot-check both families against it.
  assert.deepEqual(SOUND_PACK.ambient_main_gate_road.loop, { startSeconds: 0.736531, endSeconds: 29.736531 });
  assert.deepEqual(SOUND_PACK.sfx_bike_loop.loop, { startSeconds: 0.363741, endSeconds: 4.113741 });
  assert.equal(createHash("sha256").update(readFileSync(new URL("ambient_main_gate_road.mp3", dir))).digest("hex"),
    "79f76a8257411a6c54c4fd3d6af69c76deaed6e1d71ce16bc24d90af83eafa28");
  assert.equal(soundUri("unknown"), null);
});

test("download stages follow the guide's budget and never overlap", () => {
  assert.ok(stageBytes("firstScreen") <= 50_000, "first screen stays under 50 KB");
  assert.deepEqual([...SOUND_STAGES.firstScreen].sort(),
    ["sfx_ui_button", "sfx_ui_denied", "sfx_ui_window_close", "sfx_ui_window_open"]);
  assert.ok(stageBytes("campus") <= 60_000);
  assert.ok(stageBytes("idle") <= 160_000);
  assert.ok(stageBytes("snow") <= 240_000);
  assert.ok(stageBytes("fishing") <= 80_000);
  assert.ok(stageBytes("combat") <= 90_000);
  const staged = Object.values(SOUND_STAGES).flat();
  assert.equal(new Set(staged).size, staged.length);
  for (const id of staged) assert.ok(Object.hasOwn(SOUND_PACK, id), id);
});

test("the sample bank fetches one file at a time, decodes after unlock and reports misses", async () => {
  const rig = audioRig();
  const requested = [];
  let context = null;
  const output = new rig.Node();
  let clock = 0;
  const bank = createSampleBank({
    getContext: () => context, getOutput: () => output, now: () => clock,
    loadBytes: async (uri, id) => {
      requested.push(uri);
      if (id === "sfx_reward") throw new Error("offline");
      return new ArrayBuffer(SOUND_PACK[id].bytes);
    }
  });
  // Locked: bytes are fetched, nothing is decoded, play() is a miss.
  assert.equal(await bank.prepare(["sfx_ui_button"]), true);
  assert.deepEqual(requested, ["/assets/audio/v1/sfx_ui_button.mp3"]);
  assert.equal(bank.ready("sfx_ui_button"), false);
  assert.equal(bank.play("sfx_ui_button"), false);
  context = new rig.Context(); context.state = "running";
  bank.warm();
  await tick();
  assert.equal(bank.ready("sfx_ui_button"), true);
  assert.equal(bank.play("sfx_ui_button", { rate: 1.05 }), true);
  assert.equal(rig.sources.at(-1).playbackRate.value, 1.05);
  assert.equal(requested.length, 1, "a decoded sound is never fetched again");

  // A miss starts the download; the next call plays.
  assert.equal(bank.play("sfx_jump"), false);
  await tick(); await tick();
  assert.equal(bank.play("sfx_jump"), true);

  // "single" restarts, "many" layers up to its cap.
  const jumps = () => rig.sources.filter(source => source.started && !source.stopped).length;
  const before = jumps();
  bank.play("sfx_jump");
  assert.equal(jumps(), before, "a single sound replaces its previous voice");
  for (let i = 0; i < 6; i++) bank.play("sfx_ui_button");
  assert.equal(bank.status().activeVoices <= 4, true);

  // A failed file is a miss, is reported, and is not hammered.
  assert.equal(await bank.prepare(["sfx_reward"]), false);
  assert.equal(bank.failed("sfx_reward"), true);
  const count = requested.length;
  assert.equal(bank.play("sfx_reward"), false);
  await tick();
  assert.equal(requested.length, count, "no retry inside the back-off window");
  clock += 31_000;
  assert.equal(bank.play("sfx_reward"), false);
  await tick();
  assert.equal(requested.length, count + 1, "retried after the back-off");
  assert.equal(bank.play("not_a_sound"), false);

  // Beds: at most two decoded, never the one that plays.
  await bank.prepare(["ambient_day_birds", "ambient_night_insects"]);
  const loop = bank.startLoop("ambient_night_insects");
  assert.equal(loop.source.loop, true);
  assert.equal(loop.source.loopStart, 0.366803);
  assert.equal(loop.source.loopEnd, 29.366803);
  await bank.prepare(["ambient_indoor"]);
  const beds = bank.status().decoded.filter(id => id.startsWith("ambient_"));
  assert.equal(beds.length, MAX_DECODED_BEDS);
  assert.ok(beds.includes("ambient_night_insects"));
  assert.equal(bank.startLoop("sfx_jump"), null, "one-shots cannot loop");
  loop.stop();
  bank.dispose();
  assert.equal(bank.status().activeVoices, 0);
  assert.equal(bank.play("sfx_ui_button"), false);
});

test("beds follow place, time of day and snow; the pond keeps its water over the bed", () => {
  const file = state => resolveAmbientBed(state)?.file ?? null;
  assert.equal(file({ placeZoneId: "AREA_MAIN_GATE" }), "ambient_main_gate_road");
  assert.equal(file({ placeZoneId: "AREA_MAIN_GATE", phase: "night", snow: true }), "ambient_main_gate_road");
  for (const zone of ["AREA_BACK_MARKET_67", "AREA_BACK_MARKET_91", "AREA_BACK_MARKET_NORTH", "AREA_BACK_MARKET_WEST"]) {
    assert.equal(file({ placeZoneId: zone }), "ambient_back_gate_street");
  }
  assert.equal(file({ placeZoneId: "AREA_BACK_GATE" }), "ambient_day_birds");
  assert.equal(file({ placeZoneId: "AREA_CENTRAL_LAWN" }), "ambient_day_birds");
  assert.equal(file({ placeZoneId: null, phase: "night" }), "ambient_night_insects");
  assert.equal(file({ placeZoneId: "AREA_SPORTS", phase: "night", snow: true }), "ambient_snow_wind");
  assert.equal(file({ space: "ROOM_DORM1_LOBBY" }), "ambient_indoor");
  assert.equal(file({ space: "ROOM_JEONGSEOK_LOBBY", phase: "night", snow: true }), "ambient_indoor");
  assert.equal(file({ space: "lobby" }), null);
  assert.equal(file({ space: "biryong-realm" }), null);
  const pond = resolveAmbientBed({ placeZoneId: "AREA_INKYUNG_STUDENT_CENTER" });
  assert.equal(pond.file, "ambient_day_birds");
  assert.equal(pond.synth.id, "INKYUNG");
  assert.equal(pond.synthMode, "layer");
  assert.equal(resolveAmbientBed({ placeZoneId: "AREA_MAIN_GATE" }).synth.id, "MAIN_GATE");
  assert.equal(resolveAmbientBed({ space: "ROOM_PERSONAL_BASIC" }).synth.id, "PERSONAL_ROOM");
});

test("WorldAudio plays the recorded bed, crossfades with the state and obeys the volume setting", async () => {
  const r = worldRig();
  r.audio.setVolume(0.35);
  r.audio.setState({ placeZoneId: "AREA_MAIN_GATE" });
  assert.equal(r.requested.length, 0, "nothing is fetched for a bed while audio is locked");
  await r.audio.unlock();
  await tick(); await tick();
  let status = r.audio.status();
  assert.equal(status.bed, "ambient_main_gate_road");
  assert.equal(status.ambienceSources, 1, "the file replaces the two procedural gate layers");
  assert.deepEqual(r.requested, ["ambient_main_gate_road"]);
  const bedSource = r.sources.find(source => source.loop && source.loopEnd === 29.736531);
  assert.ok(bedSource?.started);

  r.audio.setState({ placeZoneId: "AREA_CENTRAL_LAWN", phase: "night" });
  await tick(); await tick();
  r.flush();
  status = r.audio.status();
  assert.equal(status.bed, "ambient_night_insects");
  assert.equal(status.ambienceSources, 1);
  assert.equal(bedSource.stopped, true);

  r.audio.setState({ placeZoneId: "AREA_INKYUNG_STUDENT_CENTER", phase: "day" });
  await tick(); await tick();
  r.flush();
  status = r.audio.status();
  assert.equal(status.bed, "ambient_day_birds");
  assert.equal(status.zone, "INKYUNG");
  assert.equal(status.ambienceSources, 3, "recorded birds plus the two procedural water layers");

  r.audio.setState({ space: "lobby" });
  r.flush();
  assert.equal(r.audio.status().ambienceSources, 0);

  // One-shots share the master gain that the existing volume select drives; 0 is mute.
  await r.audio.prepareSamples(["sfx_ui_button"]);
  assert.equal(r.audio.playSample("sfx_ui_button"), true);
  const master = r.contexts[0].destination;
  const voice = r.sources.at(-1);
  let node = voice, hops = 0, masterGain = null;
  while (node?.to && hops++ < 6) { if (node.to === master) masterGain = node; node = node.to; }
  assert.ok(masterGain, "the voice reaches the destination through the master gain");
  assert.equal(masterGain.gain.value, 0.35);
  r.audio.setVolume(0);
  assert.equal(masterGain.gain.value, 0);
  assert.equal(r.audio.status().volume, 0);

  r.audio.dispose();
  assert.equal(r.audio.status().ambienceSources, 0);
  assert.equal(r.documentLike.count(), 0);
  assert.equal(r.audio.playSample("sfx_ui_button"), false);
});

test("when a bed file cannot be fetched the current procedural sound stays", async () => {
  const r = worldRig({ fail: id => id.startsWith("ambient_") });
  r.audio.setState({ placeZoneId: "AREA_MAIN_GATE" });
  await r.audio.unlock();
  await tick(); await tick();
  let status = r.audio.status();
  assert.equal(status.bed, null);
  assert.equal(status.zone, "MAIN_GATE");
  assert.equal(status.ambienceSources, 2, "the two procedural gate layers");
  assert.deepEqual(status.samples.failed, ["ambient_main_gate_road"]);
  assert.equal(status.degraded, false);

  r.audio.setState({ space: "ROOM_PERSONAL_BASIC" });
  await tick(); await tick();
  r.flush();
  status = r.audio.status();
  assert.equal(status.zone, "PERSONAL_ROOM");
  assert.equal(status.ambienceSources, 2, "the procedural room tone");

  // Places that were silent before stay silent rather than erroring.
  r.audio.setState({ placeZoneId: "AREA_SPORTS" });
  await tick(); await tick();
  r.flush();
  assert.equal(r.audio.status().ambienceSources, 0);
  r.audio.dispose();
});

test("steps and doors use the recorded file once decoded and the procedural cue until then", async () => {
  const r = worldRig({ fail: id => id === "sfx_footstep_soft_outdoor" });
  await r.audio.unlock();
  const renderer = createActivityCueRenderer({ audio: r.audio });
  // Not fetched yet: procedural cue now, download started.
  assert.equal(renderer.play({ kind: "footstep", surface: "hard-outdoor", gait: "WALK" }), true);
  assert.equal(renderer.status().samplesPlayed, 0);
  assert.equal(renderer.status().cachedBuffers, 1);
  await tick(); await tick();
  const rates = [];
  for (let i = 0; i < 4; i++) {
    assert.equal(renderer.play({ kind: "footstep", surface: "hard-outdoor", gait: "WALK" }), true);
    rates.push(r.sources.at(-1).playbackRate.value);
  }
  assert.equal(renderer.status().samplesPlayed, 4);
  assert.equal(new Set(rates).size, 4, "one file, varied playback rate");
  assert.ok(rates.every(rate => rate > 0.9 && rate < 1.1));

  // A file that fails keeps the procedural step for good.
  for (let i = 0; i < 3; i++) {
    assert.equal(renderer.play({ kind: "footstep", surface: "soft-outdoor", gait: "RUN" }), true);
    await tick(); await tick();
    renderer.stop();
  }
  assert.equal(renderer.status().samplesPlayed, 4);

  // Snow falls back to the soft outdoor profile; doors map by family.
  assert.equal(renderer.play({ kind: "footstep", surface: "snow", gait: "WALK" }), true);
  for (const family of ["wood", "glass", "threshold"]) renderer.play({ kind: "door", family });
  await tick(); await tick();
  renderer.stop();
  const before = renderer.status().samplesPlayed;
  for (const family of ["wood", "glass", "threshold"]) assert.equal(renderer.play({ kind: "door", family }), true);
  assert.equal(renderer.play({ kind: "footstep", surface: "snow", gait: "WALK" }), true);
  assert.equal(renderer.status().samplesPlayed, before + 4);
  assert.ok(["sfx_door_wood", "sfx_door_glass", "sfx_door_auto", "sfx_footstep_snow"].every(id => r.requested.includes(id)));

  // Recorded-only body cues: silent until the file is there.
  assert.equal(renderer.playBody("jump"), false);
  await tick(); await tick();
  assert.equal(renderer.playBody("jump"), true);
  assert.equal(renderer.playBody("dance"), false);
  renderer.dispose();
  r.audio.dispose();
});

test("jump, landing, sitting and snow steps are observed from completed moves only", () => {
  const cues = [], body = [];
  const audio = { status: () => ({ context: "running", volume: 0.7 }) };
  const renderer = {
    play(cue) { cues.push(cue); return true; }, playBody(kind) { body.push(kind); return true; },
    stop() {}, dispose() {}, status: () => ({})
  };
  let snow = 0;
  const activity = createPlayerActivityAudio({
    audio, renderer, documentLike: { visibilityState: "visible" }, windowLike: {},
    resolveSurface: () => "hard-outdoor", getSnowAccumulation: () => snow
  });
  const base = { dt: 0.016, space: "campus", moving: true, inputEnabled: true };
  const at = (x, y = 0) => ({ x, y, z: 0 });
  // Jump: leaves the ground upwards. Walking off a kerb (downwards) is not a jump.
  activity.observeMove({ ...base, from: at(0), to: at(0.1, 0.2), groundedBefore: true, grounded: false });
  activity.observeMove({ ...base, from: at(0.1), to: at(0.2, -0.2), groundedBefore: true, grounded: false });
  assert.deepEqual(body, ["jump"]);
  // Landing needs real air time.
  activity.observeMove({ ...base, from: at(0.2, -0.2), to: at(0.3, -0.4), groundedBefore: false, grounded: true });
  assert.deepEqual(body, ["jump"]);
  activity.observeMove({ ...base, from: at(0), to: at(0.1, 0.2), groundedBefore: true, grounded: false });
  for (let i = 0; i < 15; i++) activity.observeMove({ ...base, from: at(0.1, 1), to: at(0.2, 1), groundedBefore: false, grounded: false });
  activity.observeMove({ ...base, from: at(0.2, 1), to: at(0.3, 0), groundedBefore: false, grounded: true });
  assert.deepEqual(body, ["jump", "jump", "land"]);
  // Sitting: once on the transition, never while mounted.
  activity.observeMove({ ...base, from: at(0), to: at(0), groundedBefore: true, grounded: true, seated: true });
  activity.observeMove({ ...base, from: at(0), to: at(0), groundedBefore: true, grounded: true, seated: true });
  activity.observeMove({ ...base, from: at(0), to: at(0), groundedBefore: true, grounded: true, seated: false });
  activity.observeMove({ ...base, from: at(0), to: at(0), groundedBefore: true, grounded: true, seated: true, mounted: true });
  assert.deepEqual(body, ["jump", "jump", "land", "sit"]);
  assert.equal(cues.length, 0, "none of that is a footstep");

  // Steps: paved until enough snow has settled, and never indoors.
  const walk = space => { for (let i = 0; i < 40; i++) activity.observeMove({ ...base, space, from: at(i * 0.1), to: at(i * 0.1 + 0.1), groundedBefore: true, grounded: true }); };
  walk("campus");
  assert.ok(cues.length > 0 && cues.every(cue => cue.surface === "hard-outdoor"));
  cues.length = 0; snow = 0.5;
  walk("campus");
  assert.ok(cues.length > 0 && cues.every(cue => cue.surface === "snow"));
  cues.length = 0;
  walk("ROOM_DORM1_LOBBY");
  assert.ok(cues.length > 0 && cues.every(cue => cue.surface === "hard-outdoor"));
  activity.setSnowSource(null);
  cues.length = 0;
  walk("campus");
  assert.ok(cues.every(cue => cue.surface === "hard-outdoor"));
  assert.equal(activity.status().jumps, 2);
  assert.equal(activity.status().landings, 1);
  activity.dispose();
});

test("the library gate reader uses the recorded tag and refusal, and its tones without them", () => {
  const played = [];
  let rendered = 0;
  const cue = createGateCues({ audio: {
    playSample: id => { played.push(id); return id !== "sfx_ui_denied"; },
    playCue: () => { rendered++; return true; }
  } });
  assert.equal(cue("scan"), true);
  assert.equal(rendered, 0);
  assert.equal(cue("deny"), true);
  assert.equal(rendered, 1, "the refusal tone still sounds when its file is missing");
  assert.equal(cue("grant"), true);
  assert.equal(rendered, 2);
  assert.deepEqual(played, ["sfx_student_id_tag", "sfx_ui_denied"]);
  assert.equal(createGateCues({ audio: { playCue: () => true } })("scan"), true, "older audio runtimes keep working");
});

function directorRig(initial = {}) {
  const documentLike = documentDouble();
  const prepared = [], played = [], preloaded = [], loops = [], timers = [], idle = [];
  let state = { lobby: true, ...initial };
  let focus = null;
  let clock = 0;
  const ready = new Set();
  const audio = {
    prepareSamples(ids) { prepared.push([...ids]); for (const id of ids) ready.add(id); return Promise.resolve(true); },
    playSample(id, options) { if (!ready.has(id)) return false; played.push(id); return true; },
    startSampleLoop(id) {
      if (!ready.has(id)) return null;
      const loop = { id, gain: { gain: { value: SOUND_PACK[id].gain } }, stopped: false, stop() { loop.stopped = true; } };
      loops.push(loop); return loop;
    },
    preloadState(next) { preloaded.push(next); return Promise.resolve(true); }
  };
  const director = createWorldSoundDirector({
    audio, documentLike, getState: () => state, now: () => clock,
    inputFocus: { subscribe(listener) { focus = listener; listener({ focusClass: "GAMEPLAY" }); return () => { focus = null; }; } },
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {},
    whenIdle: fn => { idle.push(fn); }
  });
  return {
    director, documentLike, prepared, played, preloaded, loops, idle,
    set(next) { state = { ...state, ...next }; },
    frame(dt = 0.25) { clock += dt * 1000; director.update(dt); },
    advance(ms) { clock += ms; },
    focus: snapshot => focus?.(snapshot),
    runTimers(maxMs = Infinity) { for (const timer of timers.splice(0)) { if (timer.ms <= maxMs) timer.fn(); else timers.push(timer); } }
  };
}

test("downloads are staged: screen sounds first, the rest only when the game reaches them", async () => {
  const r = directorRig();
  assert.deepEqual(r.prepared, [[...SOUND_STAGES.firstScreen]], "the first screen asks for the four screen sounds only");
  for (let i = 0; i < 5; i++) r.frame();
  assert.equal(r.prepared.length, 1, "nothing else while the first screen is up");

  r.set({ lobby: false });
  r.frame();
  r.runTimers();
  assert.deepEqual(r.prepared[1], [...SOUND_STAGES.campus]);
  assert.equal(r.prepared.length, 2, "the everyday set waits for an idle moment");
  for (const run of r.idle.splice(0)) run();
  assert.deepEqual(r.prepared[2], [...SOUND_STAGES.idle]);

  r.frame(); r.frame();
  assert.equal(r.prepared.length, 3);
  r.set({ snowing: true }); r.frame();
  assert.deepEqual(r.prepared[3], [...SOUND_STAGES.snow]);
  r.set({ combat: true }); r.frame();
  assert.deepEqual(r.prepared[4], [...SOUND_STAGES.combat]);
  r.set({ fishingOpen: true }); r.frame();
  assert.deepEqual(r.prepared[5], [...SOUND_STAGES.fishing]);
  r.frame(); r.frame();
  assert.equal(r.prepared.length, 6, "each stage is requested once");
  const never = ["sfx_grill_loop", "sfx_cook_done", "sfx_room_knock", "sfx_camera_shutter", "sfx_bike_loop"];
  assert.ok(never.every(id => !r.prepared.flat().includes(id)), "feature sounds wait for their feature");
  assert.deepEqual(r.director.status().staged, ["campus", "combat", "firstScreen", "fishing", "idle", "snow"]);
  r.director.dispose();
});

test("the next time of day is fetched a few minutes before sunset and before sunrise", () => {
  const r = directorRig({ lobby: false, cycleMinute: 30 });
  r.frame(); r.runTimers();
  assert.deepEqual(r.preloaded, []);
  r.set({ cycleMinute: 57.5 }); r.frame(); r.frame();
  assert.deepEqual(r.preloaded, [{ phase: "night" }]);
  r.set({ cycleMinute: 61 }); r.frame();
  r.set({ cycleMinute: 73.5 }); r.frame(); r.frame();
  assert.deepEqual(r.preloaded, [{ phase: "night" }, { phase: "day" }]);
  r.director.dispose();
});

test("screen sounds, named sounds, panels, rides, phone and fishing each play their file", async () => {
  const r = directorRig({ lobby: false });
  const control = (attributes = {}) => ({
    dataset: {}, disabled: false, getAttribute: () => null, ...attributes,
    closest(selector) { return selector === "[data-sound]" ? (this.dataset.sound ? this : null) : this; }
  });
  r.advance(1000);
  r.documentLike.emit("click", { target: control() });
  r.documentLike.emit("click", { target: control() });
  assert.deepEqual(r.played, ["sfx_ui_button"], "a double event within 60 ms plays once");
  r.advance(100);
  r.documentLike.emit("click", { target: control({ disabled: true }) });
  r.advance(100);
  r.documentLike.emit("click", { target: { closest: () => null } });
  r.advance(100);
  r.documentLike.emit("click", { target: control({ dataset: { sound: "sfx_camera_shutter" } }) });
  await tick();
  r.documentLike.emit("inha:sound", { detail: { id: "sfx_furniture_place" } });
  await tick();
  assert.deepEqual(r.played, ["sfx_ui_button", "sfx_ui_denied", "sfx_camera_shutter", "sfx_furniture_place"]);

  r.played.length = 0;
  r.focus({ focusClass: "BLOCKING_UI" });
  r.focus({ focusClass: "BLOCKING_UI" });
  r.focus({ focusClass: "GAMEPLAY" });
  assert.deepEqual(r.played, ["sfx_ui_window_open", "sfx_ui_window_close"]);

  // Mounting: the call, then that ride's loop, heard only while rolling.
  r.played.length = 0;
  r.set({ mounted: true, ride: "bike", moving: false });
  r.frame(); await tick(); r.frame();
  assert.deepEqual(r.played, ["sfx_mount_call"]);
  assert.ok(r.prepared.some(ids => ids.join() === "sfx_mount_call,sfx_bike_loop"), "the call and that ride's loop only");
  assert.ok(!r.prepared.flat().includes("sfx_duck_boat_loop"));
  assert.equal(r.loops.length, 1);
  assert.equal(r.loops[0].gain.gain.value, 0, "silent while standing still");
  r.set({ moving: true });
  for (let i = 0; i < 20; i++) r.frame(0.05);
  assert.ok(Math.abs(r.loops[0].gain.gain.value - SOUND_PACK.sfx_bike_loop.gain) < 0.01);
  r.set({ mounted: false, ride: null, moving: false }); r.frame();
  assert.equal(r.loops[0].stopped, true);
  assert.equal(r.director.status().rideLoop, false);
  // The mascot has wing beats instead of a loop; the shuttle has neither.
  r.played.length = 0;
  r.set({ mounted: true, ride: "annyong", moving: true });
  r.frame(); await tick();
  for (let i = 0; i < 8; i++) r.frame();
  assert.ok(r.played.filter(id => id === "sfx_annyong_wing").length >= 2);
  r.set({ mounted: false, ride: null }); r.frame();
  r.set({ mounted: true, ride: null, moving: true }); r.frame(); r.frame();
  assert.equal(r.loops.length, 1);
  r.set({ mounted: false }); r.frame();

  // Phone: only when the unread count grows.
  r.played.length = 0;
  r.set({ phoneUnread: 2 }); r.frame();
  r.set({ phoneUnread: 3 }); r.frame(); await tick();
  r.set({ phoneUnread: 1 }); r.frame();
  assert.deepEqual(r.played, ["sfx_phone_notify"]);

  // Fishing follows the server's attempt: cast, float, the bite at its time, the catch.
  r.played.length = 0;
  const attempt = { attemptId: "a1", status: "ACTIVE", biteAtMs: 5000 };
  r.director.onFishing({ attempt, serverNowMs: 1000 });
  await tick();
  r.director.onFishing({ attempt, serverNowMs: 1500 });
  assert.deepEqual(r.played, ["sfx_fishing_cast"]);
  r.runTimers(1000);
  assert.deepEqual(r.played, ["sfx_fishing_cast", "sfx_fishing_float_splash"]);
  r.runTimers();
  assert.deepEqual(r.played.at(-1), "sfx_fishing_bite");
  r.director.onFishing({ attempt: { ...attempt, status: "SUCCEEDED" }, serverNowMs: 5200 });
  assert.deepEqual(r.played.at(-1), "sfx_fishing_catch");
  r.director.onFishing({ attempt: { attemptId: "a2", status: "ACTIVE", biteAtMs: 9000 }, serverNowMs: 6000 });
  r.director.onFishing({ attempt: { attemptId: "a2", status: "FAILED", biteAtMs: 9000 }, serverNowMs: 6500 });
  const count = r.played.length;
  r.runTimers();
  assert.equal(r.played.filter(id => id === "sfx_fishing_bite").length, 1, "no bite after the attempt ended");
  assert.equal(r.played.filter(id => id === "sfx_fishing_catch").length, 1);
  assert.ok(r.played.length >= count);

  r.director.dispose();
  assert.equal(r.documentLike.count(), 0);
  r.documentLike.emit("click", { target: control() });
  assert.equal(r.director.request("sfx_ui_button"), false);
});
