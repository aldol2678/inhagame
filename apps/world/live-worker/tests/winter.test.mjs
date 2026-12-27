import test from "node:test";
import assert from "node:assert/strict";
import { WINTER_LIMITS as limits } from "../src/winter-room.js";
import { encodeAction } from "../../src/network/protocol.js";
import { TestRoom, pose } from "./support.mjs";

const winter = () => new TestRoom({ winter: true });
const state = ws => ws.of("winter").at(-1).objects;
const act = (room, ws, op, extra = {}) => room.say(ws, { t: "winter", op, ...extra });
const move = (room, ws, seq, x, z, extra = {}) =>
  room.say(ws, { t: "pose", p: { ...pose(seq, x, z), y: 1.15, ...extra } });

test("only winter joins receive sculptures, with server ids and placement on foot", () => {
  const normal = new TestRoom(), n = normal.join("walker");
  normal.place(n);
  act(normal, n, "pack", { winter: true });
  assert.equal(n.of("winter").length + n.of("winter-deny").length, 0);
  const room = winter(), a = room.join("private-user");
  assert.deepEqual(a.sent.map(m => m.t), ["welcome", "winter", "festival", "album"]);
  act(room, a, "pack");
  assert.ok(a.of("winter-deny")[0].reason);
  move(room, a, 1, 2, 3, { anim: "fly", mount: "bike" });
  act(room, a, "pack");
  assert.deepEqual(state(a), []);
  move(room, a, 2, 2, 3, { yaw: 90 });
  act(room, a, "pack", { id: "fake", radius: 20, x: 8, style: "berry", holder: "fake" });
  const ball = state(a)[0];
  assert.notEqual(ball.id, "fake");
  assert.deepEqual(ball, {
    id: ball.id, kind: "ball", x: 2.75, y: 0, z: 3, yaw: 90, radius: limits.minRadius,
    holder: a.attachment.sid, mode: "carry", style: null, expiresAt: room.clock.t + limits.ballMs
  });
  assert.doesNotMatch(JSON.stringify(a.of("winter")), /private-user/);
});

test("rolling grows by bounded displacement, carrying and turning do not, interrupted holds drop", () => {
  const room = winter(), a = room.join("author"), b = room.join("viewer");
  move(room, a, 1, 0, 0);
  act(room, a, "pack");
  const { id } = state(b)[0];
  room.clock.t += 500;
  move(room, a, 2, 2, 0);
  act(room, a, "roll");
  move(room, a, 3, 2, 0, { yaw: 90, vx: 400 });
  assert.equal(state(a)[0].radius, limits.minRadius);
  room.clock.t += 500;
  move(room, a, 4, 6, 0);
  const radius = state(a)[0].radius;
  assert.ok(radius > limits.minRadius && radius < limits.maxRadius);
  move(room, a, 2, 0, 0);
  assert.equal(state(a)[0].x, 6);
  room.wake();
  for (let i = 1; i <= 4; ++i) {
    room.clock.t += 500;
    move(room, a, 4 + i, 6 + 5 * i, 0);
  }
  assert.equal(state(b)[0].radius, limits.maxRadius);
  act(room, a, "carry");
  assert.equal(state(a)[0].mode, "carry");
  move(room, a, 9, 26, 0, { anim: "fly", mount: "bike" });
  assert.equal(state(b)[0].holder, null);
  move(room, a, 10, 26, 0);
  act(room, a, "take", { id });
  room.say(a, { t: "act", p: encodeAction(1, "teleport", { x: 77, y: 1.15, z: 0, yaw: 90, poseSeq: 11 }) });
  assert.equal(state(b)[0].holder, null);
  assert.equal(state(b)[0].x, 26);
  move(room, a, 11, 26, 0);
  act(room, a, "take", { id });
  move(room, a, 12, 80, 0);
  assert.equal(state(b)[0].x, 26);
  assert.equal(state(b)[0].holder, null);
});

test("a single holder wins, another player can stack and decorate only nearby", () => {
  const room = winter(), a = room.join("a"), b = room.join("b"), c = room.join("c");
  room.place(a, b, c);
  act(room, a, "pack");
  const { id } = state(a)[0];
  act(room, a, "drop");
  act(room, b, "take", { id });
  act(room, c, "take", { id });
  assert.equal(c.of("winter-deny").length, 1);
  assert.equal(state(a)[0].holder, b.attachment.sid);
  act(room, b, "drop");
  act(room, c, "pack");
  act(room, c, "stack", { id: state(a)[1].id });
  assert.equal(state(a).length, 2);
  move(room, c, 2, 5, 0);
  act(room, c, "stack", { id });
  assert.equal(state(a).length, 2);
  move(room, c, 3, 0, 0);
  act(room, c, "stack", { id });
  assert.deepEqual(state(a).map(o => [o.kind, o.id, o.holder, o.style]), [["snowman", id, null, null]]);
  move(room, b, 2, 8, 0);
  act(room, b, "decorate", { id, style: "sky" });
  act(room, a, "decorate", { id, style: ["pine"] });
  assert.equal(state(b)[0].style, null);
  for (const style of ["berry", "pine", "sky"]) {
    act(room, a, "decorate", { id, style });
    assert.equal(state(c)[0].style, style);
  }
  room.core.left(a);
  room.core.left(b);
  room.core.left(c);
  room.wake();
  const late = room.join("b");
  assert.deepEqual(state(late), state(c));
  room.core.left(late);
  room.wake();
  room.clock.t += limits.snowmanMs;
  room.core.sweep({ alarm: true });
  assert.equal(room.core.alarmDelay, null);
  room.wake();
  assert.deepEqual(state(room.join("late")), []);
});

test("tabs share limits, leaving or losing the socket frees its grip, expired balls cannot be taken", () => {
  const room = winter(), a = room.join("a"), tab = room.join("a");
  room.place(a, tab);
  act(room, a, "pack");
  act(room, tab, "pack");
  assert.equal(tab.of("winter-deny").length, 1);
  assert.deepEqual(state(tab), state(a));
  const { id } = state(a)[0];
  room.core.left(a);
  assert.equal(state(tab)[0].holder, null);
  act(room, tab, "take", { id });
  assert.equal(state(tab)[0].holder, tab.attachment.sid);
  tab.close(1006);
  room.wake();
  const rejoin = room.join("a");
  assert.equal(state(rejoin)[0].holder, null);
  room.clock.t += limits.ballMs + 1;
  rejoin.pingAt = room.clock.t;
  room.place(rejoin);
  act(room, rejoin, "take", { id });
  assert.equal(rejoin.of("winter-deny").length, 1);
  assert.deepEqual(state(rejoin), []);
});

test("object, author and command caps hold after reconnect and across tabs", () => {
  const room = winter(), a = room.join("a");
  room.place(a);
  for (let i = 0; i < 13; i++) act(room, a, "unknown");
  assert.match(a.of("winter-deny").at(-1).reason, /잠시/);
  for (let i = 0; i < limits.objects; i += limits.perAuthor) {
    const maker = room.join("maker" + i);
    room.place(maker);
    for (let j = 0; j < limits.perAuthor; ++j) {
      room.clock.t += 1000;
      act(room, maker, "pack");
      act(room, maker, "drop");
    }
    room.core.left(maker);
    room.wake();
    const tab = room.join("maker" + i);
    room.place(tab);
    act(room, tab, "pack");
    assert.equal(tab.of("winter-deny").length, 1);
  }
  assert.equal(state(a).length, limits.objects);
  act(room, a, "pack");
  assert.match(a.of("winter-deny").at(-1).reason, /가득/);
});
