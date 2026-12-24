import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createContextActionController } from '../src/context-action.js';
import { FURNITURE_ERRORS, validateFurniture } from '../src/rooms/furniture-layout.js';
import { DORM_1_LOBBY_MY_ROOM, DORM_1_LOBBY_MY_ROOM_RETURN } from '../src/rooms/dorm1-lobby-layout.js';
import { PERSONAL_ROOM_BASIC_OBSTACLES, PERSONAL_ROOM_BASIC_SPAWN } from '../src/rooms/personal-room-layout.js';
import { PERSONAL_ROOM_DECOR, personalRoomDecorBox } from '../src/rooms/personal-room-decor-layout.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';
import { PLAYER_ORIGIN_Y, WALK_SHAPE } from '../src/player-dimensions.js';
import { CRAFTED_ERRORS, CRAFTED_PLACEMENT_LIMIT, craftedBox, craftedPlacementAt, craftedPlacementError } from '../src/life-loop/crafted-furniture-rules.js';
import { createCraftedPlacement, MOVE_ACTION_ID, PLACE_ACTION_ID, placementProblem } from '../src/life-loop/crafted-placement.js';
import { guestRoomDoor } from '../src/life-loop/guest-room-door.js';
import { LIFE_ITEM } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODES, LIFE_NODE_KIND } from '../src/life-loop/life-loop-places.js';
import { createLifeLoopStore } from '../src/life-loop/life-loop-store.js';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';

const { pc, app } = await nullApp();
const { createCraftedRoomLayer } = await import('../src/life-loop/crafted-room-layer.js');
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const cushion = (n, x, z, yaw = 0, surface = 'floor') => ({ id: uuid(n), itemId: LIFE_ITEM.CUSHION, surface, x, z, yaw });
const poster = (n, itemId, x, z, yaw = 0) => ({ id: uuid(n), itemId, surface: 'floor', x, z, yaw });

/** The room with real rules, a real ledger, the real F slot and real entities on a null device. */
function room({ cushions = 1, obstacles = [] } = {}) {
  const page = lifeLoopPage(), button = page.doc.createElement('button'), clock = { now: 1_760_000_000_000 };
  page.doc.body.append(button);
  const store = createLifeLoopStore({ now: () => clock.now }), fibres = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER);
  let n = 100;
  const createId = () => uuid(++n), said = [], placed = [];
  for (let made = 0; made < cushions; made++) {
    for (const { nodeId } of fibres.slice(0, 4)) assert.ok(store.settleHarvest({ attemptId: createId(), nodeId }).ok);
    for (const recipeId of ['recipe.plant_fiber_fabric', 'recipe.plant_fiber_fabric', 'recipe.fabric_cushion']) assert.ok(store.craft({ requestId: createId(), recipeId }).ok);
    clock.now += 60_000;
  }
  const root = new pc.Entity('room', app), scene = { root, ownedFurniture: { obstacles: [...obstacles] } }, layer = createCraftedRoomLayer({ app, scene });
  app.root.addChild(root);
  const contextActions = createContextActionController({ button, shortcut: 'F', coarsePointer: false });
  const situation = { position: { x: -1.5, z: -2 }, forward: { x: 0, z: 1 }, blocked: null }, objects = [];
  const placement = createCraftedPlacement({ doc: page.doc, windowRef: page.windowRef, store, layer, contextActions, createId, getSituation: () => situation, getRoomObjects: () => objects,
    getSolids: () => scene.ownedFurniture.obstacles.filter(({ id }) => id.startsWith('personal_decor_')), onStatus: text => said.push(text), onPlaced: result => placed.push(result) });
  const frame = (mine = true, dt = .05) => { const near = placement.update(dt, mine); contextActions.refresh(); return near; };
  const press = () => contextActions.trigger(), bar = page.doc.querySelector('.life-place-bar'), note = () => page.doc.querySelector('.life-place-note').textContent;
  const tap = text => bar.querySelectorAll('button').find(node => node.textContent.includes(text)).click();
  frame();
  return { ...page, store, scene, layer, contextActions, situation, objects, placement, said, placed, frame, press, bar, note, tap, held: () => store.held(LIFE_ITEM.CUSHION) };
}

test('the rules of the room decide, with the footprint of the cushion the shop sells', () => {
  assert.equal(craftedPlacementError(cushion(1, -1.5, -.25)), null);
  for (const [piece, code] of [[cushion(1, 0, -3), 'EXIT_BLOCKED'], [cushion(1, 9, 0), 'ROOM_BOUNDS'], [cushion(1, -3.75, 2), 'FURNITURE_OVERLAP'], [cushion(1, .1, 0), 'INVALID_LAYOUT'], [cushion(1, 0, 0, 10), 'INVALID_LAYOUT'], [{ ...cushion(1, -1.5, 0), owner: 'x' }, 'INVALID_LAYOUT'], [{ ...cushion(1, -1.5, 0), itemId: 'furniture.induck_cushion' }, 'INVALID_LAYOUT']]) {
    assert.equal(craftedPlacementError(piece), code);
    assert.ok(CRAFTED_ERRORS[code]);
  }
  for (let x = -7; x <= 7; x += .25) for (let z = -4; z <= 4; z += .25) {
    const at = craftedPlacementAt({ id: uuid(1), itemId: LIFE_ITEM.CUSHION, point: { x, z }, yaw: 45 });
    assert.equal(craftedPlacementError(at), validateFurniture([{ ...at, itemId: 'furniture.induck_cushion' }]), `${x}, ${z}`);
  }
  assert.equal(craftedPlacementError(cushion(1, -1.5, -.25), { roomObjects: [poster(2, 'furniture.dorm_plant_medium', -1.5, -.25)] }), 'FURNITURE_OVERLAP');
  assert.equal(craftedPlacementError(cushion(1, -1.5, -.25), { roomObjects: [poster(2, 'furniture.campus_rug_blue', -1.5, -.25)] }), null, 'a cushion lies on a rug');
  assert.equal(craftedPlacementError(cushion(1, -1.5, -.25), { crafted: [cushion(2, -1.5, -.25)] }), 'FURNITURE_OVERLAP');
  assert.equal(craftedPlacementError(cushion(1, -1.5, -.25), { crafted: [cushion(1, -1.5, -.25)] }), null, 'its own place does not count');
});

test('what the room shows without saving it and the player’s own feet are in the way too', () => {
  const table = personalRoomDecorBox(PERSONAL_ROOM_DECOR[0]), x = Math.round((table.minX + table.maxX) * 2) / 4, z = Math.round((table.minZ + table.maxZ) * 2) / 4, far = { x: 20, z: 20 };
  const over = cushion(1, x, z);
  if (!craftedPlacementError(over)) assert.equal(placementProblem(over, { crafted: [], roomObjects: [], solids: [table], feet: far }), 'FURNITURE_OVERLAP');
  const free = cushion(1, -1.5, -.25);
  assert.equal(placementProblem(free, { crafted: [], roomObjects: [], feet: far }), null);
  assert.equal(placementProblem(free, { crafted: [], roomObjects: [], solids: [{ ...craftedBox(free) }], feet: far }), 'FURNITURE_OVERLAP');
  assert.equal(placementProblem(free, { crafted: [], roomObjects: [], feet: { x: -1.5, z: -.6 } }), 'PLAYER_IN_WAY');
  assert.ok(CRAFTED_ERRORS.PLAYER_IN_WAY && CRAFTED_ERRORS.PLACEMENT_LIMIT.includes(String(CRAFTED_PLACEMENT_LIMIT)));
});

test('nothing changes before the cushion is put down; then it stands there and can be walked around', () => {
  const r = room();
  assert.equal(r.contextActions.active.label, '쿠션 놓기');
  r.press(); r.frame();
  assert.deepEqual([r.placement.active, r.held(), r.store.state.placements.length, r.bar.hidden, r.layer.status().ghost], [true, 1, 0, false, true]);
  assert.match(r.note(), /놓을 수 있어요/);
  r.key('KeyR'); r.frame();
  assert.equal(r.placement.status.placement.yaw, 45);
  r.press(); r.frame();
  assert.deepEqual([r.placement.active, r.held(), r.bar.hidden, r.layer.status()], [false, 0, true, { visible: true, pieces: 1, boxes: 1, ghost: false }]);
  assert.deepEqual(r.placed, [{ itemId: LIFE_ITEM.CUSHION, moved: false }]);
  const [{ x, z, yaw, surface }] = r.store.state.placements;
  assert.deepEqual([x, z, yaw, surface], [-1.5, -.75, 45, 'floor']);
  const around = [...PERSONAL_ROOM_BASIC_OBSTACLES, ...r.scene.ownedFurniture.obstacles];
  assert.equal(canOccupy({ x, y: PLAYER_ORIGIN_Y, z }, WALK_SHAPE, around), false, 'it is really there');
  assert.equal(canOccupy({ x: x + .7, y: PLAYER_ORIGIN_Y, z }, WALK_SHAPE, around), true, 'and nowhere else');
  assert.equal(canOccupy({ x: PERSONAL_ROOM_BASIC_SPAWN.position.x, y: PLAYER_ORIGIN_Y, z: PERSONAL_ROOM_BASIC_SPAWN.position.z }, WALK_SHAPE, around), true, 'the way in stays free');
});

test('a place that is taken says why and keeps the cushion in the bag', () => {
  const r = room();
  r.situation.position = { x: 0, z: -2 }; r.situation.forward = { x: 0, z: -1 };
  r.press(); r.frame();
  assert.equal(r.note(), FURNITURE_ERRORS.EXIT_BLOCKED);
  assert.equal(r.contextActions.active.label, '여기엔 놓을 수 없어요');
  r.press();
  assert.deepEqual([r.said.at(-1), r.placement.active, r.held(), r.store.state.placements.length], [FURNITURE_ERRORS.EXIT_BLOCKED, true, 1, 0]);
  r.tap('취소'); r.frame();
  assert.deepEqual([r.placement.active, r.held(), r.bar.hidden], [false, 1, true]);
});

test('a cushion can be moved, and only its new place counts', () => {
  const r = room();
  r.press(); r.frame(); r.press(); r.frame();
  r.situation.position = { x: -1.5, z: -1.6 };
  assert.equal(r.frame()?.itemId, LIFE_ITEM.CUSHION);
  assert.equal(r.contextActions.active.id, MOVE_ACTION_ID);
  r.press(); r.frame();
  assert.deepEqual(r.layer.status(), { visible: true, pieces: 1, boxes: 0, ghost: true }, 'its old place is free while it is carried');
  r.key('Escape'); r.frame();
  assert.deepEqual([r.store.state.placements[0].z, r.layer.status().boxes], [-.75, 1], 'Escape leaves it where it was');
  r.press(); r.situation.position = { x: 1.5, z: -2.75 }; r.frame(); r.press(); r.frame();
  const { placements } = r.store.state;
  assert.deepEqual([placements.length, placements[0].x, placements[0].z, r.placed.at(-1).moved, r.held()], [1, 1.5, -1.5, true, 0]);
});

test('whoever stands on the old place when the cushion returns to it can still walk away', () => {
  const r = room();
  r.press(); r.frame(); r.press(); r.frame();
  r.situation.position = { x: -1.5, z: -1.6 }; r.frame(); r.press(); r.frame();
  const [{ x, z }] = r.store.state.placements;
  r.situation.position = { x, z }; r.frame(); r.key('Escape'); r.frame();
  const { obstacles } = r.scene.ownedFurniture;
  assert.equal(canOccupy({ x, y: PLAYER_ORIGIN_Y, z }, WALK_SHAPE, obstacles), false, 'the cushion lies under the feet');
  for (let turn = 0; turn < 360; turn += 45) {
    let at = { x, y: PLAYER_ORIGIN_Y, z };
    for (let k = 0; k < 12; k++) at = { ...at, ...moveAroundObstacles(at, Math.sin(turn * Math.PI / 180) * .1, Math.cos(turn * Math.PI / 180) * .1, obstacles) };
    assert.ok(Math.hypot(at.x - x, at.z - z) > 1.1, `towards ${turn} degrees`);
  }
});

test('a cushion can go back into the bag, by key and by button', () => {
  for (const back of [r => r.key('KeyX'), r => r.tap('가방에 넣기')]) {
    const r = room();
    r.press(); r.frame();
    assert.equal(r.bar.querySelectorAll('button').find(node => node.textContent === '가방에 넣기').hidden, true, 'a new one is in the bag already');
    r.key('KeyX');
    assert.equal(r.placement.active, true);
    r.press(); r.frame(); r.situation.position = { x: -1.5, z: -1.6 }; r.frame(); r.press(); r.frame();
    back(r); r.frame();
    assert.deepEqual([r.held(), r.store.state.placements.length, r.layer.status().pieces, r.scene.ownedFurniture.obstacles.length], [1, 0, 0, 0]);
    assert.match(r.said.at(-1), /가방에 넣었어요/);
  }
});

test('whatever takes the player away puts the ghost away and changes nothing', () => {
  for (const [name, leave] of Object.entries({ 'leaving the room': r => r.frame(false), 'a window, a seat or a ride': r => { r.situation.blocked = 'INPUT_LOCKED'; r.frame(); }, 'the trial ending': r => r.placement.dispose(), 'the page asking for it': r => r.placement.stop() })) {
    const r = room();
    r.press(); r.frame(); leave(r);
    assert.deepEqual([r.placement.active, r.held(), r.store.state.placements.length, r.layer.status().ghost], [false, 1, 0, false], name);
  }
  const r = room();
  r.press(); r.frame(); r.situation.blocked = 'INPUT_LOCKED'; r.frame(); r.key('KeyR');
  assert.equal(r.contextActions.active, null);
});

test('the Escape a browser keeps to free a locked mouse cancels as well', () => {
  const r = room(), lock = element => { r.doc.pointerLockElement = element; r.send('pointerlockchange', r.doc); r.frame(); };
  r.press(); r.frame(); lock(r.doc.body);
  assert.equal(r.placement.active, true, 'locking the mouse is no reason to stop');
  r.doc.focused = false; lock(null);
  assert.equal(r.placement.active, true, 'another window in front takes the lock too, without an Escape');
  r.doc.focused = true; lock(r.doc.body); lock(null);
  assert.deepEqual([r.placement.active, r.held(), r.store.state.placements.length, r.layer.status().ghost, r.bar.hidden], [false, 1, 0, false, true]);
  r.press(); r.frame(); r.placement.dispose();
  assert.equal(r.doc.listeners.length, 0, 'and nothing listens once the trial has ended');
});

test('the keys stay with a text field and with the browser', () => {
  const r = room(), field = r.doc.createElement('input');
  r.doc.body.append(field); r.press(); r.frame();
  r.key('Escape', { target: field }); r.key('KeyR', { ctrlKey: true }); r.key('KeyR', { repeat: true }); r.frame();
  assert.deepEqual([r.placement.active, r.placement.status.yaw], [true, 0]);
  assert.equal(r.key('KeyR').defaultPrevented, true);
  assert.equal(r.key('KeyW').defaultPrevented, false, 'walking goes on');
});

test('the saved furniture of the room goes first', () => {
  const r = room();
  r.press(); r.frame(); r.press(); r.frame();
  r.objects.push(poster(1, 'furniture.dorm_plant_medium', -1.5, -.75));
  r.frame(true, 1.1); r.frame();
  assert.deepEqual([r.held(), r.store.state.placements.length], [1, 0]);
  assert.match(r.said.at(-1), /겹친 쿠션을 가방에/);
  assert.equal(r.objects.length, 1, 'the room itself is only read');
});

test('six pieces at most, and another tab’s changes show here', () => {
  const r = room({ cushions: 7 });
  const spots = [[-1.5, -.25], [-1.5, -1.5], [1.5, -1.5], [2.75, -1.5], [-2.75, -1.5], [-2.75, -.25]];
  spots.forEach(([x, z], i) => assert.ok(r.store.place({ requestId: uuid(500 + i), placement: cushion(600 + i, x, z) }).ok));
  r.frame();
  assert.deepEqual([r.layer.status().pieces, r.held()], [CRAFTED_PLACEMENT_LIMIT, 1]);
  r.situation.position = { x: 1.5, z: -.9 }; r.situation.forward = { x: 0, z: 1 }; r.contextActions.set(MOVE_ACTION_ID, null);
  assert.equal(r.store.place({ requestId: uuid(700), placement: cushion(701, 1.5, -.25) }).code, 'PLACEMENT_LIMIT');
  r.store.takeBack({ requestId: uuid(800), placementId: uuid(600) }); r.frame();
  assert.equal(r.layer.status().pieces, 5);
});

test('only our own boxes ever leave the shared list of the room', () => {
  const theirs = [{ id: 'personal_decor_reading_table', minX: 4, maxX: 5, minY: 0, maxY: 1, minZ: -1, maxZ: 0 }, { id: 'owned_1', minX: 6, maxX: 7, minY: 0, maxY: 1, minZ: -1, maxZ: 0 }];
  const r = room({ obstacles: theirs }), list = r.scene.ownedFurniture.obstacles;
  r.press(); r.frame(); r.press(); r.frame();
  assert.equal(list.length, 3);
  list.push({ id: 'owned_2', minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 }); // the room's own layer adds something meanwhile
  r.frame(false);
  assert.deepEqual(list.map(({ id }) => id), ['personal_decor_reading_table', 'owned_1', 'owned_2']);
  assert.equal(r.scene.ownedFurniture.obstacles, list, 'the same list all along');
  r.frame(true); assert.equal(list.length, 4);
  r.placement.dispose(); r.layer.dispose();
  assert.deepEqual([list.length, r.scene.root.children.length, r.windowRef.listeners.length, r.doc.querySelector('.life-place-bar')], [3, 0, 0, null]);
});

test('a cushion on the bed is no obstacle on the floor', () => {
  const r = room();
  r.situation.position = { x: -2.6, z: 1.5 }; r.situation.forward = { x: -1, z: 0 };
  r.press(); r.frame();
  assert.equal(r.placement.status.placement.surface, 'bed');
  assert.match(r.note(), /침대 위/);
  r.press(); r.frame();
  assert.deepEqual([r.store.state.placements[0].surface, r.layer.status().boxes], ['bed', 0]);
});

test('the lobby door opens the room to a guest, and never for somebody with an account', () => {
  const entered = [], rooms = { currentSpace: 'ROOM_DORM1_LOBBY', enterNested: (...request) => { entered.push(request); return true; } }, { x, z } = DORM_1_LOBBY_MY_ROOM.position, at = { rooms, hasAccount: false, position: { x, z }, blocked: null };
  const door = guestRoomDoor(at);
  assert.match(door.label, /시험/);
  door.trigger();
  assert.deepEqual(entered, [['ROOM_PERSONAL_BASIC', { fromRoomId: 'ROOM_DORM1_LOBBY', returnPosition: DORM_1_LOBBY_MY_ROOM_RETURN.position, returnYaw: DORM_1_LOBBY_MY_ROOM_RETURN.yaw }]], 'without metadata: it names no owner and no room of anybody');
  for (const change of [{ hasAccount: true }, { blocked: 'TRANSITION' }, { position: { x: x + 3, z } }, { rooms: { ...rooms, currentSpace: 'campus' } }]) assert.equal(guestRoomDoor({ ...at, ...change }), null);
  assert.ok(PLACE_ACTION_ID !== MOVE_ACTION_ID);
});
