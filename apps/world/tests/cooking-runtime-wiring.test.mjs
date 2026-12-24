import { readFileSync as readFrameFile } from "node:fs";
const frameReadbackSource = readFrameFile(new URL("../src/runtime/world-frame-readbacks.js", import.meta.url), "utf8").replace(/\(0, d\.(\w+)\)/g, "$1").replace(/\bd\./g, "");
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const inputOwners = readFileSync(new URL("../src/input/world-input-owners.js", import.meta.url), "utf8");

const housing = readFileSync(new URL('../src/rooms/world-housing-panels.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('closed Cooking B2 is wired into the shared B1 provider without a runtime activation flag', () => {
  assert.match(main, /import \{ createCookingFeature \} from "\.\/rooms\/cooking-feature\.js"/);
  assert.match(main, /cook: cookingFeature.handler/);
  assert.match(main, /isAvailable: feature => cookingFeature.isAvailable\(feature\)/);
  const setup = main.slice(main.indexOf('cookingFeature = createCookingFeature({'), main.indexOf('const roomFurnitureFunctions ='));
  assert.match(setup, /getRoomState: getRoomFunctionState/); assert.doesNotMatch(setup, /isAvailable:|localStorage|startupParams|true\s*[,}]/);
  assert.match(setup, /getUserId: \(\) => roomFunctionAccountId/);
});
test('cooking acquires blocking focus and closes on takeover, account reset, transitions and pagehide', () => {
  assert.match(inputOwners, /ownerId: "room-cooking", policy: INPUT_FOCUS_POLICY.BLOCKING_UI/);
  assert.match(main, /onOpenChange: housingPanelBindings.cooking/);
  assert.match(housing, /if \(!open\) \{\s*d.cookingInput.release\(\)/);
  assert.match(main, /inputFocus.subscribe\(housingPanelBindings.observeFocus\)/);
  assert.match(housing, /snapshot.topOwners.some\(owner => owner !== "room-cooking"\)/);
  const accountReset = main.match(/const nextRoomFunctionAccountId = identity\?\.userId \?\? null;\s*const roomFunctionIdentityChanged = nextRoomFunctionAccountId !== roomFunctionAccountId;\s*roomFunctionAccountId = nextRoomFunctionAccountId;\s*if \(roomFunctionIdentityChanged\) \{([^}]+)\}/);
  assert.ok(accountReset, 'account-dependent features reset only when the emitted account changes');
  assert.match(accountReset[1], /cookingFeature\?\.reset\(\);/, 'cooking still resets inside the identity-change guard alongside other features');
  assert.match(main, /accountId: roomFunctionAccountId && roomFunctionAccountId === online\?\.userId \? roomFunctionAccountId : null/);
  assert.match(main, /pagehide", housingPanelBindings.housingPageHide/);
  assert.match(housing, /housingPageHide\(\) \{\s*d.cookingFeature\(\).reset\(\)/);
  const region=readFileSync(new URL('../src/rooms/world-region-bindings.js',import.meta.url),'utf8');
  assert.match(main,/closePanels: regionBindings\.roomClosePanels/);
  assert.match(main,/closePanels: regionBindings\.biryongClosePanels/);
  assert.match(region,/d\.cookingFeature\(\)\?\.reset\(\);\s*d\.trophyDisplayPanel\(\)\?\.close/);
  assert.match(frameReadbackSource, /cookingFeature.update\(\);\n\s+contextActions.set\("room-furniture"/);
  assert.match(housing, /d.fullMap\(\)\?\.close\(\);\s*d.smartphone\(\)\?\.close\(\)/);
});
