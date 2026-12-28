import assert from "node:assert/strict";
import test from "node:test";
import { MATCH_LIMITS } from "../src/winter-match.js";
import { TestRoom, pose } from "./support.mjs";

const setup = () => {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b");
  const act = (ws, op, options = {}) => room.say(ws, { t: "winter", op, ...options });
  const state = (ws = a) => ws.of("match").at(-1);
  const tick = ms => {
    room.clock.t += ms;
    room.core.match.tick();
    return state();
  };
  const start = (players = [a, b], mode = "solo") => {
    for (const ws of players) act(ws, "join", { mode });
    act(b, "start");
    assert.equal(state().phase, "countdown");
    tick(MATCH_LIMITS.countdown);
    assert.equal(state().phase, "playing");
  };
  return { room, a, b, act, tick, start, state };
};

test("arena requires winter and consent, refuses builders and spectators, ignores pose and claimed scores", () => {
  const normal = new TestRoom(), visitor = normal.join("visitor");
  normal.say(visitor, { t: "winter", op: "join", mode: "solo" });
  assert.equal(visitor.of("match").length, 0);
  const { room, a, b, act, state, start, tick } = setup();
  room.place(a, b);
  act(a, "pack");
  act(a, "join", { mode: "solo" });
  assert.match(a.of("winter-deny").at(-1).reason, /내려/);
  act(a, "drop");
  start();
  act(a, "pack");
  assert.match(a.of("winter-deny").at(-1).reason, /경기/);
  const c = room.join("watcher");
  assert.deepEqual(state(c), state());
  for (const op of ["join", "start", "move", "throw"]) act(c, op, { mode: "solo", x: 1, z: 0 });
  assert.equal(c.of("winter-deny").length, 4);
  const initial = state().players;
  room.say(a, { t: "pose", p: pose(2, 800, 970) });
  act(a, "move", { x: 999, z: 0, score: 55 });
  act(b, "move", { x: "1", z: 1 });
  assert.deepEqual(tick(100).players, initial);
  assert.equal(a.of("winter").at(-1).objects.length, 1);
  assert.equal(state().players.length, 2);
  assert.doesNotMatch(JSON.stringify(state()), /userId|watcher|input/);
});

test("movement normalizes diagonals, expires without input, obeys arena bounds and cannot be forced by packet rate", () => {
  const { a, act, tick, start, state } = setup();
  start();
  const p = state().players[0];
  for (let i = 0; i < 6; i++) act(a, "move", { x: 1, z: 1, dt: 100 });
  const moved = tick(100).players[0];
  assert.ok(Math.abs(Math.hypot(p.x - moved.x, p.z - moved.z) - 0.48) < 0.001);
  const stopped = tick(800).players[0];
  assert.deepEqual(stopped, tick(1000).players[0]);
  for (let i = 0; i < 30; i++) {
    act(a, "move", { x: -1, z: 1 });
    tick(170);
  }
  assert.equal(state().players[0].x, -6);
  assert.equal(state().players[0].z, 5);
  assert.equal(a.of("winter-deny").length, 0);
});

test("automatic aim follows a parabola, permits dodging, and scores a first-to-five finish with cooldown", () => {
  const { a, b, act, tick, start, state } = setup();
  start();
  act(a, "throw", { x: 20, y: 0, score: 8 });
  act(a, "throw");
  assert.equal(state().shots.length, 1);
  assert.match(a.of("winter-deny").at(-1).reason, /눈덩이/);
  act(b, "move", { x: 0, z: 1 });
  assert.ok(tick(300).shots[0].y > 1.2);
  assert.equal(tick(700).players[0].score, 0);
  for (let i = 1; i <= 5; i++) {
    act(a, "throw");
    const update = tick(900);
    assert.equal(update.players[0].score, i);
    assert.ok(update.players[1].hitUntil > update.now);
    assert.equal(update.shots.length, 0);
    assert.deepEqual(state(a), state(b));
  }
  assert.equal(state().phase, "result");
  assert.match(state().result, /a 승리 · 5점/);
  assert.equal(tick(MATCH_LIMITS.result).phase, "idle");
});

test("balanced teams, no friendly fire, hit protection on simultaneous attacks and a timed team result", () => {
  const { room, a, b, act, tick, start, state } = setup();
  const c = room.join("c");
  start([a, b, c], "team");
  assert.deepEqual(state().players.map(p => p.team), ["red", "blue", "red"]);
  act(a, "throw");
  act(c, "throw");
  assert.deepEqual(tick(1000).teamScores, { red: 1, blue: 0 });
  assert.equal(state().players.filter(p => p.hitUntil).length, 1);
  assert.ok(state().players[1].hitUntil > 0);
  assert.match(tick(MATCH_LIMITS.playing - 1000).result, /빨강 팀 승리/);
});

test("duplicate account, changing mode, capacity and lobby timeout; leave is never throttled", () => {
  const { room, a, b, act, tick, state } = setup();
  const tab = room.join("a");
  const join = ws => act(ws, "join", { mode: "team" });
  join(a);
  act(a, "start");
  assert.equal(state().phase, "waiting");
  join(tab);
  act(b, "join", { mode: "solo" });
  assert.equal(state().players.length, 1);
  for (let i = 1; i <= MATCH_LIMITS.players; i++) join(room.join("peer" + i));
  assert.equal(state().players.length, MATCH_LIMITS.players);
  for (let i = 0; i < 13; i++) join(a);
  act(a, "leave");
  assert.equal(state().players.length, MATCH_LIMITS.players - 1);
  assert.equal(tick(MATCH_LIMITS.waiting).phase, "idle");
});

test("disconnected players cannot be hit, must rejoin explicitly, and forfeit after grace", () => {
  const { room, a, b, act, tick, start, state } = setup();
  start();
  room.core.left(b);
  act(a, "throw");
  assert.equal(state().shots.length, 0);
  const back = room.join("b");
  assert.ok(state(back).players[1].offlineUntil);
  act(back, "throw");
  assert.equal(back.of("winter-deny").length, 1);
  act(back, "join", { mode: "solo" });
  assert.equal(state().players[1].sid, back.attachment.sid);
  assert.equal(state().players[1].offlineUntil, 0);
  room.core.left(back);
  assert.equal(tick(MATCH_LIMITS.grace - 1).phase, "playing");
  assert.equal(tick(1).phase, "result");
  assert.match(state().result, /a 승리/);
  room.core.closeAll(4503);
  assert.equal(state().phase, "idle");
});

test("countdown cancellation, a timed draw and automatic timer cleanup when the last player leaves", () => {
  const { room, a, b, act, tick, state } = setup();
  const timers = new Set();
  room.core.match.schedule = callback => {
    timers.add(callback);
    return () => timers.delete(callback);
  };
  act(a, "join", { mode: "solo" });
  act(b, "join", { mode: "solo" });
  act(a, "start");
  assert.equal(timers.size, 1);
  act(b, "leave");
  assert.equal(state().phase, "waiting");
  act(b, "join", { mode: "solo" });
  act(a, "start");
  tick(MATCH_LIMITS.countdown);
  assert.match(tick(MATCH_LIMITS.playing).result, /무승부/);
  tick(MATCH_LIMITS.result);
  assert.equal(timers.size, 0);
  act(b, "join", { mode: "solo" });
  assert.equal(timers.size, 1);
  act(b, "leave");
  assert.equal(timers.size, 0);
  assert.equal(state().phase, "idle");
});
