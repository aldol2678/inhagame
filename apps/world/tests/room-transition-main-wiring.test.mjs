import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createWorldFurnitureSceneBindings } from "../src/rooms/world-furniture-scene-bindings.js";
import { createWorldFrameStages } from "../src/runtime/world-frame-stages.js";

const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

test("main update holds all local gameplay consumers while only rendering the transitional camera", () => {
  assert.match(main, /if \(worldFrameStages\.handleGuardedFrame\(dt\)\) return;/);
  let busy = true;
  let regionBusy = false;
  let authorityPending = false;
  const calls = [];
  const stage = createWorldFrameStages({
    shopPanel: { open: false }, dormShop: { update() {} },
    photoMode: { update() {} }, syncAudio: () => calls.push("audio"), rooms: { status: () => ({ busy }) },
    biryongRealm: { get busy() { return regionBusy; } },
    personalRoomInteraction: { get opening() { return authorityPending; } },
    playerActivityAudio: { reset: () => calls.push("audio-reset") },
    lobbyWorld: { active: false }, lobbyTransition: { active: false }, cinematic: { active: false },
    roomSession: { update: () => calls.push("room-pose") },
    orbit: { apply: () => calls.push("camera") },
    player: { getLocalPosition: () => ({ x: 0, y: 1.15, z: 0 }) },
    character: { eyeHeight: 1.6 }
  });
  const frame = dt => { if (!stage.handleGuardedFrame(dt)) calls.push("remaining-gameplay"); };
  frame(.016);
  assert.deepEqual(calls, ["audio", "audio-reset", "camera"], "no source-room pose, campus place update, auto movement or furniture refresh");
  busy = false; calls.length = 0; frame(.016);
  assert.deepEqual(calls, ["audio", "room-pose", "remaining-gameplay"]);
  authorityPending = true; calls.length = 0; frame(.016);
  assert.deepEqual(calls, ["audio", "audio-reset", "camera"], "authority lookup holds local movement at the doorway while the source keeps rendering");
  authorityPending = false;
  regionBusy = true; calls.length = 0; frame(.016);
  assert.deepEqual(calls, ["audio", "audio-reset", "camera"], "regional handoff has the same frame isolation");
});

test("late furniture readback cannot teleport an intermediate lobby pose using personal-room colliders", () => {
  assert.match(main, /const moveOutOfFurniture = furnitureSceneBindings.moveOutOfFurniture/);
  let busy = true;
  let moves = 0;
  const bindings = createWorldFurnitureSceneBindings({
    rooms: () => ({ currentSpace: "ROOM_PERSONAL_BASIC", status: () => ({ busy }) }),
    player: { getLocalPosition: () => ({ x: 4.3, z: 3.93 }), setLocalPosition: () => { moves += 1; } },
    personalRoomScene: { ownedFurniture: { obstacles: [{ id: "chair_1", minX: 4, maxX: 4.5, minZ: 3.5, maxZ: 4 }] } },
    spawn: { position: { x: 0, y: 1.15, z: 0 } }, controller: { velocityY: 0 }
  });
  const move = bindings.moveOutOfFurniture;
  move(); assert.equal(moves, 0);
  busy = false; move(); assert.equal(moves, 1, "normal personal-room collision correction remains");
});

test("main reports transition errors and snapshots the actual location label", () => {
  const regions = readFileSync(new URL("../src/rooms/world-region-bindings.js", import.meta.url), "utf8");
  assert.match(main, /onError: regionBindings\.roomError/);
  assert.match(regions, /roomError\(\{ recovered \}\)[\s\S]*다시 시도[\s\S]*새로고침/);
  assert.match(main, /getLocationLabel: regionBindings\.getLocationLabel/);
  assert.match(regions, /getLocationLabel\(\) \{ return d\.zoneEl\.textContent/);
  const furnitureBindings = readFileSync(new URL("../src/rooms/world-furniture-scene-bindings.js", import.meta.url), "utf8");
  assert.match(main, /onChange: furnitureSceneBindings.onFurnitureChange/);
  assert.match(furnitureBindings, /if \(!d.rooms\(\).status\(\).busy && d.rooms\(\).currentSpace === "ROOM_PERSONAL_BASIC"\)/,
    "pending furniture readback does not replace the transitional map");
});
