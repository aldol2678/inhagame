import test from "node:test";
import assert from "node:assert/strict";
import { MAIN_GATE_REVEAL_V01 } from "../src/cinematic/main-gate-reveal.js";
import { MAIN_GATE_SPAWN } from "../src/campus-spawn.js";
import { TOUR_STOPS } from "../src/campus-layout.js";

test("main gate reveal stays finite, bounded in duration and ends near the authored gameplay spawn", () => {
  assert.equal(MAIN_GATE_REVEAL_V01.id, "MAIN_GATE_REVEAL_V01");
  assert.equal(MAIN_GATE_REVEAL_V01.skippable, true);
  assert.ok(MAIN_GATE_REVEAL_V01.duration >= 2 && MAIN_GATE_REVEAL_V01.duration <= 3);
  assert.ok(MAIN_GATE_REVEAL_V01.streamingLeadSeconds > 0);

  for (const time of [0, .4, 1.1, 1.8, MAIN_GATE_REVEAL_V01.duration]) {
    const pose = MAIN_GATE_REVEAL_V01.poseAt(time);
    for (const point of [pose.pos, pose.look]) {
      assert.ok(Number.isFinite(point.x));
      assert.ok(Number.isFinite(point.y));
      assert.ok(Number.isFinite(point.z));
    }
    assert.ok(pose.fov >= 50 && pose.fov <= 75);
  }

  const first = MAIN_GATE_REVEAL_V01.poseAt(0);
  assert.ok(Math.hypot(first.pos.x - MAIN_GATE_SPAWN.x, first.pos.z - MAIN_GATE_SPAWN.z) < 30);

  const main = TOUR_STOPS.find(stop => stop.id === "main");
  const last = MAIN_GATE_REVEAL_V01.poseAt(MAIN_GATE_REVEAL_V01.duration);
  assert.ok(Math.hypot(last.pos.x - MAIN_GATE_SPAWN.x, last.pos.z - MAIN_GATE_SPAWN.z) <= 5);
  assert.ok(Math.hypot(last.look.x - MAIN_GATE_SPAWN.x, last.look.z - MAIN_GATE_SPAWN.z) <= 6);
  assert.ok((last.look.x - MAIN_GATE_SPAWN.x) * (main.x - MAIN_GATE_SPAWN.x) + (last.look.z - MAIN_GATE_SPAWN.z) * (main.z - MAIN_GATE_SPAWN.z) > 0);
});


test("portrait framing tilts down and tightens FOV without changing the authored camera path", () => {
  for (const time of [0.4, 1.1, 1.8, MAIN_GATE_REVEAL_V01.duration]) {
    const desktop = MAIN_GATE_REVEAL_V01.poseAt(time, { aspect: 1280 / 720 });
    const portrait = MAIN_GATE_REVEAL_V01.poseAt(time, { aspect: 390 / 844 });
    assert.equal(portrait.pos.x, desktop.pos.x);
    assert.equal(portrait.pos.y, desktop.pos.y);
    assert.equal(portrait.pos.z, desktop.pos.z);
    assert.equal(portrait.look.x, desktop.look.x);
    assert.equal(portrait.look.z, desktop.look.z);
    assert.ok(portrait.look.y < desktop.look.y, "portrait looks lower to raise the horizon");
    assert.ok(portrait.fov < desktop.fov, "portrait uses a slightly tighter vertical FOV");
  }
});

test("landscape and desktop aspects preserve the original reveal framing", () => {
  const baseline = MAIN_GATE_REVEAL_V01.poseAt(1.8);
  assert.deepEqual(MAIN_GATE_REVEAL_V01.poseAt(1.8, { aspect: 1280 / 720 }), baseline);
  assert.deepEqual(MAIN_GATE_REVEAL_V01.poseAt(1.8, { aspect: 844 / 390 }), baseline);
});
