import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

import { validateMusicProject } from "../src/music-editor/music-document.js";
import { validateRuntimeMusicProject } from "../src/audio/music-runtime-config.js";
import { MUSIC_SCENE, normalizeMusicState, resolveMusicBinding } from "../src/audio/music-binding-resolver.js";
import { createRuntimeMusicLayer, MAX_DECODED_TRACKS } from "../src/audio/music-runtime.js";
import { BIRYONG_PLACE_ID } from "../src/biryong/biryong-layout.js";
import { PLACE_ZONES } from "../src/place-zone-registry.js";
import { ROOMS } from "../src/rooms/room-registry.js";
import { MCM_2026_ROOM_ID } from "../src/events/zombie-university-2026/minigame-room-layout.js";

// The ten tracks of the sound pack: where each plays and the loop points from the pack's list.
const TRACKS = [
  ["campus_day", 0.204966, 60.176576, [["scene", MUSIC_SCENE.CAMPUS_DAY]]],
  ["campus_night", 0.547664, 63.716848, [["scene", MUSIC_SCENE.CAMPUS_NIGHT]]],
  ["inkyung", 0.140408, 54.153107, [["placeZone", "AREA_INKYUNG_STUDENT_CENTER"]]],
  ["title", 0.329365, 49.892562, [["scene", MUSIC_SCENE.TITLE]]],
  ["jeongseok", 0.27381, 48.259546, [["placeZone", "AREA_JUNGSEOK_WOONAM"], ["room", "ROOM_JEONGSEOK_LOBBY"],
    ["room", "ROOM_JEONGSEOK_B1_READING"], ["room", "ROOM_JEONGSEOK_B1_CREATIVE"],
    ["room", "ROOM_JEONGSEOK_B2"], ["room", "ROOM_JEONGSEOK_B1"], ["room", "ROOM_JEONGSEOK_1F"], ["room", "ROOM_JEONGSEOK_2F"],
    ["room", "ROOM_JEONGSEOK_3F"], ["room", "ROOM_JEONGSEOK_4F"], ["room", "ROOM_JEONGSEOK_5F"], ["room", "ROOM_JEONGSEOK_6F"]]],
  ["back_gate", 0.43, 55.793968, [["placeZone", "AREA_BACK_GATE"], ["placeZone", "AREA_BACK_MARKET_67"],
    ["placeZone", "AREA_BACK_MARKET_91"], ["placeZone", "AREA_BACK_MARKET_NORTH"], ["placeZone", "AREA_BACK_MARKET_WEST"],
    ["placeZone", "AREA_CULTURE_STREET"]]],
  ["sports", 0.863537, 54.193537, [["placeZone", "AREA_SPORTS"]]],
  ["dorm", 0.713197, 60.718254, [["placeZone", "AREA_DORM_SOUTH"], ["placeZone", "AREA_DORM_EAST"],
    ["room", "ROOM_DORM1_LOBBY"], ["room", "ROOM_PERSONAL_BASIC"]]],
  ["battle", 0.7339, 56.389456, [["scene", MUSIC_SCENE.BATTLE]]],
  ["event", 0.844444, 55.924966, [["scene", MUSIC_SCENE.EVENT]]]
];

const live = () => JSON.parse(readFileSync(new URL("../data/music/music.json", import.meta.url), "utf8"));
const project = live;
// The project as it was before the pack: only the Biryong pilot.
function pilotOnly() {
  const next = live();
  next.assets = next.assets.filter(asset => asset.id === "music.biryong-tower-01");
  next.cues = next.cues.filter(cue => cue.id === "cue.biryong-tower.explore");
  next.bindings = next.bindings.filter(binding => binding.id === "binding.biryong-tower.explore");
  return next;
}

test("music.json carries the ten pack tracks with the pack's files, loop points and transition", () => {
  const current = live();
  assert.equal(current.assets.length, 11);
  for (const [name, startSeconds, endSeconds, targets] of TRACKS) {
    const asset = current.assets.find(item => item.id === `music.${name}`);
    const cue = current.cues.find(item => item.id === `cue.${name}`);
    assert.equal(asset.uri, `/assets/audio/v1/bgm_${name}.mp3`);
    assert.equal(asset.byteLength, statSync(new URL(`../assets/audio/v1/bgm_${name}.mp3`, import.meta.url)).size, name);
    assert.ok(asset.durationSeconds >= endSeconds, name);
    assert.deepEqual(cue.loop, { enabled: true, startSeconds, endSeconds });
    assert.deepEqual(cue.transition, { fadeInSeconds: 1, fadeOutSeconds: 1.5 });
    const bound = current.bindings.filter(binding => binding.cueId === cue.id).map(binding => [binding.targetType, binding.targetId]);
    assert.deepEqual(bound, targets, name);
  }
  const reference = JSON.parse(readFileSync(new URL("../release/cloudflare-live/reference.json", import.meta.url), "utf8"));
  for (const [name] of TRACKS) assert.match(reference.files[`assets/audio/v1/bgm_${name}.mp3`] ?? "", /^[a-f0-9]{64}$/, name);
});

const cueFor = (current, state) => resolveMusicBinding(current, state).cue?.id ?? null;

test("scene bindings validate and every bound zone and room exists in the world", () => {
  const current = project();
  const result = validateMusicProject(current, {
    placeZoneIds: new Set(PLACE_ZONES.map(zone => zone.id)),
    placeIds: new Set([BIRYONG_PLACE_ID]),
    roomIds: new Set(Object.keys(ROOMS))
  });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.doesNotThrow(() => validateRuntimeMusicProject(current));
  const bad = project();
  bad.bindings.push({ id: "binding.bad", targetType: "scene", targetId: "AREA_MAIN_GATE", cueId: "cue.title", enabled: true, priority: 0, fallback: "silence" });
  assert.equal(validateMusicProject(bad).errors[0].code, "E_MUSIC_BINDING_TARGET_ID_INVALID");
});

test("campus default follows the time of day and yields to zone and place music", () => {
  const current = project();
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_MAIN_GATE" }), "cue.campus_day");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_MAIN_GATE", phase: "night" }), "cue.campus_night");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: null, phase: "night" }), "cue.campus_night");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_SPORTS", phase: "night" }), "cue.sports");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_JUNGSEOK_WOONAM" }), "cue.jeongseok");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_DORM_EAST" }), "cue.dorm");
  for (const zone of ["AREA_BACK_GATE", "AREA_BACK_MARKET_67", "AREA_BACK_MARKET_91", "AREA_BACK_MARKET_NORTH",
    "AREA_BACK_MARKET_WEST", "AREA_CULTURE_STREET"]) {
    assert.equal(cueFor(current, { space: "campus", placeZoneId: zone }), "cue.back_gate", zone);
  }
  const lake = resolveMusicBinding(current, { space: "campus", placeZoneId: "AREA_INKYUNG_STUDENT_CENTER" });
  assert.equal(lake.cue.id, "cue.inkyung");
  assert.equal(lake.targetType, "placeZone");
  const fallback = resolveMusicBinding(current, { space: "campus", placeZoneId: "AREA_HITECH" });
  assert.equal(fallback.targetType, "scene");
  assert.equal(fallback.targetId, MUSIC_SCENE.CAMPUS_DAY);
});

test("the Biryong tower track still wins inside its radius, day or night", () => {
  const current = project();
  for (const phase of ["day", "night"]) {
    const tower = resolveMusicBinding(current, {
      space: "campus", placeZoneId: "AREA_INKYUNG_STUDENT_CENTER", placeId: BIRYONG_PLACE_ID, phase
    });
    assert.equal(tower.binding.id, "binding.biryong-tower.explore");
    assert.equal(tower.cue.id, "cue.biryong-tower.explore");
    assert.equal(tower.asset.id, "music.biryong-tower-01");
    assert.equal(tower.targetType, "place");
    assert.equal(tower.targetId, BIRYONG_PLACE_ID);
  }
  // Without the pack's tracks the project resolves exactly as it did.
  const live = pilotOnly();
  const quiet = resolveMusicBinding(live, { space: "campus", placeZoneId: "AREA_MAIN_GATE", phase: "night", scene: "battle" });
  assert.equal(quiet.cue, null);
  assert.equal(quiet.targetType, "placeZone");
  assert.equal(quiet.targetId, "AREA_MAIN_GATE");
  assert.equal(resolveMusicBinding(live, { space: "lobby" }).cue, null);
  assert.equal(resolveMusicBinding(live, { space: "ROOM_DORM1_LOBBY" }).targetId, "ROOM_DORM1_LOBBY");
});

test("first screen, battle and event are scenes; rooms keep their own binding or silence", () => {
  const current = project();
  assert.equal(cueFor(current, { space: "lobby" }), "cue.title");
  assert.equal(cueFor(current, { space: "lobby", phase: "night" }), "cue.title");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_BUILDING_5_WEST", scene: "battle" }), "cue.battle");
  assert.equal(cueFor(current, { space: "campus", placeZoneId: "AREA_INKYUNG_STUDENT_CENTER", placeId: BIRYONG_PLACE_ID, scene: "battle" }),
    "cue.battle", "a fight overrides place music");
  assert.equal(cueFor(current, { space: MCM_2026_ROOM_ID, scene: "event" }), "cue.event");
  assert.equal(cueFor(current, { space: MCM_2026_ROOM_ID }), null, "the venue has no room binding of its own");
  assert.equal(cueFor(current, { space: "ROOM_DORM1_LOBBY" }), "cue.dorm");
  assert.equal(cueFor(current, { space: "ROOM_PERSONAL_BASIC", phase: "night" }), "cue.dorm");
  assert.equal(cueFor(current, { space: "ROOM_JEONGSEOK_B1_READING" }), "cue.jeongseok");
  assert.equal(cueFor(current, { space: "ROOM_CLUBHOUSE_01" }), null);
  assert.equal(cueFor(current, { space: "biryong-realm" }), null);
  assert.deepEqual(normalizeMusicState({ space: "campus", placeZoneId: "A", scene: "nonsense", phase: "noon" }),
    { space: "campus", placeZoneId: "A" });
  assert.deepEqual(normalizeMusicState({ space: "ROOM_X", placeZoneId: "A", scene: "event", phase: "night" }),
    { space: "ROOM_X", placeZoneId: null, phase: "night", scene: "event" });
});

function runtimeRig() {
  const sources = [], loaded = [], timers = new Map();
  let timerId = 0;
  class Param {
    value = 0;
    cancelScheduledValues() {}
    setValueAtTime(value) { this.value = value; }
    linearRampToValueAtTime(value) { this.value = value; }
    setTargetAtTime(value) { this.value = value; }
  }
  const node = () => ({ connect(next) { return next; }, disconnect() {} });
  const context = {
    state: "running", currentTime: 0,
    createGain() { const gain = node(); gain.gain = new Param(); return gain; },
    createBufferSource() { const source = node(); source.start = () => { source.started = true; }; source.stop = () => { source.stopped = true; }; sources.push(source); return source; },
    async decodeAudioData(bytes) { return { bytes: bytes.byteLength }; }
  };
  const layer = createRuntimeMusicLayer({
    getContext: () => context, getOutput: () => node(),
    loadAssetArrayBuffer: async asset => { loaded.push(asset.id); return new ArrayBuffer(16); },
    setTimeoutFn: handler => { const id = ++timerId; timers.set(id, handler); return id; },
    clearTimeoutFn: id => timers.delete(id)
  });
  const flush = () => { for (const [id, handler] of [...timers]) { timers.delete(id); handler(); } };
  return { layer, loaded, sources, flush };
}

test("day to night crossfades with the pilot's transition; the next track can be fetched ahead", async () => {
  const r = runtimeRig();
  await r.layer.setProject(project());
  await r.layer.setState({ space: "campus", placeZoneId: "AREA_MAIN_GATE" });
  assert.equal(r.layer.status().cueId, "cue.campus_day");
  assert.equal(r.layer.status().activeSources, 1);
  assert.equal(r.sources[0].loopStart, 0.204966);
  assert.equal(r.sources[0].loopEnd, 60.176576);
  assert.deepEqual(r.loaded, ["music.campus_day"]);

  // Shortly before sunset: fetched, not played.
  assert.equal(await r.layer.preload({ space: "campus", placeZoneId: "AREA_MAIN_GATE", phase: "night" }), true);
  assert.deepEqual(r.loaded, ["music.campus_day", "music.campus_night"]);
  assert.equal(r.layer.status().cueId, "cue.campus_day");
  assert.equal(r.layer.status().activeSources, 1);

  await r.layer.setState({ space: "campus", placeZoneId: "AREA_MAIN_GATE", phase: "night" });
  assert.equal(r.layer.status().cueId, "cue.campus_night");
  assert.equal(r.layer.status().activeSources, 2, "both sound during the crossfade");
  assert.equal(r.layer.status().fadingSources, 1);
  assert.deepEqual(r.loaded, ["music.campus_day", "music.campus_night"], "the preloaded track is not fetched again");
  r.flush();
  assert.equal(r.layer.status().activeSources, 1);
  assert.equal(r.sources[0].stopped, true);
  r.layer.dispose();
});

test("decoded tracks are capped: the playing one and the most recent other", async () => {
  const r = runtimeRig();
  await r.layer.setProject(project());
  const visits = ["AREA_MAIN_GATE", "AREA_SPORTS", "AREA_BACK_GATE", "AREA_DORM_SOUTH", "AREA_INKYUNG_STUDENT_CENTER"];
  for (const placeZoneId of visits) {
    await r.layer.setState({ space: "campus", placeZoneId });
    r.flush();
    assert.ok(r.layer.status().decodedTracks <= MAX_DECODED_TRACKS, placeZoneId);
    assert.equal(r.layer.status().activeSources, 1);
  }
  assert.equal(r.layer.status().cueId, "cue.inkyung");
  // Going straight back reuses the kept track; an older one is fetched again.
  await r.layer.setState({ space: "campus", placeZoneId: "AREA_DORM_SOUTH" });
  assert.equal(r.loaded.filter(id => id === "music.dorm").length, 1);
  r.flush();
  await r.layer.setState({ space: "campus", placeZoneId: "AREA_MAIN_GATE" });
  assert.equal(r.loaded.filter(id => id === "music.campus_day").length, 2);
  await r.layer.setState({ space: "lobby" });
  assert.equal(r.layer.status().cueId, "cue.title");
  r.layer.dispose();
  assert.equal(await r.layer.preload({ space: "lobby" }), false);
});
