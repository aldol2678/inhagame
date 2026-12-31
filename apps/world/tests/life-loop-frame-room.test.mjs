import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createContextActionController } from '../src/context-action.js';
import { createLifeLoopPanel } from '../src/life-loop/life-loop-panel.js';
import { createLifeLoopStore } from '../src/life-loop/life-loop-store.js';
import { LIFE_ITEM, LIFE_POSTCARD_IDS } from '../src/life-loop/life-loop-catalog.js';
import { craftedBox } from '../src/life-loop/crafted-furniture-rules.js';
import { createCraftedPlacement } from '../src/life-loop/crafted-placement.js';
import { frameSlots } from '../src/life-loop/frame-slots.js';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';

const { pc, app } = await nullApp();
const { createCraftedRoomLayer } = await import('../src/life-loop/crafted-room-layer.js');
const { madeItem } = await import('../src/life-loop/life-loop-shapes.js');
const { blockGeometry } = await import('../src/life-loop/block-mesh.js');
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const { FRAME, CUSHION } = LIFE_ITEM;
const [pond, hall, five, gate] = LIFE_POSTCARD_IDS;
const bagChoice = itemId => `[data-item="${itemId}"]`;
const placedChoice = piece => `[data-placement="${piece.id}"]`;
const postcard = id => `[data-postcard="${id}"]`;

// Boundary fixtures only. Use the real F controller, panel, placement validator,
// ledger and rendering layer. The null device owns real meshes but draws no pixels.
function room(t, bag = { [FRAME]: 1 }) {
  const page = lifeLoopPage(), { doc, windowRef } = page, create = doc.createElement;
  const before = globalThis.HTMLCanvasElement;
  globalThis.HTMLCanvasElement = doc.body.constructor;
  t.after(() => { globalThis.HTMLCanvasElement = before; });
  const pen = new Proxy({}, { get: () => () => {} });
  const drawing = { enabled: true };
  doc.createElement = tag => {
    const node = create(tag);
    if (tag === 'canvas') node.getContext = () => drawing.enabled ? pen : null;
    return node;
  };
  let n = 0, raw = JSON.stringify({ version: 1, bag }), mine = true;
  const store = createLifeLoopStore({ storage: { getItem: () => raw, setItem: (_, next) => { raw = next; } } });
  const root = new pc.Entity('room', app), scene = { root, ownedFurniture: { obstacles: [] } };
  root.setLocalScale(1, 1, -1); app.root.addChild(root);
  const layer = createCraftedRoomLayer({ app, scene, doc });
  const contextActions = createContextActionController({ button: create('button'), shortcut: 'F' });
  const situation = { position: { x: 2.5, z: .55 }, forward: { x: 0, z: 1 }, blocked: null };
  const furniture = [];
  const placement = createCraftedPlacement({
    doc, windowRef, store, layer, contextActions, createId: () => uuid(++n), getSituation: () => situation,
    getRoomObjects: () => furniture, inMyRoom: () => mine, openRoom: () => panel.open('room'), closeRoom: () => panel.close()
  });
  const focus = { acquire() { situation.blocked = 'INPUT_LOCKED'; return true; }, release() { situation.blocked = null; } };
  const panel = createLifeLoopPanel({ doc, focus, views: { room: placement.view } });
  store.subscribe(() => panel.render());
  const frame = () => { placement.update(1.1, mine); contextActions.refresh(); };
  const changeRoom = visible => { panel.close(); mine = visible; frame(); };
  const press = () => { if (panel.view) page.key('KeyF'); else contextActions.trigger(); frame(); };
  const find = selector => doc.querySelector(selector);
  const click = selector => { assert.ok(find(selector), selector); find(selector).click(); frame(); };
  const key = code => { page.key(code); frame(); };
  t.after(() => {
    panel.dispose(); placement.dispose(); layer.dispose(); store.dispose(); root.destroy();
    assert.deepEqual([windowRef.listeners.length, doc.listeners.length, layer.pictureCount], [0, 0, 0]);
  });
  frame();
  return { store, layer, panel, root, situation, furniture, placement, contextActions, frame, press, find, click, key, changeRoom, drawing };
}

test('the wood, brass fittings and foot of the frame fit its rotated envelope', () => {
  const { positions } = blockGeometry(madeItem(FRAME));
  assert.ok(positions.length > 500);
  for (let yaw = 0; yaw < 360; yaw += 45) {
    const slots = frameSlots(uuid(1), yaw, () => true);
    assert.ok(slots.length > 0);
    const theta = yaw * Math.PI / 180;
    for (const p of slots) {
      const box = craftedBox(p);
      assert.ok(box.minX >= 2.05 && box.maxX <= 3.85 && box.minZ >= 1.375 && box.maxZ <= 2.025);
      for (let i = 0; i < positions.length; i += 3) {
        const [x, y, z] = positions.subarray(i, i + 3);
        const u = p.x + x * Math.cos(theta) + z * Math.sin(theta), v = p.z - x * Math.sin(theta) + z * Math.cos(theta);
        assert.ok(u >= box.minX && u <= box.maxX && v >= box.minZ && v <= box.maxZ && y >= 0 && y <= box.maxY - box.minY);
      }
    }
  }
});

test('choosing from both bag items, rejecting the bed, and canceling a new frame', t => {
  const r = room(t, { [FRAME]: 1, [CUSHION]: 1 });
  r.situation.position = { x: -2.6, z: 1.5 }; r.situation.forward = { x: -1, z: 0 }; r.frame();
  r.press(); r.click(bagChoice(FRAME)); r.press(); r.press();
  assert.equal(r.placement.status.problem, 'TOO_FAR');
  assert.match(r.find('.life-place-note').textContent, /책상/);
  r.key('Escape');
  assert.deepEqual([r.store.held(FRAME), r.store.state.placements.length, r.layer.status().ghost], [1, 0, false]);
  r.press(); r.click(bagChoice(CUSHION)); r.press(); r.press();
  assert.equal(r.store.state.placements[0].surface, 'bed');
  r.situation.position = { x: 2.6, z: .45 }; r.frame();
  r.press(); r.click('.life-next-slot'); r.key('KeyR'); r.press();
  assert.deepEqual(r.store.state.placements.map(p => p.surface), ['bed', 'desk']);
  assert.equal(r.layer.status().boxes, 0);
});

test('a postcard updates the same mesh in place, moves with the frame and survives a new room visit', t => {
  const r = room(t);
  r.press(); r.press(); r.press();
  const [piece] = r.store.state.placements, entity = () => r.root.findByName('crafted_' + piece.id);
  const face = () => entity().findByName('life-postcard')?.render.meshInstances[0];
  const stale = r.find(postcard(five));
  r.click(postcard(pond));
  const first = face(), firstTexture = first.material.emissiveMap;
  assert.equal(first.material.name, pond);
  r.click(postcard(hall)); stale.click(); r.frame();
  assert.equal(face(), first);
  assert.equal(face().material.name, hall);
  r.press(); r.key('KeyZ'); r.key('KeyR');
  assert.equal(entity().enabled, false);
  assert.equal(r.root.findByName('crafted_ghost').children[0].render.meshInstances[0].material.name, hall);
  r.key('Escape');
  assert.deepEqual(r.store.state.placements, [piece]);
  r.press(); r.press(); r.key('KeyZ'); r.key('KeyR'); r.press();
  const [moved] = r.store.state.placements;
  assert.equal(moved.id, piece.id); assert.notEqual(moved.x, piece.x); assert.notEqual(moved.yaw, piece.yaw);
  assert.equal(face().material.name, hall);
  r.changeRoom(false);
  assert.deepEqual([entity(), r.layer.pictureCount, r.layer.status().visible], [null, 0, false]);
  assert.ok(!firstTexture.device);
  r.changeRoom(true);
  assert.equal(face().material.name, hall);
  r.press(); r.click('.life-clear-postcard');
  assert.equal(face(), undefined);
  r.click(postcard(five)); r.click(postcard(gate));
  assert.equal(face().material.name, gate);
  const oldButton = r.find('.life-take-back');
  r.changeRoom(false); oldButton.click();
  assert.equal(r.store.held(FRAME), 0);
  r.changeRoom(true); r.press(); r.key('KeyX');
  assert.deepEqual([r.store.held(FRAME), r.store.state.postcardByPlacementId], [1, {}]);
});

test('visiting another room cancels a move and invalidates old frame controls even after returning home', t => {
  const r = room(t);
  r.press(); r.press();
  const openGallery = r.contextActions.active.trigger;
  r.press(); r.click(postcard(pond));
  const saved = r.store.state, [piece] = saved.placements;
  const oldControls = [postcard(hall), '.life-clear-postcard', '.life-take-back', '.life-confirm'].map(r.find);
  const replayClicks = () => { for (const button of oldControls) button.click(); r.frame(); };

  r.changeRoom(false);
  assert.equal(openGallery(), false);
  replayClicks(); r.key('KeyX'); r.press();
  assert.equal(r.panel.view, null);
  assert.equal(r.store.state, saved);
  r.changeRoom(true); r.press();
  replayClicks();
  assert.equal(r.panel.view, 'room');
  assert.equal(r.store.state, saved);

  r.press(); r.key('KeyZ'); r.key('KeyR');
  assert.equal(r.layer.status().ghost, true);
  assert.notEqual(r.placement.status.placement.x, piece.x);
  const confirmMove = r.contextActions.active.trigger;
  r.changeRoom(false);
  // Furniture at the same coordinates in the other room must not displace our frame.
  r.furniture.push({ ...piece, id: uuid(900), itemId: 'furniture.dorm_monitor' });
  assert.equal(confirmMove(), false);
  r.key('KeyX'); r.press();
  assert.equal(r.contextActions.active, null);
  assert.equal(r.placement.active, false);
  assert.equal(r.find('.life-place-bar').hidden, true);
  assert.deepEqual(r.layer.status(), { visible: false, pieces: 0, boxes: 0, ghost: false });
  assert.equal(r.layer.pictureCount, 0);
  assert.equal(r.root.find(node => node.render).length, 0);
  r.furniture.pop(); r.changeRoom(true);
  assert.equal(confirmMove(), false);
  assert.equal(r.store.state, saved);
  assert.equal(r.root.findByName('life-postcard').render.meshInstances[0].material.name, pond);
});

test('failed illustration can be retried without losing the prior picture or blocking recovery', t => {
  const r = room(t);
  r.press(); r.press(); r.press(); r.click(postcard(pond));
  r.drawing.enabled = false; r.click(postcard(hall));
  assert.match(r.find('.life-panel-status').textContent, /다시/);
  assert.deepEqual(Object.values(r.store.state.postcardByPlacementId), [pond]);
  r.drawing.enabled = true; r.click(postcard(hall));
  assert.deepEqual(Object.values(r.store.state.postcardByPlacementId), [hall]);
  r.changeRoom(false); r.drawing.enabled = false; r.changeRoom(true); r.press(); r.click('.life-take-back');
  assert.equal(r.store.held(FRAME), 1);
});

test('twenty full panel cycles keep the other print, then a late desk object displaces exactly one', t => {
  const r = room(t, { [FRAME]: 2 });
  r.press(); r.press(); r.press(); r.click(postcard(pond)); r.key('Escape');
  const [back] = r.store.state.placements, count = () => r.store.state.placements.length + r.store.held(FRAME);
  for (let i = 0; i < 20; i++) {
    r.press(); r.click(bagChoice(FRAME)); r.press(); r.press();
    const [, front] = r.store.state.placements;
    assert.equal(count(), 2);
    r.press(); r.click(placedChoice(front)); r.click(postcard(hall));
    assert.deepEqual(r.store.state.postcardByPlacementId, { [back.id]: pond, [front.id]: hall });
    r.click(placedChoice(back)); r.click(placedChoice(front)); r.click('.life-take-back');
    assert.deepEqual(r.store.state.postcardByPlacementId, { [back.id]: pond });
    assert.deepEqual([count(), r.root.find(node => node.render).length, r.layer.pictureCount], [2, 2, 2]);
  }
  r.press(); r.click(bagChoice(FRAME)); r.press(); r.press();
  const [, front] = r.store.state.placements;
  r.press(); r.click(placedChoice(front)); r.click(postcard(gate)); r.key('Escape');
  r.furniture.push({ ...front, id: uuid(900), itemId: 'furniture.dorm_monitor' });
  r.frame(); r.frame();
  assert.equal(count(), 2);
  assert.deepEqual(r.store.state.placements, [back]);
  assert.deepEqual(r.store.state.postcardByPlacementId, { [back.id]: pond });
  assert.equal(r.store.held(FRAME), 1);
});

test('no slot remains when official objects occupy both rows and the isolated right edge', t => {
  const r = room(t);
  for (const [i, [x, z, yaw]] of [[2.5, 1.5, 180], [2.5, 1.75, 180], [3, 1.75, 90], [3.75, 1.75, 90]].entries()) {
    r.furniture.push({ id: uuid(800 + i), itemId: 'furniture.dorm_monitor', x, z, yaw, surface: 'desk' });
  }
  r.press();
  for (let n = 0; n < 8; n++) {
    r.key('KeyZ'); r.press();
    assert.ok(r.placement.status.problem);
    assert.equal(r.store.held(FRAME), 1);
    r.key('KeyR');
  }
  r.key('Escape');
  assert.deepEqual([r.furniture.length, r.store.state.placements.length], [4, 0]);
  r.furniture.pop();
  r.press(); r.key('KeyR'); r.press();
  assert.equal(r.placement.status.problem, 'ROOM_BOUNDS', 'a turned corner crosses the edge');
  r.key('Escape'); r.press(); r.press();
  assert.equal(r.store.state.placements[0].x, 3.75, 'last legal position fits only sideways');
});

test('the first exhibition celebrates once and the enlarged print owns focus without moving or taking a frame', t => {
  const r = room(t);
  r.press(); r.press(); r.press();
  r.click(postcard(pond));
  assert.match(r.find('.life-panel-status').textContent, /첫 작품 완성.*인경호/);
  const saved = r.store.state, before = r.layer.pictureCount;
  const original = r.find('canvas');
  r.click('.life-enjoy');
  assert.equal(r.find('figcaption').textContent, '인경호');
  assert.equal(r.find('canvas'), original);
  assert.equal(r.find('.life-take-back'), null);
  r.key('KeyX'); r.key('KeyR'); r.key('KeyZ');
  assert.equal(r.store.state, saved);
  r.key('Escape');
  assert.equal(r.panel.view, 'room');
  assert.ok(r.find('.life-enjoy'));
  r.click('.life-enjoy'); r.press();
  assert.equal(r.layer.pictureCount, before);
  assert.equal(r.placement.active, false);
  assert.ok(r.find('.life-panel-status').hidden);
  r.click(postcard(hall));
  assert.ok(r.find('.life-panel-status').hidden);
  r.click('.life-enjoy');
  assert.equal(r.find('figcaption').textContent, '본관');
  const back = r.find('[data-focus="back"]');
  r.changeRoom(false); back.click();
  assert.equal(r.panel.view, null);
  assert.equal(r.layer.pictureCount, 0);
  r.changeRoom(true); r.press();
  assert.ok(r.find('.life-panel-status').hidden && r.find('.life-enjoy'));
});
