import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const html = await readFile(new URL('../campus/index.html', import.meta.url), 'utf8');
const photoBindings = await readFile(new URL('../src/photo/world-photo-bindings.js', import.meta.url), 'utf8');
const frame = await readFile(new URL('../src/runtime/world-frame-stages.js', import.meta.url), 'utf8');
const readbacks = (await readFile(new URL('../src/runtime/world-frame-readbacks.ts', import.meta.url), 'utf8')).replace(/\bd\./g, '');
const updateStart = main.indexOf('app.on("update", (dt) => {\n  if (worldFrameStages.handleGuardedFrame(dt)) return;');
const updateEnd = main.indexOf('// Online P0 observes', updateStart);
assert.ok(updateStart >= 0 && updateEnd > updateStart, 'the registered frame must own the stage order');
const update = main.slice(updateStart, updateEnd);

test('HUD camera is removed while Phone camera and P shortcut remain', async () => {
  const phone = await readFile(new URL('../src/phone/smartphone.js', import.meta.url), 'utf8');
  const input = await readFile(new URL('../src/photo/photo-input.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /bindPhotoModeEntry|photoModeEntry|photo-mode-toggle/);
  assert.doesNotMatch(main + readbacks, /inkyung-photo|photoMode\.contextAction/);
  assert.doesNotMatch(html, /id="photo-mode-toggle"/);
  assert.match(html, /id="nearby-toggle"[\s\S]*id="emote-toggle"[\s\S]*id="chat-toggle"/);
  assert.match(html, /<kbd>P<\/kbd><\/span><strong>사진 모드<\/strong>/);
  assert.match(phone, /id:'camera',name:'카메라'/);
  assert.match(phone, /if\(id==='camera'\)/);
  assert.match(input, /open: 'KeyP'/);
});

test('one camera-transform owner per frame: the photo rig replaces the orbit and every scripted override', () => {
  assert.match(update, /updateWorldFrameReadbacks\(frameReadbackDeps, dt, pos, inside\)/);
  const branch = readbacks.match(/if \(photoMode\.active && photoMode\.applyCamera\(dt\)\) \{([\s\S]*?)\n  \} else \{([\s\S]*?)\n  \}\n/);
  assert.ok(branch, 'the camera site branches on Photo Mode');
  assert.doesNotMatch(branch[1], /orbit\.apply|applyCamera\(\)/, 'nothing else writes the camera while the rig owns it');
  assert.match(branch[1], /character\.setCameraOccluded\(photoCamera\.distanceTo\(eye\) < PHOTO_SUBJECT_CLEARANCE\)/);
  assert.match(branch[2], /orbit\.apply\(pos, character\.eyeHeight\);[\s\S]*biryong\?\.applyCamera\(\);[\s\S]*backGateArrival\?\.applyCamera\(\);/);
  assert.equal(frame.slice(frame.indexOf('d.roomSession?.update(dt);')).match(/d\.orbit\.apply\(pos, d\.character\.eyeHeight\)/g)?.length ?? 0,
    1, 'only the cinematic path applies the orbit after room-session update');
  assert.doesNotMatch(update.slice(0, update.indexOf('updateWorldFrameReadbacks(frameReadbackDeps, dt, pos, inside)')), /orbit\.apply\(/,
    'ordinary frame leaves the camera to the single branch');
  assert.match(frame, /d\.character\.setFirstPerson\(d\.orbit\.firstPerson && !d\.photoMode\.active\);/);
  assert.ok(update.indexOf('worldFrameStages.updateLocomotion(dt, inside)') < update.indexOf('updateWorldFrameReadbacks(frameReadbackDeps, dt, pos, inside)'));
});

test('lifecycle validates before transition early returns and never persists the photo camera as resume camera', () => {
  assert.ok(frame.indexOf('d.photoMode.update()') >= 0 && frame.indexOf('d.photoMode.update()') < frame.indexOf('if (d.rooms.status().busy'));
  assert.ok(update.indexOf('if (worldFrameStages.handleGuardedFrame(dt)) return;') < update.indexOf('worldFrameStages.updateLocomotion(dt, inside)'));
  const resume = update.slice(update.indexOf('resumeStore.maybeSave({'), update.indexOf('if (!inside) streaming.update'));
  assert.match(resume, /cameraYaw: orbit\.yaw/);
  assert.match(resume, /enabled: .* !photoMode\.active/);
});

test('the rig reuses the gameplay camera collision authority and the existing expression/account teardown', () => {
  for (const key of ['obstacles','floorHeight','requestPose','getState','getMouseLook'])
    assert.match(main, new RegExp(key + ': photoBindings\\.' + key));
  assert.match(photoBindings, /obstacles: \(\) => d\.orbit\.indoor \? d\.orbit\.indoor\.obstacles : d\.orbit\.outdoorObstacles/);
  assert.match(photoBindings, /floorHeight\(x, z\) \{[\s\S]*d\.controller\.space\?\.groundHeight\?\.\(x, z\)/);
  assert.match(photoBindings, /requestPose: \(\) => d\.seats\.isSeated \? "seated" : d\.requestEmote\("photo_pose"\)/);
  assert.match(photoBindings, /region: d\.biryongRealm\(\)\?\.inBiryong === true \? "biryong" : "campus"/);
  assert.match(photoBindings, /getMouseLook: \(\) => \(\{ sensitivity: d\.orbit\.mouseSensitivity, invertY: d\.orbit\.invertMouseY \}\)/);
  assert.match(main, /online\.onIdentity\(\(identity\) => \{\s*photoMode\.close\("lifecycle"\)/);
  assert.match(main, /photoBindings\.pageHide\(event, photoMode, photoModePanel, photoInput\)/);
  assert.match(photoBindings, /mode\.close\("lifecycle"\);[\s\S]*panel\.destroy\(\);\s*input\.destroy\(\);\s*mode\.destroy\(\);/);

});

test('photo export uses the existing app canvas and the panel owns its capture lifecycle', async () => {
  const capture = await readFile(new URL('../src/photo/photo-capture.js', import.meta.url), 'utf8');
  const panel = await readFile(new URL('../src/photo/photo-mode-panel.js', import.meta.url), 'utf8');
  assert.match(main, /capture: createPhotoCapture\(\{ app, canvas, mode: photoMode \}\)/);
  assert.match(capture, /app\.on\('frameend', job\.frame\)/);
  assert.doesNotMatch(capture, /preserveDrawingBuffer|new pc\.|app\.render\(|fetch\(|localStorage|sessionStorage/);
  assert.match(panel, /capture\?\.destroy\(\)/);
  assert.doesNotMatch(panel, /window\.open|win\.open|navigator\.share|localStorage|sessionStorage/);
});

test('photo CSS keeps the frame clear: HUD hidden in place, edge-anchored controls, no centre dock', () => {
  assert.match(css, /body\[data-photo-mode="active"\] > :not\(#application\):not\(\.photo-mode\)/);
  assert.match(css, /\.photo-mode\[hidden\]\s*\{\s*display: none/);
  for (const inset of ['top', 'right', 'bottom', 'left']) assert.match(css, new RegExp(`--photo-edge-${inset[0]}: max\\(\\d+px, env\\(safe-area-inset-${inset}\\)\\)`));
  assert.doesNotMatch(css, /photo-mode-dock|photo-mode-range/);
  assert.match(css, /\.photo-mode\[data-ui="hidden"\] > :not\(\.photo-mode-restore\):not\(\.photo-mode-flash\) \{ display: none !important; \}/);
  assert.match(css, /\.photo-mode\[data-grid="thirds"\] \.photo-mode-grid \{/);
  assert.match(css, /\.photo-mode-pad, \.photo-mode-vertical \{ display: none; \}\s*@media \(pointer: coarse\) \{/);
  assert.match(css, /@media \(pointer: coarse\) and \(orientation: portrait\) \{\s*\.photo-mode-pad, \.photo-mode-vertical \{ bottom: 92px; \}/);
  // Coarse short-landscape rules live inside the single LANDSCAPE-HUD authority block.
  const landscape = css.slice(css.indexOf('/* LANDSCAPE-HUD:start'), css.indexOf('/* LANDSCAPE-HUD:end */'));
  assert.match(landscape, /body \.photo-mode-pad \{ width: 96px; height: 96px; \}/);
  assert.match(landscape, /body \.photo-mode-settings \{ right: calc\(var\(--photo-edge-r\) \+ 60px\); \}/);
  assert.match(css, /@media \(max-height: 500px\) \{\s*\.photo-mode \{\s*--photo-edge-t: max\(8px, env\(safe-area-inset-top\)\);/);
  assert.match(css, /body\.joystick-right \.photo-mode-pad \{ left: auto; right: 0; \}/);
  assert.match(css, /\.photo-mode-shutter \{[^}]*width: 72px; height: 72px;/);
  for (const selector of ['.photo-mode-icon', '.photo-mode-restore', '.photo-mode-side', '.photo-mode-lift'])
    assert.ok(css.includes(selector), `${selector} styled`);
  assert.match(css, /\.photo-mode-icon, \.photo-mode-restore, \.photo-mode-side, \.photo-mode-lift \{\s*width: 44px; height: 44px;/, '44px minimum targets');
  assert.match(css, /\.social-cluster > button > span:not\(\.world-ui-icon\) \{\s*display: none;\s*\}/);
});

test('campus canvas is a programmatic focus-return anchor without an extra Tab stop', () => {
  assert.match(html, /<canvas id="application" tabindex="-1"/);
});
