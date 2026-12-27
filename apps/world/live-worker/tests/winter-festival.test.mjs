import assert from "node:assert/strict";
import test from "node:test";
import { FESTIVAL_LIMITS as limits } from "../src/winter-festival.js";
import { TestRoom, pose } from "./support.mjs";

const act = (room, ws, op, extra = {}) => room.say(ws, { t: "winter", op, ...extra });
const festival = ws => ws.of("festival").at(-1);
const album = ws => ws.of("album").at(-1);
const objects = ws => ws.of("winter").at(-1).objects;
const donate = (room, ws) => {
  act(room, ws, "pack");
  act(room, ws, "donate");
};
const approach = (room, ws, crystal) => {
  const seq = (ws.attachment.pose?.seq ?? 0) + 1;
  room.say(ws, { t: "pose", p: pose(seq, crystal.x, crystal.z) });
};
const collect = (room, ws) => {
  for (const crystal of festival(ws).crystals) {
    approach(room, ws, crystal);
    act(room, ws, "collect", { id: crystal.id, kind: 12 });
  }
};

test("only a winter carrier can donate a live ball, contributors are private and two accounts complete the giant", () => {
  const normal = new TestRoom(), n = normal.join("a");
  normal.place(n);
  donate(normal, n);
  assert.equal(n.of("festival").length + n.of("album").length, 0);
  const room = new TestRoom({ winter: true });
  const a = room.join("secret-author"), b = room.join("second");
  room.place(a, b);
  act(room, a, "pack");
  const [first] = objects(a);
  act(room, b, "donate", { id: first.id, holder: a.attachment.sid });
  assert.equal(festival(b).giant, null);
  act(room, a, "donate", { x: 100, count: 6 });
  act(room, a, "donate");
  assert.equal(objects(a).length, 0);
  assert.equal(album(a).donations, 1);
  const giant = festival(a).giant;
  assert.deepEqual([giant.x, giant.y, giant.z], [first.x, first.y, first.z]);
  assert.equal(giant.expiresAt, room.clock.t + limits.construction);
  room.clock.t += 6000;
  for (let i = 0; i < 4; i++) donate(room, a);
  const tab = room.join("secret-author");
  room.place(tab);
  donate(room, tab);
  assert.equal(objects(a).length, 1, "denied donation keeps the ball");
  assert.equal(album(tab).donations, 5);
  assert.equal(festival(a).giant.count, 5);
  donate(room, b);
  assert.equal(festival(tab).giant.count, 6);
  assert.equal(festival(tab).giant.contributors, 2);
  assert.equal(festival(tab).giant.expiresAt, room.clock.t + limits.display);
  assert.doesNotMatch(JSON.stringify(festival(b)), /secret-author|second|donors/);
  act(room, tab, "donate");
  assert.equal(objects(b).length, 1);
  assert.equal(album(b).donations, 1);
});

test("server-issued waves are time-limited, non-exclusive, one collection per account across tabs", () => {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b");
  room.place(a);
  donate(room, a);
  const late = room.join("a");
  const first = festival(a).crystals;
  assert.deepEqual(festival(late).crystals, first);
  assert.deepEqual(first.map(c => c.kind), [0, 1, 2]);
  collect(room, a);
  assert.deepEqual(album(a), album(late));
  assert.deepEqual(album(b).kinds, []);
  act(room, late, "collect", { id: first[0].id });
  assert.match(late.of("winter-deny").at(-1).reason, /이미/);
  approach(room, b, first[0]);
  act(room, b, "collect", { id: first[0].id, userId: "a" });
  assert.deepEqual(album(b).kinds, [0]);
  room.clock.t = first[0].expiresAt;
  act(room, late, "collect", { id: first[1].id });
  assert.match(late.of("winter-deny").at(-1).reason, /새로/);
  assert.deepEqual(album(a).collected, []);
  assert.deepEqual(festival(a).crystals.map(c => c.kind), [3, 4, 5]);
  collect(room, late);
  assert.deepEqual(album(a).kinds, [0, 1, 2, 3, 4, 5]);
  assert.equal(album(a).collected.length, 3);
  room.clock.t += limits.wave;
  room.core.sweep();
  collect(room, a);
  assert.equal(album(a).kinds.length, 6);
  assert.ok(!first.some(c => album(a).collected.includes(c.id)));
});

test("the claim requires both missions, survives teardown, and is checked again when decorating", () => {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b");
  room.place(a, b);
  donate(room, a);
  act(room, a, "claim", { kinds: [0, 1, 2, 3, 4, 5], claimed: true });
  assert.equal(album(a).claimed, false);
  collect(room, a);
  collect(room, b);
  room.clock.t += limits.wave;
  room.core.sweep();
  collect(room, a);
  collect(room, b);
  act(room, b, "claim", { donations: 1 });
  assert.equal(album(b).claimed, false);
  act(room, a, "claim");
  assert.equal(album(a).claimed, true);
  act(room, a, "claim");
  assert.match(a.of("winter-deny").at(-1).reason, /이미/);
  room.core.left(a);
  room.core.left(b);
  room.wake();
  room.clock.t += limits.construction;
  room.core.sweep({ alarm: true });
  assert.equal(room.core.alarmDelay, null);
  room.wake();
  const back = room.join("a"), other = room.join("b");
  assert.equal(album(back).claimed, true);
  assert.equal(festival(back).giant, null);
  assert.deepEqual(album(back).collected, []);
  room.place(back, other);
  act(room, other, "pack");
  const [{ id }] = objects(other);
  act(room, other, "drop");
  act(room, other, "pack");
  act(room, other, "stack", { id });
  act(room, other, "decorate", { id, style: "aurora", claimed: true });
  assert.equal(objects(back)[0].style, null);
  act(room, back, "decorate", { id, style: "aurora" });
  assert.equal(objects(other)[0].style, "aurora");
});

test("the empty room keeps an expiry alarm, stops wave timers, restores a live giant and expires the completed work", () => {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b");
  const timers = new Set();
  room.core.festival.schedule = cb => {
    timers.add(cb);
    return () => timers.delete(cb);
  };
  room.place(a, b);
  for (let i = 0; i < 3; i++) {
    donate(room, a);
    donate(room, b);
  }
  assert.equal(timers.size, 1);
  const { expiresAt } = festival(b).giant;
  room.core.left(a);
  room.core.left(b);
  assert.equal(timers.size, 0);
  assert.equal(room.core.alarmDelay, limits.display);
  room.wake();
  room.clock.t += limits.wave;
  room.core.sweep({ alarm: true });
  assert.equal(room.core.alarmDelay, limits.display - limits.wave);
  const c = room.join("c");
  assert.equal(festival(c).giant.count, 6);
  assert.deepEqual(festival(c).crystals.map(o => o.kind), [3, 4, 5]);
  room.core.left(c);
  room.wake();
  room.clock.t = expiresAt;
  room.core.sweep({ alarm: true });
  assert.equal(room.core.alarmDelay, null);
  assert.equal(festival(room.join("c")).giant, null);
});

test("the album cap never evicts earned progress or consumes a new donor's ball", () => {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b");
  room.place(a, b);
  donate(room, a);
  room.winterStore.put("winter:album-count:v1", limits.albums);
  donate(room, b);
  assert.match(b.of("winter-deny").at(-1).reason, /마감/);
  assert.equal(objects(b)[0].holder, b.attachment.sid);
  assert.equal(album(b).donations, 0);
  collect(room, a);
  assert.equal(album(a).kinds.length, 3);
});

test("distant picks and forged command coordinates fail, later waves relocate", () => {
  const room = new TestRoom({ winter: true }), a = room.join("a"), b = room.join("b");
  room.place(a);
  donate(room, a);
  const original = festival(b).crystals[0];
  for (const ws of [a, b]) {
    act(room, ws, "collect", { ...original });
    assert.deepEqual(album(ws).kinds, []);
    assert.match(ws.of("winter-deny").at(-1).reason, /가까이/);
  }
  approach(room, b, original);
  act(room, b, "collect", { id: original.id });
  assert.deepEqual(album(b).kinds, [0]);
  room.clock.t += 2 * limits.wave;
  room.core.sweep();
  assert.notEqual(original.x, festival(b).crystals[0].x);
  act(room, a, "collect", { id: original.id });
  assert.match(a.of("winter-deny").at(-1).reason, /새로/);
});

test("completion honours offline donors once and rejects an unearned hat after wake", () => {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b"), c = room.join("c");
  room.place(a, b, c);
  donate(room, a);
  collect(room, a);
  assert.equal(album(a).starlight, false);
  room.core.left(a);
  for (let n = 0; n < 5; n++) donate(room, b);
  assert.equal(album(b).starlight, true);
  assert.equal(album(b).donations, 5);
  assert.equal(album(c).starlight, false);
  assert.equal(room.core.festival.albums.has("a"), false);
  room.wake();
  const back = room.join("a");
  room.place(back);
  assert.equal(album(back).starlight, true);
  assert.equal(album(back).donations, 1);
  assert.deepEqual(album(back).kinds, [0, 1, 2]);
  assert.equal(room.winterStore.get("winter:album-count:v1"), 2);
  act(room, c, "pack");
  const [{ id }] = objects(c);
  act(room, c, "drop");
  act(room, c, "pack");
  act(room, c, "stack", { id });
  act(room, c, "decorate", { id, style: "starlight", starlight: true });
  assert.equal(objects(c)[0].style, null);
  act(room, back, "decorate", { id, style: "starlight" });
  assert.equal(objects(c)[0].style, "starlight");
});
