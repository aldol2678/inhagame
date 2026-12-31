import test from "node:test";
import assert from "node:assert/strict";
import { SnapshotInterpolator } from "../../src/network/interpolation.js";
import { encodePose } from "../../src/network/protocol.js";
import { ownGroundHeight } from "../../src/roadview-layout.js";
import { PLAYER_ORIGIN_Y } from "../../src/player-dimensions.js";
import {
  aimDirection, firstCover, handPosition, snowPosition, FLIGHT_MS, THROW_SPEED
} from "../../src/winter/campus-ballistics.js";
import { TestRoom } from "./support.mjs";

const winter = (zone = "AREA_CENTRAL_LAWN", options) => new TestRoom({ winter: true, zone, ...options });
const ground = (x, z) => ({ x, y: PLAYER_ORIGIN_Y + ownGroundHeight(x, z), z });
function move(room, ws, x, z, options = {}) {
  const p = { ...ground(x, z), yaw: 90, anim: "idle", ...options };
  room.say(ws, { t: "pose", p: encodePose((ws.attachment.pose?.seq ?? 0) + 1, p) });
}
const consent = (room, ws, enabled, seq = 1) => room.say(ws, { t: "winter", op: "campus-join", enabled, seq });
const send = (room, ws, dir, seq = 2, extra) => room.say(ws, { t: "winter", op: "campus-throw", seq, dir, ...extra });
const shoot = (room, ws, target, seq) => send(room, ws, aimDirection(ws.attachment.pose, target), seq);
const tick = (room, ms = FLIGHT_MS) => { room.clock.t += ms; room.core.campus.tick(); };
const impact = ws => ws.of("campus-impact").at(-1);
const aim = { x: 6, y: .56, z: -33 };

function pair(options = {}) {
  const room = winter(undefined, options);
  const a = room.join("rider", { blocks: options.aBlocks });
  const b = room.join("thrower", { blocks: options.bBlocks });
  move(room, a, 6, -33, { anim: "fly", mount: "sled" });
  move(room, b, 1, -33);
  if (!options.solo) consent(room, a, true);
  consent(room, b, true);
  return { room, a, b };
}

test("W04 hand trajectory passes through sight-line points at varying depths and heights", () => {
  const pose = { ...ground(1, -33), yaw: 90 }, origin = handPosition(pose);
  const targets = [{ x: 1.3, y: 0, z: -33 }, aim, { x: 12, y: 2, z: -31 }];
  for (const target of targets) {
    const d = aimDirection(pose, target);
    const velocity = { x: d.x * THROW_SPEED, y: d.y * THROW_SPEED, z: d.z * THROW_SPEED };
    const contact = snowPosition({ origin, velocity }, 1000 * (target.x - origin.x) / velocity.x);
    for (const k of ["x", "y", "z"]) assert.ok(Math.abs(contact[k] - target[k]) < 1e-6);
  }
  assert.equal(aimDirection(pose, { ...origin, y: 20 }).y, 1);
  assert.equal(aimDirection(pose, { ...origin, y: -1 }).y, -1);
});

test("W04 first solid contact including millimetre slabs, inside the arm and below an overhang", () => {
  const near = { x: 1, y: .6, z: 0 }, far = { ...near, x: 4 };
  const slab = { minX: 1.14, maxX: 1.141, minZ: -1, maxZ: 1, minY: .1, maxY: 2 };
  const hit = firstCover(near, far, [{ ...slab, minX: 2, maxX: 3 }, slab], () => 0);
  assert.ok(Math.abs(1 + hit * 3 - 1.04) < .0001);
  assert.equal(firstCover({ ...near, x: 1.1 }, far, [slab], () => 0), 0);
  assert.equal(firstCover(near, far, [{ ...slab, minY: 1 }], () => 0), Infinity);
  assert.ok(firstCover(near, far, [], x => x >= 2 ? 1 : 0) < .34);
});

test("W01 W04 W09 rider, thrower and bystander see one identical flight, one hit and no persistent effects", () => {
  const { room, a, b } = pair(), c = room.join("walker");
  move(room, c, 3, -33);
  assert.equal(c.of("winter")[0].campus, 1);
  const album = room.core.festival.album(b.attachment.userId);
  shoot(room, b, aim);
  tick(room, 150);
  assert.equal(impact(c), undefined);
  tick(room);
  tick(room);
  for (const ws of [a, b, c]) {
    const [shot] = ws.of("campus-shot");
    assert.equal(ws.of("campus-shot").length, 1);
    assert.equal(ws.of("campus-impact").length, 1);
    assert.deepEqual(shot, c.of("campus-shot")[0]);
    assert.deepEqual(shot.origin, handPosition(b.attachment.pose));
    assert.deepEqual(impact(ws), impact(c));
    assert.equal(impact(ws).hit, a.attachment.sid);
    assert.equal(impact(ws).id, shot.id);
    assert.equal(ws.of("match").length, 0);
  }
  assert.deepEqual(room.core.festival.album(b.attachment.userId), album);
  assert.deepEqual(room.core.winter.objects, []);
  assert.equal(room.core.campus.flights.size, 0);
});

test("W04 empty ground and a moving person who steps clear remain misses", () => {
  const { room, a, b } = pair();
  shoot(room, b, { x: 1.8, y: 0, z: -33 });
  tick(room);
  assert.equal(impact(b).hit, null);
  assert.ok(impact(b).at.y >= .09 && impact(b).at.y <= .11);
  shoot(room, b, aim, 3);
  tick(room, 90);
  move(room, a, 6, -36);
  tick(room);
  assert.equal(impact(b).hit, null);
  assert.ok(impact(b).at.x > 6);
});

// At 12 units/s even 250 ms separates samples by three units. Compare to
// the same timeline that remote avatars render, in the thrower's clock.
function crossing({ z = -33.55, vz = 12, interval = 250, late = false } = {}) {
  const { room, a, b } = pair(), c = room.join("observer");
  const path = new SnapshotInterpolator({ delayMs: 600, snapDistanceM: 20 });
  const start = room.clock.t;
  const slide = (at, position, speed) => {
    room.clock.t = start + at;
    move(room, a, 6, position, { anim: "fly", mount: "sled", vz: speed });
    path.push(a.attachment.pose, at);
  };
  slide(0, z - .012 * interval, 12);
  room.clock.t = start + interval - 250;
  shoot(room, b, aim);
  slide(interval, z, vz);
  if (late) slide(interval + 250, z + vz * .25, vz);
  return { room, a, b, c, path, start };
}

test("W04 fast crossing uses the rendered rider's sweep, including a late timer and live send interval", () => {
  for (const options of [{}, { interval: 500 }, { interval: 550 }, { late: true }]) {
    const { room, a, b, c, path, start } = crossing(options);
    tick(room);
    const result = impact(b);
    assert.equal(result.hit, a.attachment.sid);
    assert.deepEqual(a.of("campus-impact"), [result]);
    assert.deepEqual(c.of("campus-impact"), [result]);
    const shown = path.sample(result.now - start);
    assert.ok(Math.abs(Math.hypot(result.at.x - shown.x, result.at.z - shown.z) - .39) < .01);
    assert.ok(Math.abs(result.at.z - a.attachment.pose.z) > .39, "latest static position alone would miss");
  }
});

test("W04 fast crossing between two clear endpoints still produces one contact", () => {
  const { room, a, b, path } = crossing({ z: -32.94 });
  const [shot] = b.of("campus-shot");
  for (const t of [320, 360]) {
    const ball = snowPosition(shot, t), rider = path.sample(t);
    assert.ok(Math.hypot(ball.x - rider.x, ball.z - rider.z) > .39);
  }
  tick(room, 110);
  assert.equal(impact(a).hit, a.attachment.sid);
  assert.ok(impact(a).now > shot.now + 320 && impact(a).now < shot.now + 360);
});

test("W04 W05 confirmed stop, reversal, passing clear, outlier speed and withdrawal never leave a trailing hit", () => {
  for (const options of [{ vz: 0 }, { vz: -12 }, { z: -32.88 }, { vz: 100 }, { off: true }, { block: true }]) {
    const { room, a, b } = crossing(options);
    if (options.off) consent(room, a, false, 2);
    if (options.block) room.say(a, { t: "block", u: b.attachment.userId });
    tick(room);
    assert.equal(impact(b).hit, null, JSON.stringify(options));
    assert.equal(b.of("campus-impact").length, 1);
  }
});

test("W04 delayed callbacks reconstruct a 550ms crossing but never bridge lost or impossible updates", () => {
  for (const [gap, shift, expected] of [[550, 6.6, true], [900, 10.8, false], [550, 8.5, false]]) {
    const { room, a, b } = pair();
    const sliding = { anim: "fly", mount: "sled", vz: 12 };
    // Each line, if connected, would cross the throw after 287 ms + the
    // 60 ms render delay. Only the first pair has a plausible time and speed.
    const begin = -33 - shift * 287 / gap;
    move(room, a, 6, begin, sliding);
    shoot(room, b, aim);
    room.clock.t += gap;
    move(room, a, 6, begin + shift, sliding);
    tick(room, 0);
    assert.equal(impact(b).hit, expected ? a.attachment.sid : null, "gap=" + gap + ", shift=" + shift);
  }
});

test("W04 without further updates prediction stops at both the distance and time caps", () => {
  for (const [z, vz, lag] of [[-36.44, 12, 0], [-34.2, 1.5, 500]]) {
    const { room, a, b } = pair();
    move(room, a, 6, z, { anim: "fly", mount: "sled", vz });
    room.clock.t += lag;
    shoot(room, b, aim);
    tick(room);
    assert.equal(impact(b).hit, null);
  }
});

test("W04 the real main-gate wall also protects a rider projected toward its near side", () => {
  const room = winter("AREA_MAIN_GATE"), a = room.join("target"), b = room.join("thrower");
  move(room, a, -14, -82.4, { anim: "fly", mount: "sled", vz: -13 });
  move(room, b, -14, -85, { yaw: 0 });
  consent(room, a, true);
  consent(room, b, true);
  shoot(room, b, { x: -14, y: .6, z: -79 });
  tick(room);
  assert.equal(impact(a).hit, null);
  assert.ok(Math.abs(impact(a).at.z + 82.96) < .2);
});

test("W04 real main-gate wall blocks a camera looking past it, including the shoulder-to-hand segment", () => {
  const room = winter("AREA_MAIN_GATE"), a = room.join("target"), b = room.join("thrower");
  move(room, a, -14, -79);
  move(room, b, -14, -85, { yaw: 0 });
  consent(room, a, true);
  consent(room, b, true);
  const target = { x: -14, y: .6, z: -79 };
  shoot(room, b, target);
  tick(room);
  assert.equal(impact(b).hit, null);
  assert.ok(Math.abs(impact(b).at.z + 82.96) < .2);
  move(room, b, -14, -83.14, { yaw: 75 });
  shoot(room, b, target, 3);
  const shot = b.of("campus-shot").at(-1);
  assert.equal(impact(a).now, shot.now);
  assert.equal(impact(a).hit, null);
  assert.ok(impact(a).at.z < shot.origin.z);
});

test("W04 real narrow Inkyung trunk stops a shot even when a timer callback runs late", () => {
  const room = winter("AREA_INKYUNG_STUDENT_CENTER"), a = room.join("target"), b = room.join("thrower");
  move(room, a, 144.6, 35.15);
  move(room, b, 138.6, 35.15);
  consent(room, a, true);
  consent(room, b, true);
  shoot(room, b, { x: 144.6, y: .6, z: 35.15 });
  tick(room, 2600);
  assert.equal(impact(a).hit, null);
  assert.ok(Math.abs(impact(a).at.x - 141.37) < .05);
});

test("W05 riding is not consent. Withdrawal, a new opt-in, block or a changed zone during flight prevent reaction", () => {
  for (const variant of ["never", "off", "rejoin", "blocked", "moved", "left"]) {
    const { room, a, b } = pair({ solo: variant === "never" });
    shoot(room, b, aim);
    tick(room, 100);
    if (variant === "off" || variant === "rejoin") consent(room, a, false, 2);
    if (variant === "rejoin") consent(room, a, true, 3);
    if (variant === "blocked") room.say(b, { t: "block", u: a.attachment.userId });
    if (variant === "moved") move(room, a, -14, -85);
    if (variant === "left") room.core.left(a);
    tick(room);
    assert.equal(impact(b).hit, null, variant);
    if (variant === "blocked" || variant === "left") assert.equal(impact(a), undefined);
  }
});

test("W05 blocks on either side hide shots and suppress hits, including viewer masking", () => {
  for (const blocks of [{ aBlocks: ["thrower"] }, { bBlocks: ["rider"] }]) {
    const { room, a, b } = pair(blocks);
    shoot(room, b, aim);
    tick(room);
    assert.equal(impact(b).hit, null);
    assert.equal(a.of("campus-shot").length, 0);
    assert.equal(impact(a), undefined);
  }
  const { room, a, b } = pair(), c = room.join("walker", { blocks: ["rider"] });
  shoot(room, b, aim);
  tick(room);
  assert.equal(impact(b).hit, a.attachment.sid);
  assert.equal(impact(c).hit, null);
});

test("W05 same account cannot hit itself, double the throw rate or get two hit notifications", () => {
  const { room, a, b } = pair();
  const tab = room.join("thrower"), twin = room.join("rider");
  move(room, tab, 1, -33);
  move(room, twin, 6, -33);
  consent(room, tab, true);
  consent(room, twin, true);
  shoot(room, b, aim);
  shoot(room, tab, aim);
  shoot(room, tab, aim, 3);
  tick(room);
  assert.equal(tab.of("campus-shot").length, 1);
  assert.equal(tab.of("winter-deny").length, 1);
  assert.equal(b.of("campus-shot").length, 0);
  assert.equal(impact(twin).hit, twin.attachment.sid);
  assert.equal(impact(a).hit, null);
  consent(room, a, false, 2);
  assert.equal(a.of("campus-join").at(-1).enabled, false);
});

test("W05 normal channel, mismatched zone, stale, missing and malformed positions cannot launch", () => {
  const normal = new TestRoom({ zone: "AREA_CENTRAL_LAWN" }), n = normal.join("walker");
  move(normal, n, 1, -33, { anim: "fly", mount: "sled" });
  assert.equal(n.attachment.pose, null);
  move(normal, n, 1, -33);
  consent(normal, n, true);
  shoot(normal, n, aim);
  assert.equal(n.of("campus-shot").length + n.of("campus-join").length, 0);
  const { room, b } = pair();
  const visitor = room.join("visitor");
  consent(room, visitor, true);
  move(room, visitor, -14, -85);
  consent(room, visitor, true, 2);
  assert.equal(visitor.of("campus-join").length, 0);
  room.clock.t += 8100;
  shoot(room, b, aim);
  move(room, b, 1, -33, { y: 800 });
  shoot(room, b, aim, 3);
  move(room, b, -14, -85);
  shoot(room, b, aim, 4);
  assert.equal(b.of("campus-shot").length, 0);
  assert.equal(b.of("winter-deny").length, 3);
});

test("W05 W06 invalid intent, old sequence, repeated throw and builder/rider attempts produce no extra launch", () => {
  const { room, a, b } = pair();
  const dir = { x: 1, y: 0, z: 0 };
  send(room, a, dir);
  for (const invalid of [null, {}, { ...dir, x: 2 }, { ...dir, x: "1" }, { ...dir, y: null }]) send(room, b, invalid);
  send(room, b, dir, 3, { sid: "forged", hit: "forged", origin: aim, score: 999 });
  send(room, b, dir, 4);
  send(room, b, dir, 5);
  tick(room);
  send(room, b, dir, 4);
  send(room, b, dir, 2);
  room.say(b, { t: "winter", op: "pack" });
  send(room, b, dir, 6);
  assert.equal(a.of("campus-shot").length, 1);
  assert.equal(b.of("campus-shot").length, 1);
  assert.equal(room.core.winter.objects.length, 1);
  consent(room, b, false, 7);
  assert.equal(b.of("campus-join").at(-1).enabled, false, "withdraw even after command budget");
});

test("W05 builders cannot launch while carrying and a second zone never supersedes this tab", () => {
  const { room, b } = pair();
  const elsewhere = winter("AREA_MAIN_GATE");
  const other = elsewhere.join("thrower");
  move(elsewhere, other, -14, -85);
  consent(elsewhere, other, true);
  room.say(b, { t: "winter", op: "pack" });
  shoot(room, b, aim);
  assert.equal(b.of("campus-shot").length, 0);
  room.say(b, { t: "winter", op: "drop" });
  shoot(room, b, aim, 3);
  tick(room);
  assert.ok(impact(b).hit);
  assert.equal(other.of("campus-shot").length, 0);
});

test("W06 remote snapshot, replacement connection, hibernation, no partial flight or former commands", () => {
  const { room, a, b } = pair();
  shoot(room, b, aim);
  const c = room.join("walker");
  assert.equal(c.of("welcome")[0].poses.find(p => p.sid === a.attachment.sid).p.mountExact, "sled");
  room.core.left(a);
  const next = room.join("rider");
  move(room, next, 6, -33);
  consent(room, a, true, 2);
  tick(room);
  assert.equal(impact(b).hit, null);
  assert.equal(impact(c), undefined);
  assert.equal(impact(next), undefined);
  room.wake();
  shoot(room, b, aim);
  assert.equal(b.of("campus-shot").length, 1);
  assert.equal(c.of("campus-shot").length, 0);
  assert.equal(room.core.campus.flights.size, 0);
});

test("W06 rehearsal blocks new participation, still permits withdrawal and cancels shots at end", () => {
  const { room, a, b } = pair({ rehearsal: { cutoff: 1000100, end: 1000200 } });
  tick(room, 110);
  consent(room, a, false, 2);
  consent(room, a, true, 3);
  assert.equal(a.of("campus-join").at(-1).enabled, false);
  assert.match(a.of("winter-deny").at(-1).reason, /마감/);
  shoot(room, b, aim);
  assert.equal(room.core.campus.flights.size, 1);
  tick(room, 100);
  assert.equal(room.core.campus.flights.size, 0);
  room.core.sweep();
  assert.equal(room.core.members.size, 0);
  assert.equal(impact(b), undefined);
});

test("W09 bounded flights share one timer, expire once and leave no loop", () => {
  const room = winter(), active = new Set();
  room.core.schedule = callback => { active.add(callback); return () => active.delete(callback); };
  const users = Array.from({ length: 17 }, (_, i) => room.join("walker" + i));
  for (const ws of users) {
    move(room, ws, 1, -33);
    consent(room, ws, true);
    send(room, ws, { x: 0, y: 1, z: 0 });
  }
  assert.equal(room.core.campus.flights.size, 16);
  assert.equal(users.at(-1).of("winter-deny").length, 1);
  assert.equal(active.size, 1);
  for (const ws of users) consent(room, ws, false, 3);
  room.clock.t += FLIGHT_MS;
  for (const callback of [...active]) { active.delete(callback); callback(); }
  assert.equal(active.size, 0);
  assert.equal(room.core.campus.flights.size, 0);
  assert.equal(users[0].of("campus-impact").length, 16);
});

test("W06 cooldown survives a replaced sender and the old socket cannot finish a hit", () => {
  const { room, a, b } = pair();
  shoot(room, b, aim);
  room.core.left(b);
  const next = room.join("thrower");
  move(room, next, 1, -33);
  consent(room, next, true);
  shoot(room, next, aim);
  tick(room);
  assert.equal(next.of("campus-shot").length, 0);
  assert.equal(a.of("campus-impact").length, 1);
  assert.equal(impact(a).hit, null);
  shoot(room, next, aim, 3);
  tick(room);
  assert.equal(impact(next).hit, a.attachment.sid);
});

test("W09 sustained play gives two events per throw, no per-frame messages, denials or leaked shots", () => {
  const { room, b } = pair();
  const c = room.join("walker");
  for (let i = 0; i < 20; i++) {
    if (i % 4 === 0) move(room, b, 1, -33);
    shoot(room, b, { x: 3, y: 0, z: -33 }, i + 2);
    for (let step = 0; step < 22; step++) tick(room, 40);
    assert.equal(room.core.campus.flights.size, 0);
  }
  assert.equal(b.of("winter-deny").length, 0);
  assert.equal(c.sent.filter(m => m.t.startsWith("campus-")).length, 40);
  assert.equal(new Set(c.of("campus-impact").map(m => m.id)).size, 20);
});

// Actual campus coordinates, not artificial obstacles. Same-view participants
// should see a hit. The other layout still protects someone behind its cover.
const freePlayCases = [
  ["anime", "AREA_MAIN_GATE", -6.09, -84.61, -2.09, -84.61, 250],
  ["anime", "AREA_INKYUNG_STUDENT_CENTER", 125.85, 36.95, 125.85, 40.95, 250],
  ["anime", "AREA_JUNGSEOK_WOONAM", -17.56, -3.27, -17.56, .73, 250],
  ["anime", "AREA_MAIN_HALL", 88.61, -9.57, 92.61, -9.57, 250],
  ["today", "AREA_BUILDING_5_WEST", 24.05, 53.05, 31.05, 53.05, 470],
  ["today", "AREA_LAWSCHOOL", -75.81, -100.95, -75.81, -93.95, 470],
  ["today", "AREA_BACK_MARKET_67", 95.28, 148.88, 102.28, 148.88, 470],
  ["today", "AREA_SPORTS", -67.38, 17.61, -63.38, 17.61, 250]
];
for (const [look, zone, x, z, tx, tz, duration] of freePlayCases) {
  test('W04 current cover, protected mixed target and neutral spectator: ' + zone, async () => {
    const { raisedWalk } = await import('../../src/anime-canal/solids.js');
    const raised = raisedWalk({feet:()=>-Infinity});
    const other = look === "today" ? "anime" : "today";
    const height = (view,x,z) => (view === "anime" ? raised(x,z) : null) ?? ownGroundHeight(x,z);
    for (const targetLook of [look, other]) {
      const room = winter(zone), b = room.join("thrower"), a = room.join("target"), c = room.join("observer");
      for (const [socket, view, px, pz] of [[b,look,x,z],[a,targetLook,tx,tz],[c,other,x,z]]) {
        move(room, socket, px, pz, {yaw:Math.atan2(tx-x,tz-z)*180/Math.PI, y:PLAYER_ORIGIN_Y+height(view,px,pz)});
        room.say(socket, {t:"winter", op:"campus-join", seq:1, enabled:true, look:view});
        assert.equal(socket.of("campus-join").at(-1)?.look, view);
      }
      consent(room,c,false,2);
      shoot(room,b,{x:tx,y:height(look,tx,tz)+.5,z:tz});
      for (let ms=0;ms<FLIGHT_MS;ms+=40) tick(room,40);
      const result = impact(b);
      assert.equal(result.hit, targetLook === look ? a.attachment.sid : null);
      const elapsed = result.now - b.of("campus-shot")[0].now;
      if (targetLook === look) assert.ok(Math.abs(duration-elapsed) <= 1);
      else assert.ok(elapsed >= duration);
      for (const socket of [a,b,c]) assert.deepEqual(socket.of("campus-impact"),[result]);
    }
  });
}

test("W04 no arbitrary geometry or mid-shot layout override", () => {
  const { room, b } = pair();
  room.say(b,{t:"winter",op:"campus-join",enabled:true,seq:2,look:"custom"});
  send(room,b,{x:1,y:0,z:0},3,{look:"today"});
  assert.equal(b.of("winter-deny").length,2);
  assert.equal(b.of("campus-shot").length,0);
});
