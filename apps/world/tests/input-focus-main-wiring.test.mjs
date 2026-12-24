import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const inputOwners = readFileSync(new URL("../src/input/world-input-owners.js", import.meta.url), "utf8");

const debugStatus = readFileSync(new URL("../src/runtime/world-debug-status.js", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const orbit = readFileSync(new URL("../src/orbit-camera-controller.js", import.meta.url), "utf8");
const pointerLock = readFileSync(new URL("../src/input/pointer-lock-runtime.js", import.meta.url), "utf8");
const pointerLockHint = readFileSync(new URL("../src/input/pointer-lock-hint.js", import.meta.url), "utf8");
const cameraSettings = readFileSync(new URL("../src/input/camera-input-settings.js", import.meta.url), "utf8");

test("main creates one input focus manager and binds movement/camera adapters", () => {
  assert.match(main, /createInputFocusManager\(\)/);
  assert.match(main, /bindInputFocusRuntime\(\{\s*manager:\s*inputFocus,\s*controller,\s*orbit\s*\}\)/s);
  assert.match(debugStatus, /inputFocus:\s*\{[\s\S]*\.\.\.d\.inputFocus\.snapshot\(\)[\s\S]*owners:/s);
  assert.match(main, /get inputFocus\(\) \{ return inputFocus; \}/);
});

test("P1-A binds desktop Pointer Lock to the shared pointerLockDesired contract", () => {
  assert.match(main, /bindPointerLockRuntime\(\{[\s\S]*manager:\s*inputFocus,[\s\S]*canvas,[\s\S]*orbit,[\s\S]*onStatusChange:/s);
  assert.match(debugStatus, /pointerLock:\s*d\.pointerLock\.status\(\)/);
  assert.match(main, /get pointerLock\(\) \{ return pointerLock; \}/);
  assert.match(pointerLock, /state\.pointerLockDesired === true/);
  assert.match(pointerLock, /pointerType !== "mouse" \|\| event\.button !== 0/);
  assert.match(pointerLock, /documentLike\.pointerLockElement === canvas/);
  assert.match(pointerLock, /orbit\.pointerLook\(Number\(event\.movementX/);
  assert.match(pointerLock, /matchMedia\?\.\("\(pointer: fine\)"\)/);
});

test("P1-C wires Pointer Lock guidance to runtime status changes", () => {
  assert.match(main, /bindPointerLockHint\(document\.getElementById\("pointer-lock-hint"\)\)/);
  assert.match(main, /bindPointerLockRuntime\(\{[\s\S]*onStatusChange:\s*status\s*=>\s*pointerLockHint\.update\(status\)/s);
  assert.match(debugStatus, /pointerLockHint:\s*d\.pointerLockHint\.status\(\)/);
  assert.match(main, /get pointerLockHint\(\) \{ return pointerLockHint; \}/);
  assert.match(pointerLock, /onStatusChange = \(\) => \{\}/);
  assert.match(pointerLockHint, /state: "READY"/);
  assert.match(pointerLockHint, /state: "FALLBACK"/);
});

test("P1-B binds persistent desktop camera settings to OrbitCameraController", () => {
  assert.match(main, /bindCameraInputSettings\(\{[\s\S]*orbit,[\s\S]*mouse-sensitivity[\s\S]*invert-mouse-y[\s\S]*view-settings-status/s);
  assert.match(debugStatus, /cameraInput:\s*d\.cameraInputSettings\.current/);
  assert.match(main, /get cameraInputSettings\(\) \{ return cameraInputSettings; \}/);
  assert.match(cameraSettings, /CAMERA_INPUT_STORAGE_KEY = "inha-world-camera-input-v1"/);
  assert.match(cameraSettings, /orbit\.setMouseLookSettings\(current\)/);
  assert.equal((cameraSettings.match(/sensitivity:\s*sensitivitySelect\.value/g) ?? []).length, 2,
    "both change handlers pass the raw value to normalization");
  assert.doesNotMatch(cameraSettings, /Number\(sensitivitySelect\.value\)/,
    "blank input must not become zero before normalization");
});

test("F/M/E/V gameplay gates consume the shared input focus snapshot", () => {
  assert.match(main, /shouldIgnoreShortcut:\s*\(\)\s*=>\s*!inputFocus\.can\("GAMEPLAY_SHORTCUT"\)/s);
  assert.match(main, /const worldActionsSuspended = \(\) =>\s*!inputFocus\.can\("WORLD_ACTION"\)/s);
  assert.match(main, /if \(!inputFocus\.can\("WORLD_ACTION"\)\) return false;/);
  assert.match(main, /canUseGameplayShortcut:\s*\(\)\s*=>\s*inputFocus\.can\("GAMEPLAY_SHORTCUT"\)/s);
  assert.match(orbit, /if \(!this\.inputEnabled \|\| !this\.canUseGameplayShortcut\(\)\) return;/);
});

test("chat open state owns one CHAT claim and releases the same token", () => {
  assert.match(main, /let chatFocusClaim = null;/);
  assert.match(main, /inputFocus\.claim\("chat", INPUT_FOCUS_POLICY\.CHAT\)/);
  assert.match(main, /inputFocus\.release\(chatFocusClaim\)/);
  assert.match(main, /shouldIgnoreShortcut:\s*\(\)\s*=>\s*!inputFocus\.can\("WORLD_ACTION"\),/);
  assert.doesNotMatch(main, /shouldIgnoreShortcut:[^\n]*fullMap|shouldIgnoreShortcut:[\s\S]{0,180}keyboardHelp/);
});

test("HUD menu, keyboard help and Full Map use reusable BLOCKING_UI owners", () => {
  for (const owner of ["hud-menu", "keyboard-help", "full-map"]) {
    assert.match(inputOwners, new RegExp(`ownerId: "${owner}".*policy: INPUT_FOCUS_POLICY\\.BLOCKING_UI`, "s"));
  }
  assert.match(main, /onOpen:\s*\(\)\s*=>\s*\{\s*hudMenuInput\.acquire\(\)/s);
  assert.match(main, /onClose:\s*\(\)\s*=>\s*\{ hudMenuInput\.release\(\); \}/);
  assert.match(main, /onOpen:\s*\(\)\s*=>\s*\{\s*keyboardHelpInput\.acquire\(\)/s);
  assert.match(main, /onClose:\s*\(\)\s*=>\s*\{ keyboardHelpInput\.release\(\); \}/);
  assert.match(main, /onOpen:\s*\(\)\s*=>\s*\{\s*fullMapInput\.acquire\(\)/s);
  assert.match(main, /onClose:\s*\(\)\s*=>\s*\{\s*fullMapInput\.release\(\);[^}]*minimap\?\.update\(\{ force: true \}\);\s*\}/);
  assert.doesNotMatch(
    main,
    /fullMap = createFullMapController\([\s\S]*?controller\.setInputEnabled\(false\); orbit\.setInputEnabled\(false\)[\s\S]*?documentLike:/s,
    "Full Map no longer owns movement/camera through direct toggles"
  );
});

test("Shop, Inventory and Wardrobe use BLOCKING_UI owners before closing sibling panels", () => {
  for (const owner of ["shop", "inventory", "wardrobe"]) {
    assert.match(inputOwners, new RegExp(`ownerId: "${owner}".*policy: INPUT_FOCUS_POLICY\\.BLOCKING_UI`, "s"));
  }

  const commerce = readFileSync(new URL("../src/inventory/world-commerce-panel-bindings.js", import.meta.url), "utf8");
  const inventory = commerce.match(/inventoryOpen\(button, open\) \{[\s\S]*?shopChange\(/)?.[0] ?? "";
  const shop = commerce.match(/shopOpen\(open\) \{[\s\S]*?dormDialogueOpen\(/)?.[0] ?? "";
  const wardrobe = commerce.match(/wardrobeOpen\(button, open\) \{[\s\S]*?mobilitySummon\(/)?.[0] ?? "";
  for (const [block, owner, peer] of [[inventory, "inventoryInput", "shopPanel"], [shop, "shopInput", "inventoryPanel"], [wardrobe, "wardrobeInput", "shopPanel"]]) {
    const acquire = block.indexOf(owner + ".acquire()");
    const close = block.indexOf(peer + "().setOpen(false)");
    assert.ok(acquire >= 0 && close > acquire);
    assert.ok(block.includes(owner + ".release()"));
  }
  assert.match(main, /createInventoryPanel\(\{[\s\S]*onOpenChange: open => commerceBindings\.inventoryOpen\(inventoryButton, open\)/);
  assert.match(main, /createShopPanel\(\{[\s\S]*onOpenChange: commerceBindings\.shopOpen/);
  assert.match(main, /createWardrobePanel\(\{[\s\S]*onOpenChange: open => commerceBindings\.wardrobeOpen\(wardrobeButton, open\)/);

  for (const block of [inventory, shop, wardrobe]) {
    assert.doesNotMatch(block, /controller\.setInputEnabled\(/);
    assert.doesNotMatch(block, /orbit\.setInputEnabled\(/);
  }
});

test("Lobby stays SYSTEM_LOCK while the entry transition preserves desktop Pointer Lock", () => {
  assert.match(inputOwners, /ownerId: "lobby-world".*policy: INPUT_FOCUS_POLICY\.SYSTEM_LOCK/s);
  assert.match(inputOwners, /ownerId: "lobby-transition"[\s\S]*priority: INPUT_FOCUS_POLICY\.SYSTEM_LOCK\.priority \+ 10[\s\S]*pointerLockDesired: true/s);
  assert.match(main, /createLobbyWorldMode\(\{[\s\S]*onActiveChange:\s*\(active\)\s*=>\s*\{[\s\S]*lobbyWorldInput\.acquire\(\)[\s\S]*lobbyWorldInput\.release\(\)/s);
  assert.match(main, /createLobbyTransition\(\{[\s\S]*onActiveChange:\s*\(active\)\s*=>\s*\{[\s\S]*lobbyTransitionInput\.acquire\(\)[\s\S]*lobbyTransitionInput\.release\(\)/s);
  assert.match(debugStatus, /lobbyWorld:\s*d\.lobbyWorldInput\.active/);
  assert.match(main, /get lobbyWorldInput\(\) \{ return lobbyWorldInput; \}/);
  assert.match(debugStatus, /lobbyTransition:\s*d\.lobbyTransitionInput\.active/);
  assert.match(main, /get lobbyTransitionInput\(\) \{ return lobbyTransitionInput; \}/);
});

test("Profile and View Settings use BLOCKING_UI owners", () => {
  for (const owner of ["profile", "view-settings"]) {
    assert.match(inputOwners, new RegExp(`ownerId: "${owner}".*policy: INPUT_FOCUS_POLICY\\.BLOCKING_UI`, "s"));
  }
  assert.match(main, /createCampusProfile\(player, camera, canvas, \{[\s\S]*onOpenChange:\s*\(open\)[\s\S]*profileInput\.acquire\(\)[\s\S]*profileInput\.release\(\)/s);
  assert.match(main, /createViewDistanceSettings\(streaming,camera,graphics,\{[\s\S]*onOpenChange:\s*\(open\)[\s\S]*viewSettingsInput\.acquire\(\)[\s\S]*viewSettingsInput\.release\(\)/s);
  assert.match(debugStatus, /profile:\s*d\.profileInput\.active/);
  assert.match(main, /get profileInput\(\) \{ return profileInput; \}/);
  assert.match(debugStatus, /viewSettings:\s*d\.viewSettingsInput\.active/);
  assert.match(main, /get viewSettingsInput\(\) \{ return viewSettingsInput; \}/);
});

test("Social and Guestbook surfaces use BLOCKING_UI owners with safe handoffs", () => {
  for (const owner of ["friend-panel", "nearby-panel", "player-card", "guestbook"]) {
    assert.match(inputOwners, new RegExp(`ownerId: "${owner}".*policy: INPUT_FOCUS_POLICY\\.BLOCKING_UI`, "s"));
  }
  const socialPanels = readFileSync(new URL("../src/social/world-social-panels.js", import.meta.url), "utf8");
  assert.match(main, /createWorldSocialPanelBindings\(\{\s*document, playerCardInput, nearbyPanelInput, friendPanelInput, guestbookInput,/);
  for (const [creator, method, owner] of [
    ["createPlayerCard", "playerCard", "playerCardInput"],
    ["createNearbyPanel", "nearby", "nearbyPanelInput"],
    ["createFriendPanel", "friend", "friendPanelInput"],
    ["createGuestbookPanel", "guestbook", "guestbookInput"]
  ]) {
    assert.match(main, new RegExp(creator + "\\(\\s*(?:\\{\\s*\\.\\.\\.)?socialPanels\\." + method + "\\(\\)"));
    const methodSource = socialPanels.split("        " + method + "() {")[1]?.split("\n        },")[0];
    assert.ok(methodSource);
    assert.match(methodSource, new RegExp("onOpenChange: \\(open\\) => \\{\\s*if \\(open\\)\\s*d\\." + owner + "\\.acquire\\(\\);\\s*else\\s*d\\." + owner + "\\.release\\(\\)"));
  }
  assert.match(socialPanels, /const opening = d\.playerCard\(\)\.openUser\([\s\S]*await d\.guestbookPanel\(\)\.setOpen\(false\)/s,
    "guestbook → player card acquires destination before releasing guestbook");
  assert.match(socialPanels, /d\.document\.getElementById\("open-profile"\)\?\.click\(\);\s*await d\.guestbookPanel\(\)\.setOpen\(false\)/s,
    "guestbook → own profile acquires profile before releasing guestbook");
  assert.match(main, /const opening = guestbookPanel\.setOpen\(true\);[\s\S]*playerCard\.close\(\);[\s\S]*return opening;/s,
    "world guestbook entry acquires guestbook before closing player card");
  assert.doesNotMatch(main, /onOpen:\s*\(\)\s*=>\s*\{ controller\.keys\.clear\(\); playerCard\.close\(\)/);
});

test("Room transition and Back Gate arrival use SYSTEM_LOCK owners", () => {
  for (const owner of ["room-transition", "back-gate-arrival"]) {
    assert.match(inputOwners, new RegExp(`ownerId: "${owner}".*policy: INPUT_FOCUS_POLICY\\.SYSTEM_LOCK`, "s"));
  }
  const bindings = readFileSync(new URL('../src/rooms/world-region-bindings.js', import.meta.url), 'utf8');
  assert.match(main, /createRoomTransition\(\{[\s\S]*onBusyChange:\s*regionBindings\.roomBusy/s);
  assert.match(bindings, /roomBusy\(busy\) \{[\s\S]*d\.roomTransitionInput\.acquire\(\)[\s\S]*d\.roomTransitionInput\.release\(\)/s);
  assert.match(main, /createBackGateArrivalEvent\(\{[\s\S]*onInputLockChange:\s*\(locked\)[\s\S]*backGateArrivalInput\.acquire\(\)[\s\S]*backGateArrivalInput\.release\(\)/s);
  assert.match(debugStatus, /roomTransition:\s*d\.roomTransitionInput\.active/);
  assert.match(main, /get roomTransitionInput\(\) \{ return roomTransitionInput; \}/);
  assert.match(debugStatus, /backGateArrival:\s*d\.backGateArrivalInput\.active/);
  assert.match(main, /get backGateArrivalInput\(\) \{ return backGateArrivalInput; \}/);
});

test("MCM info modal is the last BLOCKING_UI owner and legacy world-action list is gone", () => {
  assert.match(inputOwners, /ownerId: "mcm-event-info".*policy: INPUT_FOCUS_POLICY\.BLOCKING_UI/s);
  assert.match(main, /createMcm2026EventUi\(\{[\s\S]*onOpenChange:\s*\(open\)[\s\S]*mcmEventInfoInput\.acquire\(\)[\s\S]*mcmEventInfoInput\.release\(\)/s);
  assert.match(main, /const worldActionsSuspended = \(\) => !inputFocus\.can\("WORLD_ACTION"\);/);
  const worldGate = main.match(/const worldActionsSuspended = \(\) =>[^;]+;/)?.[0] ?? "";
  assert.equal(worldGate, 'const worldActionsSuspended = () => !inputFocus.can("WORLD_ACTION");');
  assert.doesNotMatch(worldGate, /mcmEventUi|hudMenu|Panel|openState/);
  assert.match(debugStatus, /mcmEventInfo:\s*d\.mcmEventInfoInput\.active/);
  assert.match(main, /get mcmEventInfoInput\(\) \{ return mcmEventInfoInput; \}/);
});

test("dialogue F-close behavior remains ahead of the new world-action gate", () => {
  const mcmClose = main.indexOf("mcmEventRuntime.isDialogueOpen() === true");
  const npcClose = main.indexOf("npcTest?.isConversationOpen?.() === true", mcmClose);
  const focusGate = main.indexOf('if (!inputFocus.can("WORLD_ACTION")) return false;', npcClose);

  assert.ok(mcmClose >= 0);
  assert.ok(npcClose > mcmClose);
  assert.ok(focusGate > npcClose);
});
