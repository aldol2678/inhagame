import assert from "node:assert/strict";
import test from "node:test";
import { COURSE } from "../../src/winter/course.js";
import { advanceRace } from "../src/sled-race.js";
import { MATCH_LIMITS } from "../src/winter-match.js";
import { TestRoom, pose } from "./support.mjs";

function race() {
  const room = new TestRoom({ winter: true });
  const a = room.join("a"), b = room.join("b");
  const act = (ws, op, extra = {}) => room.say(ws, { t: "winter", op, ...extra });
  const state = (ws = a) => ws.of("match").at(-1);
  const tick = (ms, ws) => {
    room.clock.t += ms;
    room.core.match.tick();
    return state(ws);
  };
  const drive = (ws, z = 1) => {
    const p = state(ws).players.find(p => p.sid === ws.attachment.sid);
    const target = COURSE.gates[p.checkpoint]?.x ?? 0;
    const x = Math.min(1, Math.max(-1, 1.3 * (target - p.x) - 0.4 * p.vx));
    act(ws, "move", { x, z });
  };
  for (const ws of [a, b]) act(ws, "join", { mode: "sled" });
  act(a, "start");
  assert.equal(tick(MATCH_LIMITS.countdown).phase, "playing");
  return { room, a, b, state, tick, drive, act };
}

test("downhill drive, throttle and brake; ice keeps sliding after the same steering release", () => {
  const { a, b, tick, act } = race();
  act(a, "move", { x: 0, z: 1 });
  const [fast, slow] = tick(300).players;
  assert.ok(fast.vz > slow.vz && slow.vz > 0);
  act(a, "move", { x: 0, z: -1 });
  assert.equal(tick(300).players[0].vz, 0);
  act(b, "throw");
  assert.match(b.of("winter-deny").at(-1).reason, /눈싸움/);
  const coast = z => {
    const checkpoint = COURSE.gates.filter(gate => z > gate.z).length;
    const p = { x: 0, z, vx: 4, vz: 3, checkpoint, finishMs: null };
    advanceRace({ players: [p], until: 1000, startedAt: 0 }, 0, 500);
    return p;
  };
  const snow = coast(9);
  for (const ice of [coast(20), coast(49)]) {
    assert.ok(ice.vx > snow.vx && ice.x > snow.x && ice.vz > snow.vz);
  }
});

test("center line misses the first gate, claimed finishes and campus pose cannot bypass it, steering recovers", () => {
  const { room, a, act, drive, tick } = race();
  room.say(a, { t: "pose", p: pose(1, -2, COURSE.finish) });
  act(a, "move", { x: 0, z: 1, checkpoint: 3, finishMs: 1, rank: 1 });
  const p = tick(12_000).players[0];
  assert.equal(p.vz, 0);
  assert.ok(p.z < 16 && p.z > 15.9);
  assert.deepEqual([p.checkpoint, p.finishMs, p.rank], [0, null, null]);
  const gates = new Set([p.checkpoint]);
  for (let i = 0; i < 70; i++) {
    drive(a);
    const next = tick(170).players[0];
    assert.ok(Math.abs(next.x) <= COURSE.halfWidth && next.vz <= 11);
    gates.add(next.checkpoint);
    if (next.rank) break;
  }
  assert.deepEqual([...gates], [0, 1, 2, 3]);
});

test("finish time and rank come from ordered crossings; leaving after finishing preserves the winner", () => {
  const { a, b, act, state, drive, tick } = race();
  let left = false;
  for (let i = 0; i < 120 && state().phase === "playing"; i++) {
    if (!left) drive(a);
    drive(b, 0);
    const game = tick(170);
    if (game.players[0].rank && !left) {
      assert.equal(game.phase, "playing");
      act(a, "leave");
      left = true;
    }
  }
  const { players: [first, second], phase, result } = state(b);
  assert.equal(phase, "result");
  assert.ok(first.finishMs > 6000 && first.finishMs < second.finishMs);
  assert.deepEqual([first.rank, second.rank], [1, 2]);
  assert.match(result, /1위 a/);
});

test("simultaneous finish shares first place, no finishers time out, last finisher has 12 seconds", () => {
  const tied = race();
  for (let i = 0; i < 80 && tied.state().phase === "playing"; i++) {
    // Identical button inputs from distinct starting lanes create identical forward speeds.
    const p = tied.state().players[0];
    const x = Math.min(1, Math.max(-1, 1.3 * ((COURSE.gates[p.checkpoint]?.x ?? 0) - p.x) - 0.4 * p.vx));
    for (const ws of [tied.a, tied.b]) tied.act(ws, "move", { x, z: 1 });
    tied.tick(170);
  }
  assert.match(tied.state().result, /공동 1위/);
  assert.deepEqual(tied.state().players.map(p => p.rank), [1, 1]);
  const stalled = race();
  assert.match(stalled.tick(MATCH_LIMITS.playing).result, /완주자 없이/);
  const single = race();
  const start = single.state().now;
  for (let i = 0; i < 80 && !single.state().players[0].rank; i++) {
    single.drive(single.a);
    single.tick(170);
  }
  const game = single.state();
  assert.equal(game.until, start + game.players[0].finishMs + 12_000);
  assert.equal(single.tick(game.until - game.now).phase, "result");
  assert.equal(single.state().players[1].rank, null);
  assert.equal(single.tick(MATCH_LIMITS.result).phase, "idle");
});

test("disconnect freezes a run, explicit rejoin keeps progress and the original clock, expiry forfeits", () => {
  const { room, a, b, act, tick, state } = race();
  act(b, "move", { x: -1, z: 0 });
  const before = tick(4500);
  assert.equal(before.players[1].checkpoint, 1);
  room.core.left(b);
  const back = room.join("b");
  assert.equal(tick(2000).players[1].z, before.players[1].z);
  act(back, "join", { mode: "sled" });
  assert.equal(state().players[1].sid, back.attachment.sid);
  assert.equal(state().until, before.until);
  assert.ok(tick(500).players[1].z > before.players[1].z);
  room.core.left(back);
  assert.equal(tick(MATCH_LIMITS.grace).players.length, 1);
  act(a, "leave");
  assert.equal(state().phase, "idle");
  act(a, "join", { mode: "sled" });
  const [fresh] = state().players;
  assert.deepEqual([fresh.z, fresh.vz, fresh.checkpoint, fresh.rank], [0, 0, 0, null]);
});
