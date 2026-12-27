import assert from "node:assert/strict";
import test from "node:test";
import { CloseCode } from "../../src/network/live-wire.js";
import { winterSchedule, winterPhase, winterNotice } from "../../src/winter/rehearsal.js";
import { TestRoom } from "./support.mjs";

const rehearsal = winterSchedule("1001000,1010000,1020000");
const act = (room, ws, op) => room.say(ws, { t: "winter", op, mode: "solo" });
const pack = (room, ws) => { act(room, ws, "pack"); act(room, ws, "donate"); };

test("default is always open, the announcement names the end and return path", () => {
  for (const value of [undefined, "", "0,0,0", "1,3,2", "1,2,2", "1,2,3,4", "1,2,99999999999999999"]) {
    assert.equal(winterSchedule(value), null);
    assert.equal(winterPhase(winterSchedule(value), 99999999), "open");
  }
  const { announce, cutoff, end } = rehearsal;
  assert.deepEqual([announce - 1, announce, cutoff, end].map(t => winterPhase(rehearsal, t)),
    ["open", "notice", "closed", "ended"]);
  assert.match(winterNotice(rehearsal, "notice"), /종료\(KST\)[\s\S]*일반 채널/);
  assert.match(winterNotice(rehearsal, "closed"), /신규 입장 마감/);
});

test("cutoff cancels waiting, refuses new matches and reconnects, with normal rooms unaffected", () => {
  const room = new TestRoom({ winter: true, rehearsal });
  const a = room.join("a"), b = room.join("b");
  act(room, a, "join");
  act(room, b, "join");
  room.clock.t = rehearsal.cutoff;
  act(room, b, "start");
  assert.equal(room.core.match.phase, "idle");
  act(room, a, "join");
  assert.match(a.of("winter-deny").at(-1).reason, /마감/);
  assert.equal(room.join("a").closed, CloseCode.WINTER_CLOSED);
  const normal = new TestRoom({ clock: room.clock, rehearsal });
  const n = normal.join("a");
  room.clock.t = rehearsal.end;
  room.core.sweep({ alarm: true });
  normal.core.sweep({ alarm: true });
  assert.equal(a.closed, CloseCode.WINTER_CLOSED);
  assert.equal(n.closed, null);
  assert.equal(normal.join("b").closed, null);
});

test("allow play through cutoff, no result from late ticks, inputs or double exits at end", () => {
  const room = new TestRoom({ winter: true, rehearsal });
  const a = room.join("a"), b = room.join("b");
  act(room, a, "join");
  act(room, b, "join");
  act(room, a, "start");
  room.clock.t = rehearsal.cutoff;
  room.core.sweep({ alarm: true });
  act(room, b, "throw");
  assert.equal(room.core.match.phase, "playing");
  assert.equal(room.core.match.shots.length, 1);
  assert.equal(room.core.alarmDelay, rehearsal.end - rehearsal.cutoff);
  room.clock.t = rehearsal.end;
  room.core.match.tick();
  act(room, b, "throw");
  for (let i = 0; i < 2; i++) room.core.left(a);
  assert.equal(room.core.match.phase, "idle");
  assert.equal(a.of("match").some(m => m.phase === "result"), false);
  assert.equal(room.core.members.size, 0);
});

test("offline donor keeps starlight, late donations and claims are discarded, reopening preserves records", () => {
  const room = new TestRoom({ winter: true, rehearsal });
  const a = room.join("a"), b = room.join("b"), c = room.join("c");
  room.place(a, b, c);
  for (let i = 0; i < 5; i++) pack(room, a);
  pack(room, a);
  assert.match(a.of("winter-deny").at(-1).reason, /마지막/);
  room.core.left(a);
  pack(room, b);
  act(room, c, "pack");
  room.clock.t = rehearsal.end;
  act(room, c, "donate");
  act(room, c, "claim");
  assert.equal(room.join("a").closed, CloseCode.WINTER_CLOSED);
  room.rehearsal = null;
  room.wake();
  const album = user => room.join(user).of("album").at(-1);
  const donor = album("a"), other = album("c");
  assert.equal(donor.starlight, true);
  assert.equal(donor.donations, 5);
  assert.equal(album("b").starlight, true);
  assert.equal(other.starlight || other.claimed || other.donations > 0, false);
});
