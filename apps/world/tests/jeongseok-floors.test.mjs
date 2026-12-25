// JSL-F · Jeongseok B2–6F: the shared skeleton, the links between the floors, what stays shut, the
// 확인/추정/모식 ledger, the inner gate in front of every floor, the signs and scene release.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";

const pcStub = `
export class Color { constructor(r=0,g=0,b=0,a=1){Object.assign(this,{r,g,b,a});} clone(){return new Color(this.r,this.g,this.b,this.a);} }
export class StandardMaterial { update(){} destroy(){ globalThis.__jslDestroyed?.push("material"); } }
export class Texture { constructor(device,options){Object.assign(this,options);} setSource(){} destroy(){ globalThis.__jslDestroyed?.push("texture"); } }
export class Entity {
  constructor(name){this.name=name;this.children=[];this.enabled=true;this.angles={x:0,y:0,z:0};this.events={};}
  addChild(child){this.children.push(child);}
  addComponent(type,config){this[type]={...config};}
  setLocalPosition(){} setLocalScale(){}
  setLocalEulerAngles(x,y,z){this.angles={x,y,z};} getLocalEulerAngles(){return this.angles;}
  on(event,fn){this.events[event]=fn;}
  once(event,fn){this.on(event,fn);}
  destroy(){for(const child of this.children)child.destroy();this.events.destroy?.();}
}
export class MeshInstance {}
export const Application={getApplication:()=>({graphicsDevice:{}})};
export const createMesh=()=>({destroy(){ globalThis.__jslDestroyed?.push("mesh"); }});
export const FRESNEL_SCHLICK = 2, BLEND_NORMAL = 2, CULLFACE_NONE = 0, FILTER_LINEAR = 1, FILTER_LINEAR_MIPMAP_LINEAR = 5, ADDRESS_CLAMP_TO_EDGE = 1;
`;
registerHooks({ resolve(specifier, context, next) {
  return specifier === "playcanvas"
    ? { url: `data:text/javascript,${encodeURIComponent(pcStub)}`, shortCircuit: true }
    : next(specifier, context);
} });

const { canOccupy } = await import("../src/world-collision.js");
const { WALK_SHAPE, PLAYER_ORIGIN_Y } = await import("../src/player-dimensions.js");
const { ROOMS } = await import("../src/rooms/room-registry.js");
const { createRoomTransition, ROOM_TRANSITION_COOLDOWN_MS } = await import("../src/rooms/room-transition.js");
const { EVIDENCE_STATUS, JEONGSEOK_EVIDENCE, JEONGSEOK_FLOOR_LEDGER, SOURCE_CLASS } = await import("../src/jeongseok/interior-evidence.js");
const { JEONGSEOK_FLOORS, LIFT_FLOORS } = await import("../src/jeongseok/floor-plan.js");
const { JEONGSEOK_6F_PLACED_SEATS } = await import("../src/jeongseok/floor-6f-layout.js");
const { JEONGSEOK_ENTRANCE, JEONGSEOK_FLOOR_LAYOUTS: FLOORS, JEONGSEOK_LAYOUTS, JEONGSEOK_ROOM_IDS, JEONGSEOK_LOBBY_ROOM_ID: LOBBY,
  JEONGSEOK_B1_READING_ROOM_ID: READING, JEONGSEOK_B1_CREATIVE_ROOM_ID: CREATIVE } = await import("../src/jeongseok/interior-rooms.js");
const { JEONGSEOK_PUBLIC_RETURN, jeongseokLobbyObstacles } = await import("../src/jeongseok/lobby-layout.js");
const { createJeongseokEntryPolicy, JEONGSEOK_ENTRY_MODE, JEONGSEOK_ACCESS_POLICY_KEY, JEONGSEOK_LOBBY_POLICY_KEY } = await import("../src/jeongseok/entry-policy.js");
const { createJeongseokInterior } = await import("../src/jeongseok/interior-feature.js");
const { createJeongseokInteriorScenes } = await import("../src/jeongseok/interior-renderer.js");
const { packSigns, signCorners } = await import("../src/jeongseok/floor-signs.js");

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const byFloor = key => FLOORS.find(layout => layout.floor === key);
const free = (layout, { x, z }) => canOccupy({ x, y: PLAYER_ORIGIN_Y, z }, WALK_SHAPE,
  layout.roomId === LOBBY ? jeongseokLobbyObstacles(true) : layout.obstacles);
// Flood fill on a 0.2 grid from `from`; answers whether the player can stand at a point.
function walkable(layout, from, step = 0.2) {
  const { minX, maxX, minZ, maxZ } = layout.bounds, cols = Math.floor((maxX - minX) / step) + 1, rows = Math.floor((maxZ - minZ) / step) + 1;
  const cell = p => [Math.round((p.x - minX) / step), Math.round((p.z - minZ) / step)], seen = new Set(), queue = [cell(from)];
  seen.add(queue[0].join());
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const key = `${a},${b}`;
      if (a < 0 || b < 0 || a >= cols || b >= rows || seen.has(key)) continue;
      if (!free(layout, { x: minX + a * step, z: minZ + b * step })) continue;
      seen.add(key); queue.push([a, b]);
    }
  }
  return p => seen.has(cell(p).join());
}
const item = (layout, id) => { const found = layout.items.find(entry => entry.id === id); assert.ok(found, `${layout.floor}.${id}`); return found; };
const shape = ({ at, size }) => [...at, ...size].map(v => Math.round(v * 1000) / 1000);

test("eight floors, bottom to top, are rooms behind the same inner gate as the B1 rooms", () => {
  assert.deepEqual(FLOORS.map(layout => layout.floor), ["B2", "B1", "1F", "2F", "3F", "4F", "5F", "6F"]);
  assert.deepEqual(FLOORS.map(layout => layout.floor), JEONGSEOK_FLOORS.map(floor => floor.key));
  assert.deepEqual(JEONGSEOK_ROOM_IDS, [LOBBY, READING, CREATIVE, ...FLOORS.map(layout => layout.roomId)]);
  for (const layout of FLOORS) {
    const room = ROOMS[layout.roomId];
    assert.equal(room.access, JEONGSEOK_ACCESS_POLICY_KEY, "protected policy, never the public lobby one");
    assert.equal(room.entranceId, null, "no door from the campus");
    assert.match(room.exitLabel, /1층 로비.*임시/);
    // A 390 px phone cuts the location line; the floor must come before the cut.
    assert.match(room.locationLabel.slice(0, 8), /정석 (?:B2|B1|[1-6]층)/, room.locationLabel);
  }
  assert.equal(new Set(FLOORS.map(layout => ROOMS[layout.roomId].locationLabel)).size, FLOORS.length);
});

test("the skeleton follows the plan: 80 × 48 m outline, one core, columns on the 8 m grid", () => {
  for (const key of ["1F", "2F", "3F", "4F", "5F"]) {
    const { halfWidth, halfDepth } = byFloor(key).shell;
    assert.deepEqual([halfWidth * 4, halfDepth * 4], [80, 48], `${key}: 1 unit is 2 m`);
  }
  assert.equal(byFloor("B1").shell.halfWidth * 4, 96, "B1 is 96 m wide");
  assert.equal(byFloor("B1").shell.halfDepth * 4, 48);
  // The core is one shaft: lift doors and stair flights stand at the same place wherever they exist.
  const ids = ["core_shaft_w", "core_shaft_e"].filter(id => byFloor("2F").items.some(entry => entry.id === id));
  const lifts = byFloor("2F").items.filter(entry => entry.module === "lift_door").map(entry => entry.id);
  assert.ok(lifts.length >= 4);
  for (const layout of FLOORS.filter(({ floor }) => LIFT_FLOORS.includes(floor)))
    for (const id of [...ids, ...lifts]) assert.deepEqual(shape(item(layout, id)), shape(item(byFloor("2F"), id)), `${layout.floor}.${id}`);
  for (const layout of FLOORS) for (const entry of layout.items.filter(({ module, trace }) => /^column_/.test(module) && /8 m column grid/.test(trace.note ?? ""))) {
    const [x, , z] = entry.at;
    assert.ok(Math.abs(x / 4 - Math.round(x / 4)) < 0.08 && Math.abs(z / 4 - Math.round(z / 4)) < 0.08, `${layout.floor}.${entry.id} on the grid (${x}, ${z})`);
  }
});

test("stairs join neighbouring floors, the lift joins B1 to 6F, and every arrival is clear", () => {
  const targets = layout => layout.portals.map(portal => portal.target);
  FLOORS.forEach((layout, i) => {
    const stairs = [FLOORS[i - 1], FLOORS[i + 1]].filter(Boolean).map(other => other.roomId);
    for (const id of stairs) assert.ok(targets(layout).includes(id), `${layout.floor} stairs`);
    const lift = layout.portals.filter(portal => portal.id.includes("_LIFT_")).map(portal => portal.target);
    assert.deepEqual(lift, LIFT_FLOORS.includes(layout.floor) ? FLOORS.filter(other => other !== layout && other.floor !== "B2").map(other => other.roomId) : []);
  });
  for (const layout of Object.values(JEONGSEOK_LAYOUTS)) for (const portal of layout.portals) {
    const target = JEONGSEOK_LAYOUTS[portal.target], arrival = (portal.arrival ?? target.spawn).position;
    assert.ok(free(target, arrival), `${portal.id} arrives in free space`);
    for (const other of target.portals) assert.ok(flat(arrival, other.position) > other.radius, `${portal.id} does not land on ${other.id}`);
    assert.ok(flat(arrival, target.exit.position) > target.exit.radius, `${portal.id} does not land on the exit`);
  }
});

test("from each arrival the player reaches every link of that floor, so no visit ends in a closed room", () => {
  const arrivals = new Map(FLOORS.map(layout => [layout.roomId, [layout.spawn.position]]));
  for (const layout of Object.values(JEONGSEOK_LAYOUTS)) for (const portal of layout.portals)
    if (arrivals.has(portal.target) && portal.arrival) arrivals.get(portal.target).push(portal.arrival.position);
  for (const layout of FLOORS) {
    const reach = walkable(layout, layout.spawn.position);
    for (const point of arrivals.get(layout.roomId)) assert.ok(reach(point), `${layout.floor} arrival ${JSON.stringify(point)}`);
    for (const { id, position } of [...layout.portals, { id: "exit", position: layout.exit.position }]) assert.ok(reach(position), `${layout.floor}.${id}`);
  }
});

test("the rooms the request names can be walked into; what no source shows stays shut", () => {
  const inside = {
    B1: { "제1열람실": [15.5, -2], "휴게실": [16.2, 8.4], "복도": [-6, 5.3] },
    "1F": { "정석라운지": [10.5, 5], "헤리티지라운지": [-12, 4.5], "I-META": [-13.2, -8.9] },
    "2F": { "서쪽 서가": [-18, -8.2], "동쪽 서가": [18, -8.2] }, "3F": { "서쪽": [-18, -8.2] }, "4F": { "동쪽": [17.2, -8.2] },
    "5F": { "리서치 스페이스": [-15.5, 6.6], "의학정보실": [12.7, 1.4] },
    "6F": { "국제회의장": [0, -4] }
  };
  for (const [key, points] of Object.entries(inside)) {
    const layout = byFloor(key), reach = walkable(layout, layout.spawn.position);
    for (const [name, [x, z]] of Object.entries(points)) {
      const near = [0, 0.2, -0.2, 0.4, -0.4].some(dx => [0, 0.2, -0.2, 0.4, -0.4].some(dz => reach({ x: x + dx, z: z + dz })));
      assert.ok(near, `${key} ${name}`);
    }
  }
  // B2 has no plan: a landing in front of glass. Racks and lockers cannot be touched.
  const b2 = byFloor("B2"), landing = walkable(b2, b2.spawn.position);
  assert.equal(b2.shell.schematic, true); assert.equal(b2.shell.publicEntry, false);
  const racks = b2.items.filter(entry => entry.module === "mobile_rack"), lockers = b2.items.filter(entry => entry.module === "locker_bank");
  assert.ok(racks.length > 0 && lockers.length > 0);
  for (const { id, at, size, trace } of [...racks, ...lockers]) {
    assert.equal(trace.sourceClass, SOURCE_CLASS.GAME_ADAPTATION, id);
    for (const [dx, dz] of [[size[0] / 2 + 0.4, 0], [-size[0] / 2 - 0.4, 0], [0, size[2] / 2 + 0.4], [0, -size[2] / 2 - 0.4]])
      assert.equal(landing({ x: at[0] + dx, z: at[2] + dz }), false, `${id} stays behind the glass`);
  }
  // Every door leaf that is drawn shut really is: nobody can stand where it hangs.
  for (const layout of FLOORS) for (const door of layout.items.filter(entry => entry.module === "door_leaf"))
    assert.equal(free(layout, { x: door.at[0], z: door.at[2] }), false, `${layout.floor}.${door.id}`);
});

test("the ledger names 확인, 추정 and 모식 for every floor and lists what is shut", () => {
  assert.deepEqual(Object.keys(EVIDENCE_STATUS).sort(), Object.values(SOURCE_CLASS).sort());
  const statuses = new Set(Object.values(EVIDENCE_STATUS));
  assert.deepEqual([...statuses].sort(), ["모식", "추정", "확인"].sort());
  assert.deepEqual(Object.keys(JEONGSEOK_FLOOR_LEDGER), JEONGSEOK_FLOORS.map(floor => floor.key));
  for (const layout of FLOORS) {
    const { rows, blocked } = JEONGSEOK_FLOOR_LEDGER[layout.floor];
    assert.ok(rows.length && blocked.length, layout.floor);
    for (const row of rows) { assert.ok(statuses.has(row.status), row.space); assert.ok(row.space && row.basis); }
    // A floor may not use a class in its geometry that the ledger does not admit to.
    const admitted = new Set(rows.map(row => row.status));
    if (layout.items.some(entry => entry.trace.sourceClass === SOURCE_CLASS.GAME_ADAPTATION)) assert.ok(admitted.has("모식"), layout.floor);
  }
  const names = JEONGSEOK_FLOOR_LEDGER.B1.rows.map(row => row.space).join();
  assert.match(names, /제1열람실/, "the reading rooms are on B1, as the official floor guide says, not on 4F");
  assert.doesNotMatch(JSON.stringify(JEONGSEOK_FLOOR_LEDGER["4F"]), /열람실/);
});

test("no private Drive link or source picture enters the floor modules", () => {
  const folder = new URL("../src/jeongseok/", import.meta.url);
  for (const name of readdirSync(folder).filter(file => file.startsWith("floor-"))) {
    const source = readFileSync(new URL(name, folder), "utf8");
    assert.doesNotMatch(source, /drive\.google|docs\.google|\.(?:jpe?g|png|webp|pdf)\b|data:image/i, name);
  }
  for (const [id, entry] of Object.entries(JEONGSEOK_EVIDENCE).filter(([id]) => /2026|TOUR|G2B|RF/.test(id)))
    assert.doesNotMatch(JSON.stringify(entry), /drive\.google|docs\.google/i, id);
});

test("signs: every floor shows its number and a directory, and text reads the right way round", () => {
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normals = { "+z": [0, 0, 1], "-z": [0, 0, -1], "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0] };
  for (const layout of Object.values(JEONGSEOK_LAYOUTS)) {
    const { cells, width, height } = packSigns(layout.signs);
    assert.ok(width <= 1024 && height <= 1024, `${layout.roomId} atlas ${width} × ${height}`);
    cells.forEach((a, i) => cells.slice(i + 1).forEach(b =>
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${layout.roomId}: plates do not share pixels`)));
    for (const cell of cells) assert.ok(cell.x >= 0 && cell.y >= 0 && cell.x + cell.w <= width && cell.y + cell.h <= height);
    for (const sign of layout.signs) {
      // The room root mirrors Z. Seen in the world, right × up must point at the reader.
      const [a, b, , d] = signCorners(sign).map(([x, y, z]) => [x, y, -z]);
      const n = cross(b.map((v, k) => v - a[k]), d.map((v, k) => v - a[k])), [nx, ny, nz] = normals[sign.face];
      assert.ok(n[0] * nx + n[1] * ny - n[2] * nz > 0, `${layout.roomId}.${sign.id} is not mirrored`);
    }
  }
  for (const layout of FLOORS) {
    const directory = layout.signs.find(sign => sign.style === "directory");
    assert.equal(directory.lines.length, FLOORS.length);
    assert.equal(directory.lines.filter(line => line.startsWith("▶")).length, 1);
    assert.ok(directory.lines.find(line => line.startsWith("▶")).includes(layout.floor));
    if (LIFT_FLOORS.includes(layout.floor)) assert.equal(layout.signs.filter(sign => sign.style.startsWith("pad")).length, LIFT_FLOORS.length);
  }
});

test("6F: the hall keeps a representative number of seats facing the stage", () => {
  const seats = byFloor("6F").items.filter(entry => /^desk_.*_seats$/.test(entry.id));
  assert.equal(seats.reduce((sum, entry) => sum + entry.seats, 0), JEONGSEOK_6F_PLACED_SEATS);
  const stage = item(byFloor("6F"), "stage");
  for (const entry of seats) { assert.equal(entry.facing, 0); assert.ok(entry.at[2] < stage.at[2] - stage.size[2] / 2); }
});

// ------------------------------------------------------------------ access with fakes
const userA = "00000000-0000-4000-8000-00000000000a", userB = "00000000-0000-4000-8000-00000000000b";
const granted = userId => ({ decision: "GRANTED", granted: true, via: "INHA_MAIL", userId, pass: null, clockOffsetMs: 0 });
function rig(mode = JEONGSEOK_ENTRY_MODE.SERVER_GRANT) {
  const clock = { t: 0, now() { return this.t; } };
  let position = { ...JEONGSEOK_ENTRANCE.position }, interior = null;
  const world = { getPlaceZoneId: () => "AREA_JUNGSEOK_WOONAM", createCheckpoint: () => () => {}, leaveCampus() {}, showRoom() {}, showCampus() {}, resumeCampus() {},
    placePlayer: next => { position = { ...next }; } };
  const predicate = (entrance, room) => interior?.accessPredicate(entrance, room) === true;
  const rooms = createRoomTransition({ world, clock, fade: run => run(), accessPolicies: { [JEONGSEOK_ACCESS_POLICY_KEY]: predicate, [JEONGSEOK_LOBBY_POLICY_KEY]: predicate } });
  const policy = createJeongseokEntryPolicy({ mode, clock: { now: () => 5_000_000 + clock.t } });
  interior = createJeongseokInterior({ rooms, policy, getPosition: () => position, placePublic: anchor => { world.placePlayer(anchor.position); return true; } });
  const at = next => { position = { ...next }; };
  const use = portal => { clock.t += ROOM_TRANSITION_COOLDOWN_MS + 1; at(portal.position); const action = interior.contextAction({ position, grounded: true }); return action?.label === portal.label && action.trigger(); };
  return { rooms, interior, policy, at, use, clock, position: () => position };
}
const portalTo = (from, floor) => JEONGSEOK_LAYOUTS[from].portals.find(portal => portal.target === `ROOM_JEONGSEOK_${floor}`);

test("without an inner grant no floor opens: not from the campus, the public lobby or by name", () => {
  const { rooms, interior, clock, at } = rig();
  const back = { returnPosition: { x: 0, z: 0 } };
  for (const { roomId } of FLOORS) {
    assert.equal(rooms.enter(roomId), false, roomId);
    assert.equal(rooms.enterNestedFromCampus(roomId, { parentRoomId: LOBBY, ...back }), false, roomId);
  }
  assert.equal(interior.enter().status, "ENTERING");
  clock.t += ROOM_TRANSITION_COOLDOWN_MS + 1;
  for (const { roomId } of FLOORS) assert.equal(rooms.enterNested(roomId, back), false, `${roomId} from the public lobby`);
  for (const portal of JEONGSEOK_LAYOUTS[LOBBY].portals) {
    at(portal.position);
    assert.equal(interior.contextAction({ position: portal.position, grounded: true }), null, `${portal.id} offers nothing to a guest`);
    assert.equal(interior.usePortal(portal), false);
  }
  assert.equal(rooms.currentSpace, LOBBY);
});

test("a tour of every floor stays one protected visit and ends on the public side of the lobby", () => {
  const { rooms, interior, use, clock, position } = rig(JEONGSEOK_ENTRY_MODE.VISUAL_PREVIEW);
  interior.enter();
  assert.equal(use(portalTo(LOBBY, "1F")), true);
  const visited = [rooms.currentSpace];
  for (const next of ["B1", "B2", "B1", "2F", "3F", "4F", "5F", "6F"]) {
    const portal = portalTo(rooms.currentSpace, next);
    assert.equal(use(portal), true, `${rooms.currentSpace} → ${next}`);
    assert.deepEqual([position().x, position().z], [portal.arrival.position.x, portal.arrival.position.z]);
    assert.equal(rooms.status().parentRoomId, LOBBY);
    visited.push(rooms.currentSpace);
  }
  assert.equal(new Set(visited).size, FLOORS.length);
  clock.t += ROOM_TRANSITION_COOLDOWN_MS + 1;
  assert.equal(rooms.contextAction({ position: byFloor("6F").exit.position }).trigger(), true);
  assert.equal(rooms.currentSpace, LOBBY);
  assert.deepEqual([position().x, position().z], [JEONGSEOK_PUBLIC_RETURN.position.x, JEONGSEOK_PUBLIC_RETURN.position.z]);
});

test("the side doors of the lobby arrive in their own lounge, and a broken arrival is refused", () => {
  const { rooms, interior, use, position, clock } = rig(JEONGSEOK_ENTRY_MODE.VISUAL_PREVIEW);
  interior.enter();
  const [heritage, lounge] = ["JEONGSEOK_LOBBY_TO_HERITAGE", "JEONGSEOK_LOBBY_TO_LOUNGE"].map(id => JEONGSEOK_LAYOUTS[LOBBY].portals.find(portal => portal.id === id));
  assert.ok(heritage.arrival.position.x < -7 && lounge.arrival.position.x > 7);
  clock.t += ROOM_TRANSITION_COOLDOWN_MS + 1;
  for (const arrival of [{}, { position: null }, { position: { x: NaN, z: 0 } }])
    assert.equal(rooms.enterNested(lounge.target, { arrival, returnPosition: { x: 0, z: -5 } }), false);
  assert.equal(rooms.currentSpace, LOBBY);
  assert.equal(use(lounge), true);
  assert.equal(position().x, lounge.arrival.position.x);
});

test("losing the account on any floor returns the player to the public lobby", () => {
  for (const { floor } of FLOORS) {
    const r = rig();
    r.interior.setAccount(userA); r.interior.enter();
    r.clock.t += ROOM_TRANSITION_COOLDOWN_MS + 1;
    r.at({ x: 0, z: -4 });
    assert.equal(r.interior.enterFromServerGrant(granted(userA)).status, "INNER_ACCESS_GRANTED");
    r.at({ x: 0, z: -2 }); r.interior.update();
    assert.equal(r.use(portalTo(LOBBY, "1F")), true);
    if (floor === "B2") assert.equal(r.use(portalTo(r.rooms.currentSpace, "B1")), true);
    if (floor !== "1F") assert.equal(r.use(portalTo(r.rooms.currentSpace, floor)), true, floor);
    assert.equal(r.rooms.currentSpace, `ROOM_JEONGSEOK_${floor}`);
    r.interior.setAccount(userB);
    assert.equal(r.rooms.currentSpace, LOBBY, floor);
    assert.deepEqual(r.position(), JEONGSEOK_PUBLIC_RETURN.position);
    assert.equal(r.policy.allowsStay(), false);
  }
});

// ------------------------------------------------------------------ scenes
test("a tour keeps at most three scenes, and leaving destroys every mesh, texture and sign", () => {
  const context = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}, fillText() {} };
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  globalThis.__jslDestroyed = [];
  try {
    const scenes = createJeongseokInteriorScenes({ root: { addChild() {} } });
    scenes.get(LOBBY);
    let active = null;
    for (const { roomId } of FLOORS) {
      const next = scenes.get(roomId);
      if (active) { assert.equal(scenes.status().built.includes(active.roomId), true, "the room being left survives for rollback"); active.root.enabled = false; }
      next.root.enabled = true; active = next;
      assert.ok(scenes.status().built.length <= 3 && scenes.status().built.includes(LOBBY), scenes.status().built.join());
      assert.ok(next.root.children.some(child => child.name.startsWith("jsl_signs_")), "signs are part of the room");
    }
    active.root.enabled = false;
    scenes.releaseAll();
    assert.deepEqual(scenes.status().built, []);
    assert.equal(globalThis.__jslDestroyed.filter(kind => kind === "texture").length, FLOORS.length + 1, "one sign atlas per room, all destroyed");
  } finally { delete globalThis.document; delete globalThis.__jslDestroyed; }
});
