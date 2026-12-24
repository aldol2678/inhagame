import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INPUT_FOCUS_POLICY, createInputFocusManager } from "../src/input/input-focus-manager.js";
import { createInputFocusOwner } from "../src/input/input-focus-owner.js";
import { createWorldInputOwners, createCommissionTrialInput, createWaterPathInput, createJeongseokRecoveryInput } from "../src/input/world-input-owners.js";
import { INKYUNG_WATER_PATH_OWNER_ID } from "../src/minigames/world/inkyung-water-path-interaction.js";

// Frozen M04 registration contract, independent of the extracted source.
const golden = [
  ["hudMenuInput", "hud-menu", "BLOCKING_UI"],
  ["keyboardHelpInput", "keyboard-help", "BLOCKING_UI"],
  ["fullMapInput", "full-map", "BLOCKING_UI"],
  ["shopInput", "shop", "BLOCKING_UI"],
  ["dormShopDialogueInput", "dorm-shop-dialogue", "BLOCKING_UI"],
  ["backgateTransitInput", "backgate-transit", "BLOCKING_UI"],
  ["biryongRegionTransitionInput", "biryong-region-transition", "SYSTEM_LOCK"],
  ["furnitureInput", "room-furniture", "BLOCKING_UI"],
  ["cookingInput", "room-cooking", "BLOCKING_UI"],
  ["trophyDisplayInput", "room-trophy-display", "BLOCKING_UI"],
  ["inventoryInput", "inventory", "BLOCKING_UI"],
  ["mobilityBookInput", "mobility-book", "BLOCKING_UI"],
  ["wardrobeInput", "wardrobe", "BLOCKING_UI"],
  ["dailyQuizInput", "daily-quiz", "BLOCKING_UI"],
  ["attendanceInput", "attendance", "BLOCKING_UI"],
  ["lifeSkillBookInput", "life-skill-book", "BLOCKING_UI"],
  ["fishingInput", "fishing", "BLOCKING_UI"],
  ["questJournalInput", "quest-journal", "BLOCKING_UI"],
  ["inkyungDailyInput", "inkyung-daily-dialogue", "BLOCKING_UI"],
  ["npcDialogueInput", "npc-dialogue", "BLOCKING_UI"],
  ["mcmDialogueInput", "mcm-dialogue", "BLOCKING_UI"],
  ["biryongScriptedInput", "biryong-scripted", "BLOCKING_UI"],
  ["lobbyWorldInput", "lobby-world", "SYSTEM_LOCK"],
  ["lobbyTransitionInput", "lobby-transition", "TRANSITION"],
  ["profileInput", "profile", "BLOCKING_UI"],
  ["viewSettingsInput", "view-settings", "BLOCKING_UI"],
  ["friendPanelInput", "friend-panel", "BLOCKING_UI"],
  ["nearbyPanelInput", "nearby-panel", "BLOCKING_UI"],
  ["playerCardInput", "player-card", "BLOCKING_UI"],
  ["guestbookInput", "guestbook", "BLOCKING_UI"],
  ["roomTransitionInput", "room-transition", "SYSTEM_LOCK"],
  ["backGateArrivalInput", "back-gate-arrival", "SYSTEM_LOCK"],
  ["mcmEventInfoInput", "mcm-event-info", "BLOCKING_UI"],
  ["commissionTrialInput", "commission-trial", "BLOCKING_UI"],
  ["waterPathInput", INKYUNG_WATER_PATH_OWNER_ID, "BLOCKING_UI"],
  ["jeongseokRecoveryInput", "jeongseok-recovery", "SYSTEM_LOCK"]
];
const policy = k => k === "TRANSITION"
  ? { ...INPUT_FOCUS_POLICY.SYSTEM_LOCK, priority: 110, cursor: "HIDDEN", pointerLockDesired: true }
  : INPUT_FOCUS_POLICY[k];
function handles(manager) {
  return {...createWorldInputOwners(manager),
    commissionTrialInput: createCommissionTrialInput(manager),
    waterPathInput: createWaterPathInput(manager, INKYUNG_WATER_PATH_OWNER_ID),
    jeongseokRecoveryInput: createJeongseokRecoveryInput(manager)};
}
test("all 36 owner handles preserve IDs, complete policies and inactive construction", () => {
  const calls = []; const token = {};
  const manager = { claim(id,p) { calls.push([id,p]); return token; }, release(t) { assert.equal(t,token); return true; }};
  const owners = handles(manager);
  assert.deepEqual(Object.keys(owners), golden.map(([name])=>name));
  assert.equal(calls.length, 0);
  for (const [name,id,k] of golden) {
    const owner = owners[name];
    assert.equal(owner.active,false);
    assert.equal(owner.acquire(),true);
    assert.equal(owner.acquire(),false);
    assert.deepEqual(calls.at(-1),[id,policy(k)]);
    assert.equal(owner.release(),true);
    assert.equal(owner.release(),false);
  }
  assert.equal(calls.length,36);
});
test("12,000 deterministic owner operations preserve focus, pointerlock, and events", () => {
  const a=createInputFocusManager(), b=createInputFocusManager();
  const legacy=Object.fromEntries(golden.map(([name,id,k])=>[name,createInputFocusOwner({manager:a,ownerId:id,policy:policy(k)})]));
  const candidate=handles(b), keys=Object.keys(legacy);
  const ae=[],be=[];a.subscribe(s=>ae.push(s));b.subscribe(s=>be.push(s));
  let seed=20261223; const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  for(let i=0;i<12000;i++){
    const name=keys[Math.floor(rand()*keys.length)];
    const action=rand()<.5?"acquire":"release";
    assert.equal(candidate[name][action](),legacy[name][action]());
    assert.deepEqual(b.snapshot(),a.snapshot());
    assert.equal(candidate[name].active,legacy[name].active);
  }
  assert.deepEqual(be,ae);
  for(const name of keys){candidate[name].release();legacy[name].release();}
  assert.deepEqual(b.snapshot(),a.snapshot());
  assert.equal(b.size,0);
});
test("main destructures all 33 core handles and constructs late owners at feature sites",()=>{
  const main=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
  // Search the final opening const brace before the exact call rather than earlier imports.
  const end=main.indexOf("} = createWorldInputOwners(inputFocus);");
  const start=main.lastIndexOf("const {",end);
  assert.ok(end>start && start>=0);
  assert.deepEqual(main.slice(start+7,end).split(",").map(s=>s.trim()),golden.slice(0,33).map(([name])=>name));
  assert.match(main,/const commissionTrialInput = createCommissionTrialInput\(inputFocus\)/);
  assert.match(main,/const waterPathInput = createWaterPathInput\(inputFocus, INKYUNG_WATER_PATH_OWNER_ID\)/);
  assert.match(main,/const jeongseokRecoveryInput = createJeongseokRecoveryInput\(inputFocus\)/);
  assert.doesNotMatch(main,/createInputFocusOwner\(/);
});
