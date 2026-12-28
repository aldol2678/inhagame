// The scooter, the skateboard, the basket bike and the car: registry, summon, driving, parking and the wire.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createWorldCommercePanelBindings } from "../src/inventory/world-commerce-panel-bindings.js";
import { getMobilityByMountId, getPlayerVisibleMobility, mobilityMatchesFilter, mobilityMatchesQuery } from "../src/mobility/mobility-registry.js";
import { CAMPUS_KART_ID } from "../src/mounts/campus-kart-world.js";
import { CAMPUS_KICKBOARD_ID, parkCampusKickboardAt, setCampusKickboardPropVisible } from "../src/mounts/campus-kickboard-world.js";
import {
  CAMPUS_BASKET_BIKE_ID, CAMPUS_CAR_ID, CAMPUS_RIDE_IDS, CAMPUS_SCOOTER_ID, CAMPUS_SKATEBOARD_ID, getCampusRideParkedPose, parkCampusRideAt,
  setCampusRidePropFactory, setCampusRidePropVisible
} from "../src/mounts/campus-rides-world.js";
import { CAR_LIGHT_PROFILE, CAR_ROAD_PROFILE, GROUND_MOTION_PROFILES, stepGroundMount, stepLightCar } from "../src/mounts/ground-mount-motion.js";
import { mountIdForWire, remoteMountState, wireMountFor } from "../src/mounts/mount-kinds.js";
import { Anim, encodePose, Mount, mountOf, validatePose } from "../src/network/protocol.js";
import { PlayerController } from "../src/player-controller.js";

const NAMES = { [CAMPUS_SCOOTER_ID]: "스쿠터", [CAMPUS_SKATEBOARD_ID]: "스케이트보드", [CAMPUS_BASKET_BIKE_ID]: "바구니", [CAMPUS_CAR_ID]: "자동차" };
const INSTANT_IDS = [CAMPUS_SCOOTER_ID, CAMPUS_SKATEBOARD_ID, CAMPUS_BASKET_BIKE_ID];
function controllerAt(p = { x: -1000, y: 1.15, z: -1000 }) {
  const nodes = new Map(["run", "jump", "descend"].map(id => [id, { hidden: false, disabled: false, setAttribute() {} }]));
  globalThis.window = { addEventListener() {} };
  globalThis.document = { body: { dataset: {} }, getElementById: id => nodes.get(id) ?? null };
  let yaw = 0;
  const c = new PlayerController({ getLocalPosition: () => ({ ...p }), setLocalPosition: (x, y, z) => Object.assign(p, { x, y, z }),
    getLocalEulerAngles: () => ({ y: yaw }), setLocalEulerAngles: (_, y) => { yaw = y; } });
  c.setMovementSpace({ id: "campus", allowMount: true, bounds: { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000 }, obstacles: [],
    groundHeight: () => 0, constrain: (_p, next) => next });
  return { c, p, nodes };
}

for (const id of INSTANT_IDS) {
  const definition = getMobilityByMountId(id), kickboard = getMobilityByMountId(CAMPUS_KICKBOARD_ID);
  test(`${NAMES[id]}: test-only in the book, with the rules of the kickboard and a picture`, () => {
    for (const key of ["availability", "access", "statusLabel", "accessLabel", "activeEligible", "summonUX", "summonPolicy", "spawnDomain",
      "spawnAnchorPolicy", "summonEnabled", "primaryAction", "primaryLabel", "networkProfile", "category"]) assert.equal(definition[key], kickboard[key], key);
    assert.deepEqual(definition.summonClearance, kickboard.summonClearance);
    assert.equal(definition.availability, "EXPERIMENTAL"); assert.equal(definition.access, "TEST_ONLY");
    assert.equal(definition.activeEligible, false);
    assert.ok(getPlayerVisibleMobility().includes(definition));
    assert.ok(mobilityMatchesQuery(definition, NAMES[id])); assert.ok(mobilityMatchesFilter(definition, "GROUND"));
    const [, art] = readFileSync(new URL("../src/mobility/mobility-book.js", import.meta.url), "utf8").match(new RegExp(`\\["${definition.mobilityId}","([^"]+)"\\]`));
    assert.ok(existsSync(new URL(`../assets/ui-icons/campus-apps/${art}.svg`, import.meta.url)));
  });
  test(`${NAMES[id]}: taken out at once, driven, parked where the rider gets off, and boarded again`, () => {
    const { c, p, nodes } = controllerAt();
    assert.equal(c.summonCampusRide(id), true);
    assert.equal(c.mountId, id); assert.equal(c.onCampusRide, true); assert.equal(c.onGroundMount, true);
    assert.equal(c.onKickboard, false); assert.equal(c.onBike, false);
    assert.equal(nodes.get("jump").hidden, true);
    assert.equal(c.summonCampusRide(id), false, "not while riding");
    c.keys.add("KeyW"); c.jumpQueued = true;
    const start = { ...p };
    for (let i = 0; i < 40; i++) c.update(.05, 0);
    assert.equal(p.y, 1.15); assert.ok(p.z > start.z + 5);
    assert.equal(c.groundMotion.speed, GROUND_MOTION_PROFILES[definition.physicsProfile].cruise);
    assert.equal(c.getMountContextAction().pressed, true);
    assert.match(c.getMountContextAction().label, /에서 내리기$/);
    assert.equal(c.dismountKickboard(), false); assert.equal(c.dismountBike(), false);
    assert.equal(c.transportAction(), true);
    assert.equal(c.mounted, false); assert.equal(c.mountId, null); assert.equal(nodes.get("jump").hidden, false);
    assert.equal(getCampusRideParkedPose(id).z, p.z);
    assert.equal(c.getMountContextAction().mobilityId, id);
    assert.equal(c.transportAction(), true); assert.equal(c.mountId, id);
    c.toggleMount(); assert.equal(c.mounted, false);
  });
  test(`${NAMES[id]}: refused indoors, in the air, with input off and where the body does not fit`, () => {
    const { c, p } = controllerAt();
    c.space.id = "room"; assert.equal(c.summonCampusRide(id), false); c.space.id = "campus";
    c.grounded = false; assert.equal(c.summonCampusRide(id), false); c.grounded = true;
    c.setInputEnabled(false); assert.equal(c.summonCampusRide(id), false); c.setInputEnabled(true);
    c.space.obstacles = [{ minX: p.x - .3, maxX: p.x + .3, minZ: p.z - .3, maxZ: p.z + .3, minY: 0, maxY: 3 }];
    assert.equal(c.summonCampusRide(id), false);
    c.space.obstacles = [{ minX: p.x - 10, maxX: p.x + 10, minZ: p.z + 2, maxZ: p.z + 3, minY: 0, maxY: 5 }];
    assert.equal(c.summonCampusRide(id), true);
    const start = { ...p }; c.keys.add("KeyW");
    for (let i = 0; i < 40; i++) c.update(.05, 0);
    assert.ok(p.z > start.z && p.z <= start.z + 2 - definition.summonClearance.radius + 1e-6, "a wall stops the whole ride");
  });
}

for (const id of CAMPUS_RIDE_IDS) {
  test(`${NAMES[id]}: other players get its own kind`, () => {
    const mount = wireMountFor({ mounted: true, mountId: id }), packet = encodePose(1, { x: 0, y: 1, z: 0, yaw: 0, anim: Anim.FLY, mount });
    assert.notEqual(mount, Mount.DRAGON);
    assert.equal(validatePose(packet).ok, true);
    assert.equal(remoteMountState(packet).mountId, id);
    assert.equal(remoteMountState({ anim: Anim.WALK, mount }).mounted, false);
  });
}

test("every kind on the wire has its own mount, and an unknown one stays a valid pose", () => {
  const ids = Object.values(Mount).map(mountIdForWire);
  assert.equal(new Set(ids).size, ids.length); assert.ok(ids.every(Boolean));
  const packet = { ...encodePose(1, { x: 0, y: 1, z: 0, yaw: 0, anim: Anim.FLY, mount: Mount.SCOOTER }), mount: "kind-of-tomorrow" };
  assert.equal(validatePose(packet).ok, true);
  assert.equal(mountOf(packet.anim, packet.mount), Mount.DRAGON);
});

test("no light ride is faster than the kickboard; the basket bike is as fast as the campus bike; the board rolls on", () => {
  const { KICKBOARD, ELECTRIC_SCOOTER, SKATEBOARD, BASKET_BIKE } = GROUND_MOTION_PROFILES;
  for (const profile of [ELECTRIC_SCOOTER, SKATEBOARD, BASKET_BIKE]) assert.ok(profile.boost <= KICKBOARD.boost);
  assert.deepEqual([KICKBOARD.cruise, KICKBOARD.boost], [12, 17]);
  assert.deepEqual([BASKET_BIKE.cruise, BASKET_BIKE.boost], [9, 14]);
  const rolls = profile => { let s = { speed: 10, yaw: 0 }, way = 0; while (s.speed > 0) { s = stepGroundMount(s, {}, .02, profile); way += s.speed * .02; } return way; };
  assert.ok(rolls(SKATEBOARD) > 2 * rolls(KICKBOARD));
});

test("a ride taken out last wins over a kickboard at the same place", () => {
  const { c, p } = controllerAt();
  assert.equal(c.summonCampusRide(CAMPUS_SKATEBOARD_ID), true); assert.equal(c.transportAction(), true);
  parkCampusKickboardAt({ x: p.x, y: 0, z: p.z, yaw: 0 });
  assert.equal(c.transportAction(), true); assert.equal(c.mountId, CAMPUS_SKATEBOARD_ID);
  setCampusKickboardPropVisible(false);
  assert.equal(c.summonCampusRide("mount.unknown"), false); assert.equal(c.boardCampusRide(CAMPUS_KICKBOARD_ID), false);
});

test("the entity of a parked ride is made once, when it is first needed", () => {
  const made = [], prop = id => { made.push(id); return { enabled: null, setLocalPosition(...at) { this.at = at; }, setLocalEulerAngles(...turn) { this.turn = turn; } }; };
  parkCampusRideAt(CAMPUS_SCOOTER_ID, { x: 0, y: 0, z: 0, yaw: 0 });
  for (const id of CAMPUS_RIDE_IDS) setCampusRidePropVisible(id, false);
  let last = null;
  setCampusRidePropFactory(id => (last = prop(id)));
  assert.deepEqual(made, []);
  assert.equal(parkCampusRideAt(CAMPUS_SCOOTER_ID, { x: 1, y: 2, z: 3, yaw: 40 }), true);
  assert.deepEqual(made, [CAMPUS_SCOOTER_ID]);
  assert.equal(last.enabled, true); assert.deepEqual(last.at, [1, 2, 3]); assert.deepEqual(last.turn, [0, 40, 0]);
  setCampusRidePropVisible(CAMPUS_SCOOTER_ID, false); assert.equal(last.enabled, false);
  parkCampusRideAt(CAMPUS_SCOOTER_ID, { x: 4, y: 0, z: 0, yaw: 0 });
  assert.equal(made.length, 1); assert.equal(last.enabled, true);
  assert.equal(parkCampusRideAt(CAMPUS_SCOOTER_ID, { x: NaN, y: 0, z: 0, yaw: 0 }), false);
  assert.equal(parkCampusRideAt("other", { x: 0, y: 0, z: 0, yaw: 0 }), false);
  setCampusRidePropFactory(null);
});

test("the button in the book closes the book, rides at once and says so", () => {
  for (const id of INSTANT_IDS) for (const ok of [true, false]) {
    const calls = [], definition = getMobilityByMountId(id), closed = { active: false };
    const bindings = createWorldCommercePanelBindings({ rooms: () => null, biryongRealm: () => null, lobbyWorld: closed, lobbyTransition: closed,
      controller: { mounted: false, lastSummonPlacement: null, summonCampusRide: ride => { calls.push(ride); return ok; } },
      mobilityBook: () => ({ setOpen: open => calls.push(open) }), showWorldStatus: text => calls.push(text), worldToMeters: v => v,
      CAMPUS_KICKBOARD_ID, CAMPUS_KART_ID: "kart", DUCK_BOAT_ID: "boat", CAMPUS_BALLOON_ID: "balloon" });
    assert.equal(bindings.mobilitySummon(definition), ok);
    assert.deepEqual(calls.slice(0, 2), [false, id]);
    assert.match(calls[2], ok ? /꺼내 바로 탑승했어요/ : /실외의 마른 지상/);
  }
});

test("the car: test-only in the book, with the summon rules of the kart, a picture and a driver's seat", () => {
  const car = getMobilityByMountId(CAMPUS_CAR_ID), kart = getMobilityByMountId(CAMPUS_KART_ID);
  for (const key of ["availability", "access", "statusLabel", "accessLabel", "activeEligible", "summonUX", "summonPolicy", "spawnDomain",
    "spawnAnchorPolicy", "summonEnabled", "primaryAction", "networkProfile", "category"]) assert.equal(car[key], kart[key], key);
  assert.deepEqual(car.summonClearance, kart.summonClearance);
  assert.equal(car.availability, "EXPERIMENTAL"); assert.equal(car.access, "TEST_ONLY"); assert.equal(car.activeEligible, false);
  assert.deepEqual(car.seats.map(({ role, controls }) => [role, controls]), [["DRIVER", true]]);
  assert.ok(getPlayerVisibleMobility().includes(car)); assert.ok(mobilityMatchesQuery(car, "자동차"));
  assert.match(readFileSync(new URL("../src/mobility/mobility-book.js", import.meta.url), "utf8"), /\["vehicle\.car\.campus_prototype","car"\]/);
  assert.ok(existsSync(new URL("../assets/ui-icons/campus-apps/car.svg", import.meta.url)));
});

test("the car is called to a free place nearby, driven like a car, parked and boarded again", () => {
  const { c, p, nodes } = controllerAt();
  assert.equal(c.summonCampusRide(CAMPUS_CAR_ID), true); assert.equal(c.mounted, false, "it comes, the player gets in");
  assert.equal(c.lastSummonPlacement.mountId, CAMPUS_CAR_ID); assert.equal(c.lastSummonPlacement.mode, "NEARBY"); assert.ok(c.lastSummonPlacement.distance > 1.7);
  assert.equal(c.boardCampusRide(CAMPUS_CAR_ID), false, "too far to get in");
  const at = getCampusRideParkedPose(CAMPUS_CAR_ID); Object.assign(p, { x: at.x, y: at.y + 1.15, z: at.z });
  assert.equal(c.getMountContextAction().label, "자동차 타기");
  assert.equal(c.transportAction(), true); assert.equal(c.mountId, CAMPUS_CAR_ID);
  assert.equal(c.onLightCar, true); assert.equal(c.onKart, false); assert.equal(c.onGroundMount, true); assert.equal(nodes.get("jump").hidden, true);
  assert.equal(c.summonCampusRide(CAMPUS_CAR_ID), false, "not while driving");
  c.keys.add("KeyW"); const start = { ...p };
  for (let i = 0; i < 60; i++) c.update(.05, 0);
  assert.equal(p.y, 1.15); assert.ok(p.z > start.z + 10); assert.equal(c.groundMotion.speed, CAR_ROAD_PROFILE.cruise);
  c.keys.clear(); for (let i = 0; i < 40; i++) c.update(.05, 0);
  assert.equal(c.groundMotion.speed, 0);
  c.keys.add("KeyA"); const yaw = c.groundMotion.yaw; for (let i = 0; i < 10; i++) c.update(.05, 0);
  assert.equal(c.groundMotion.yaw, yaw, "a standing car does not turn");
  c.keys.clear(); c.keys.add("KeyS"); const back = p.z; for (let i = 0; i < 40; i++) c.update(.05, 0);
  assert.ok(p.z < back); assert.equal(c.groundMotion.speed, -CAR_ROAD_PROFILE.reverse);
  assert.equal(c.getMountContextAction().label, "자동차에서 내리기");
  assert.equal(c.transportAction(), true); assert.equal(c.mounted, false); assert.equal(getCampusRideParkedPose(CAMPUS_CAR_ID).z, p.z);
  assert.equal(c.transportAction(), true); assert.equal(c.mountId, CAMPUS_CAR_ID); c.toggleMount(); assert.equal(c.mounted, false);
});

test("the car is refused indoors, in the air and where nothing is free, and a wall stops the whole of it", () => {
  const { c, p } = controllerAt();
  c.space.id = "room"; assert.equal(c.summonCampusRide(CAMPUS_CAR_ID), false); c.space.id = "campus";
  c.grounded = false; assert.equal(c.summonCampusRide(CAMPUS_CAR_ID), false); c.grounded = true;
  c.space.obstacles = [{ minX: p.x - 60, maxX: p.x + 60, minZ: p.z - 60, maxZ: p.z + 60, minY: 0, maxY: 5 }];
  assert.equal(c.summonCampusRide(CAMPUS_CAR_ID), false);
  parkCampusRideAt(CAMPUS_CAR_ID, { x: p.x, y: 0, z: p.z, yaw: 0 });
  assert.equal(c.boardCampusRide(CAMPUS_CAR_ID), false);
  c.space.obstacles = [{ minX: p.x - 10, maxX: p.x + 10, minZ: p.z + 4, maxZ: p.z + 5, minY: 0, maxY: 5 }];
  assert.equal(c.boardCampusRide(CAMPUS_CAR_ID), true);
  const start = { ...p }; c.keys.add("KeyW"); for (let i = 0; i < 60; i++) c.update(.05, 0);
  assert.ok(p.z > start.z && p.z <= start.z + 4 - 1.7 + 1e-6);
  c.dismountCampusRide();
});

test("the car is faster than the kart and turns wider; the kart keeps its own figures", () => {
  assert.deepEqual({ ...CAR_LIGHT_PROFILE }, { cruise: 10, boost: 13, reverse: 4, acceleration: 8, braking: 12, turnRate: 80 });
  assert.ok(CAR_ROAD_PROFILE.cruise > CAR_LIGHT_PROFILE.cruise && CAR_ROAD_PROFILE.boost > CAR_LIGHT_PROFILE.boost);
  const wide = profile => profile.cruise / (profile.turnRate * Math.PI / 180);
  assert.ok(wide(CAR_ROAD_PROFILE) > wide(CAR_LIGHT_PROFILE));
  // The model of another player ignores a jump of 3 or more in a frame of .15 s: the car stays below that.
  assert.ok(CAR_ROAD_PROFILE.boost * .15 < 3);
  assert.equal(stepLightCar({ speed: 0, yaw: 0 }, { z: 1, boost: true }, .1, CAR_ROAD_PROFILE).speed, .9);
});

test("the button in the book calls the car, tells how far it is, and says when there is no room", () => {
  const car = getMobilityByMountId(CAMPUS_CAR_ID), closed = { active: false };
  for (const [ok, placement, text] of [[true, { mountId: CAMPUS_CAR_ID, distance: 5 }, /자동차를 호출했어요. 약 10m/], [true, null, /가까운 안전 지점/], [false, null, /평탄한 공간을 찾지 못했어요/]]) {
    const said = [], called = [];
    const bindings = createWorldCommercePanelBindings({ rooms: () => null, biryongRealm: () => null, lobbyWorld: closed, lobbyTransition: closed,
      controller: { mounted: false, lastSummonPlacement: placement, summonCampusRide: id => { called.push(id); return ok; } },
      mobilityBook: () => ({ setOpen() {} }), showWorldStatus: line => said.push(line), worldToMeters: v => v * 2,
      CAMPUS_KICKBOARD_ID, CAMPUS_KART_ID, DUCK_BOAT_ID: "boat", CAMPUS_BALLOON_ID: "balloon" });
    assert.equal(bindings.mobilitySummon(car), ok); assert.deepEqual(called, [CAMPUS_CAR_ID]); assert.match(said[0], text);
  }
});
