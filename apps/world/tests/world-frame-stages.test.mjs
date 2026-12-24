import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createWorldFrameStages } from "../src/runtime/world-frame-stages.js";
import { legacyGuardedFrame, legacyLocomotion } from "./fixtures/world-frame-stages-legacy.mjs";

function runLegacy(d) {
  const context = { performance: { now: d.now } };
  Object.defineProperties(context, Object.getOwnPropertyDescriptors(d));
  const legacy = vm.runInNewContext(`
    const LOBBY_SUMMARY_INTERVAL_S = 0.25;
    let lobbySummaryElapsed = LOBBY_SUMMARY_INTERVAL_S, lobbyHudSettledKey = null;
    let furnitureRefreshSeconds = 0, lastAudioDebugAt = 0;
    ({
      handleGuardedFrame(dt) { ${legacyGuardedFrame}\nreturn false; },
      updateLocomotion(dt, inside) { ${legacyLocomotion}\n}
    })
  `, context);
  return {
    handleGuardedFrame: dt => legacy.handleGuardedFrame(dt) !== false,
    updateLocomotion: (dt, inside) => legacy.updateLocomotion(dt, inside)
  };
}

const defaultState = {
  busy: false, authorityPending: false, regionBusy: false, room: false, lobby: false, lobbyTransition: false,
  cinematic: false, shop: true, access: true, accessPresent: true, combat: false, mounted: false,
  seated: false, hitstop: false, photo: false, minimap: true, fullMap: true, furniture: true,
  roomSession: true, audioDebug: true, worldAudio: true, activeScene: true, autoMove: true,
  navigation: true, biryong: true, suppressor: true, grounded: true, inputEnabled: true, moving: true,
  swimming: false, blocks: false, combatOffsets: true, x: 0, now: 500, clockStep: 2, jeongseokCheckAt: 0
};

function createRig(overrides = {}) {
  const s = { ...defaultState, ...overrides };
  const log = [];
  const record = (name, ...args) => { log.push([name, ...args]); };
  const operation = (name, result) => (...args) => { record(name, ...args); return result; };
  const pos = { x: s.x, y: 1.6, z: 2, clone() { record("position.clone", this.x, this.y, this.z); return { x: this.x, y: this.y, z: this.z }; } };
  // Position object references in arguments are captured by value at each invocation.
  const position = () => { pos.x = s.x; record("position", pos.x, pos.y, pos.z); return pos; };
  const audioEl = { _text: "", set textContent(v) { record("audioDebug", v); this._text = v; }, get textContent() { return this._text; } };
  const plain = point => ({ x: point.x, y: point.y, z: point.z });
  const d = {
    syncAudio: operation("syncAudio"), photoMode: { update: operation("photoMode"), get active() { return s.photo; } },
    dormShop: { update: operation("dormShop") },
    shopPanel: { get open() { return s.shop; }, setOpen(open) { record("shop.setOpen", open); s.shop = open; } },
    get activeShopAccess() { record("access.get"); return s.accessPresent ? () => { record("access"); return s.access; } : null; },
    rooms: { status() { record("rooms.status"); return { busy: s.busy }; }, get currentSpace() { return s.room ? "ROOM_PERSONAL_BASIC" : "campus"; } },
    personalRoomInteraction: { get opening() { return s.authorityPending; } },
    biryongRealm: { get busy() { return s.regionBusy; } },
    lobbyWorld: { get active() { return s.lobby; }, update: operation("lobby.update") },
    lobbyTransition: { get active() { return s.lobbyTransition; }, update: operation("lobbyTransition.update") },
    controller: {
      get mounted() { return s.mounted; },
      get grounded() { return s.grounded; },
      get moving() { return s.moving; },
      get inputEnabled() { return s.inputEnabled; },
      get swimming() { return s.swimming; },
      space: { id: "campus" },
      get groundMovementLocks() { return { size: s.blocks ? 1 : 0 }; },
      walkSpeed: 7, sprintSpeed: 12, groundY: 0.5,
      update(dt, yaw) { record("controller.update", dt, yaw); s.x += 1; s.grounded = false; }
    },
    combatRuntime: { get active() { return s.combat; } },
    playerActivityAudio: { reset: operation("activity.reset"), status: operation("activity.status", { playing: false }),
      observeMove(input) { record("activity.observeMove", { ...input, from: plain(input.from), to: plain(input.to) }); } },
    orbit: { yaw: 0.7, firstPerson: true, apply(point, eyeHeight) { record("orbit.apply", plain(point), eyeHeight); }, setMounted: operation("orbit.mounted") },
    player: { getLocalPosition: position },
    character: { eyeHeight: 1.6, setMounted: operation("character.mounted"), setFirstPerson: operation("character.firstPerson"), update: operation("character.update") },
    get roomSession() { return s.roomSession ? { update: operation("session.update") } : null; },
    get roomFurniture() { return s.furniture ? { refresh: operation("furniture.refresh") } : null; },
    get audioDebug() { return s.audioDebug ? audioEl : null; },
    now: () => { record("now", s.now); const n = s.now; s.now += s.clockStep; return n; },
    get worldAudio() { return s.worldAudio ? { status: operation("worldAudio.status", { mode: "ready" }) } : null; },
    get inkyungLivingMoment() { return s.suppressor ? { setSuppressed: operation("living.suppressed") } : null; },
    guestbookWorldLabel: { hide: operation("guestbook.hide") }, contextActions: { set: operation("context.set") },
    backgateTransitPanel: { setOpen: operation("backgate.setOpen") },
    lobbyPresenceSummary: { update: operation("lobbyPresence.update") }, lobbyQuestHighlight: { update: operation("lobbyQuest.update") },
    backGateLock: { refresh: operation("backGate.refresh") }, helicopterFlightHud: { update: operation("flightHUD.update") },
    streaming: { update(dt, point, ...rest) { record("streaming.update", dt, plain(point), ...rest); } },
    places: { update(point) { record("places.update", plain(point)); } },
    get minimap() { return s.minimap ? { update: operation("minimap.update") } : null; },
    get fullMap() { return s.fullMap ? { update: operation("fullMap.update") } : null; },
    renderNavigationHud: operation("navigationHUD"),
    cinematic: { get active() { return s.cinematic; }, update: operation("cinematic.update"), streamingInterestPoints: operation("cinematic.interest", [{ x: 3, z: 4 }]), applyCamera: operation("cinematic.camera") },
    follow: { update: operation("follow.update") },
    get playerAutoMove() { return s.autoMove ? { update(snapshot, point) { record("autoMove.update", snapshot, plain(point)); } } : null; },
    get navigation() { return s.navigation ? { getSnapshot: operation("navigation.snapshot", { status: "moving" }) } : null; },
    jeongseokInterior: { update: operation("interior.update") },
    jeongseokScenes: { activeScene() { record("scene.active"); return s.activeScene ? { setGateAccess: operation("scene.gate") } : null; } },
    jeongseokPolicy: { allowsStay: operation("scene.policy", true) },
    get jeongseokCheckAt() { return s.jeongseokCheckAt; },
    refreshJeongseokStay: () => { record("scene.refresh"); s.jeongseokCheckAt = s.now; },
    seating: { beforeController() { record("seat.before"); return s.seated; } },
    seats: { get isSeated() { return s.seated; } },
    combatFeedback: { hitstopActive: () => { record("hitstop"); return s.hitstop; }, poseOffsets: () => { record("combat.offset"); return s.combatOffsets ? { y: 1 } : null; } },
    combatWorldMotion: { update: operation("combat.motion") },
    emotes: { update: operation("emote.update", "wave") },
    locomotion: () => { record("locomotion"); return { mounted: s.mounted, moving: !s.seated && s.moving, grounded: s.grounded }; },
    emoteMenu: { setAvailable: operation("emote.available") },
    roadviewGroundHeight: operation("road.height", 0.1),
    get biryong() { return s.biryong ? { poseOffsets: operation("biryong.offset", { y: 2 }) } : null; }
  };
  return { d, s, log };
}

const canonical = value => JSON.parse(JSON.stringify(value));

test("exact original guarded-frame + locomotion callback traces across mixed world state and dt", () => {
  let comparisons = 0;
  let events = 0;
  for (let bits = 0; bits < 2048; bits++) {
    const bit = n => Boolean(bits & (1 << n));
    const initial = {
      busy: bit(0), authorityPending: bit(1), regionBusy: bit(2), lobby: bit(3), lobbyTransition: bit(4),
      cinematic: bit(5), room: bit(6), shop: bit(7), access: bit(8), seated: bit(9), photo: bit(10),
      mounted: bit(9), combat: bit(6), hitstop: bit(8), worldAudio: bit(1), roomSession: bit(2), furniture: bit(7),
      audioDebug: bit(10), suppressor: bit(9), minimap: bit(8), fullMap: bit(6), activeScene: bit(2),
      autoMove: bit(3), navigation: bit(4), biryong: bit(5), combatOffsets: bit(7), grounded: bit(6), blocks: bit(10),
      swimming: bit(1), moving: bit(2), inputEnabled: bit(3)
    };
    const before = createRig(initial), after = createRig(initial);
    const oldStage = runLegacy(before.d), newStage = createWorldFrameStages(after.d);
    // Includes multiple frames and transitions, crossing furniture refresh, lobby summary and audio debug boundaries.
    const sequence = [
      [0.016, {}], [0.09, { busy: false, authorityPending: false, regionBusy: false }],
      [0.25, { lobby: false, lobbyTransition: false, cinematic: false, room: true, shop: true, now: 30_001 }],
      [14.9, {}], [0.25, { lobby: true, minimap: false }], [0.016, { minimap: true }],
      [0.016, {}], [0.016, { x: 7 }], [0.3, { lobby: false, lobbyTransition: true }],
      [0.016, { lobbyTransition: false, cinematic: true }],
      [0.016, { cinematic: false, room: false, photo: true }],
      [0.016, { lobby: true, x: 7 }],
    ];
    for (const [dt, change] of sequence) {
      for (const r of [before, after]) Object.assign(r.s, change);
      const oldGuard = oldStage.handleGuardedFrame(dt), newGuard = newStage.handleGuardedFrame(dt);
      assert.equal(newGuard, oldGuard, `guard bits=${bits}, step=${dt}`);
      if (!oldGuard) {
        oldStage.updateLocomotion(dt, before.s.room);
        newStage.updateLocomotion(dt, after.s.room);
      }
      assert.deepEqual(canonical(after.log), canonical(before.log), `callbacks bits=${bits}, step=${dt}`);
      assert.deepEqual(after.s, before.s, `mutations bits=${bits}, step=${dt}`);
      comparisons++;
      events += after.log.length;
      before.log.length = after.log.length = 0;
    }
  }
  assert.equal(comparisons, 24576);
  console.log(`Frame differential: ${comparisons} frames, ${events} callbacks, 0 mismatch.`);
});

test("lobby, transition and cinematic maintain raw versus capped dt and only one camera owner", () => {
  const r = createRig({ lobby: true, lobbyTransition: true, cinematic: true, audioDebug: false });
  const stage = createWorldFrameStages(r.d);
  assert.equal(stage.handleGuardedFrame(0.2), true);
  assert.ok(r.log.some(e => e[0] === "lobbyTransition.update" && e[1] === 0.05));
  assert.ok(r.log.some(e => e[0] === "streaming.update" && e[1] === 0.2));
  assert.ok(!r.log.some(e => ["lobby.update", "cinematic.update", "controller.update"].includes(e[0])));
  r.log.length = 0; r.s.lobbyTransition = false; r.s.lobby = false;
  assert.equal(stage.handleGuardedFrame(0.2), true);
  assert.ok(r.log.some(e => e[0] === "cinematic.update" && e[1] === 0.2));
  assert.ok(r.log.some(e => e[0] === "streaming.update" && e[1] === 0.05));
  assert.deepEqual(r.log.filter(e => e[0].endsWith(".camera") || e[0] === "orbit.apply").map(e => e[0]), ["orbit.apply", "cinematic.camera"]);
});

test("synchronous exceptions retain fail semantics; downstream stage operations do not run", () => {
  const r = createRig();
  r.d.photoMode.update = () => { throw new Error("photo-fault"); };
  const stage = createWorldFrameStages(r.d);
  assert.throws(() => stage.handleGuardedFrame(0.1), /photo-fault/);
  assert.deepEqual(r.log, [["syncAudio"]]);
  r.log.length = 0;
  r.d.follow.update = () => { throw new Error("follow-fault"); };
  assert.throws(() => stage.updateLocomotion(0.1, false), /follow-fault/);
  assert.deepEqual(r.log, [["living.suppressed", false]]);
});

test("late minimap, room session and active shop access remain live", () => {
  const r = createRig({ lobby: true, minimap: false, roomSession: false, audioDebug: false, accessPresent: false });
  const stage = createWorldFrameStages(r.d);
  assert.equal(stage.handleGuardedFrame(0.016), true);
  assert.ok(r.log.every(e => e[0] !== "session.update" && e[0] !== "minimap.update"));
  Object.assign(r.s, { minimap: true, roomSession: true, lobby: false, accessPresent: true, access: false });
  r.log.length = 0;
  assert.equal(stage.handleGuardedFrame(0.016), false);
  assert.ok(r.log.some(e => e[0] === "session.update"));
  assert.ok(r.log.some(e => e[0] === "shop.setOpen" && e[1] === false));
  r.s.lobby = true; r.log.length = 0;
  assert.equal(stage.handleGuardedFrame(0.016), true);
  assert.ok(r.log.some(e => e[0] === "minimap.update"));
});
