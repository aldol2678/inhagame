// Run with node --test. TestRoom uses the production room core and JSON, no external services.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encodePose, validatePose, mountOf, POSE_FIELDS } from "../../src/network/protocol.js";
import { RemotePlayerManager } from "../../src/network/remote-player-manager.js";
import { TestRoom, ZONE } from "./support.mjs";

const legacy = ["balloon", "shuttle", "duckboat", "kart", "kickboard", "bike", "dragon", "helicopter"];
const rides = { scooter: "kickboard", skateboard: "kickboard", basketbike: "bike", car: "kart", sled: "kart" };
const sample = { x: 1, y: 2, z: 3, yaw: 4, vx: 5, vz: 6, anim: "fly" };
const packet = (seq, mount, anim = "fly") => encodePose(seq, { ...sample, anim, mount });
const show = p => {
  const result = validatePose(p);
  assert.equal(result.ok, true);
  return mountOf(result.pose.anim, result.pose.mount);
};
// Frozen pre-#524 display contract, independent of the current Mount enum.
const oldShow = p => p.anim !== "fly" ? null : legacy.includes(p.mount) ? p.mount : "dragon";

for (const [exact, base] of Object.entries(rides)) {
  test(exact + ": direct, relayed, restored, dismounted and reconnected", () => {
    const room = new TestRoom({ winter: exact === "sled" });
    const a = room.join("rider"), b = room.join("viewer");
    const mounted = packet(1, exact);
    assert.deepEqual(mounted, { v: 1, seq: 1, ...sample, mount: base, mountExact: exact });
    assert.equal(oldShow(mounted), base);
    assert.equal(show(mounted), exact);
    assert.equal(show({ ...mounted, mountExact: undefined }), base);
    const original = { v: 1, seq: 2, ...sample, mount: exact }; // #524, before this fix
    assert.equal(show(original), exact);
    for (const p of [mounted, original]) {
      room.say(a, { t: "pose", p });
      const wire = b.of("pose").at(-1).p;
      assert.deepEqual(wire, { ...mounted, seq: p.seq });
      assert.equal(oldShow(wire), base);
      assert.equal(show(wire), exact);
    }
    room.wake();
    const join = user => room.join(user).of("welcome")[0].poses[0].p;
    assert.deepEqual(join("late"), b.of("pose").at(-1).p);

    const off = packet(3, exact, "idle");
    room.say(a, { t: "pose", p: off });
    assert.deepEqual(Object.keys(off), [...POSE_FIELDS]);
    assert.equal(show(b.of("pose").at(-1).p), null);
    assert.equal(oldShow(b.of("pose").at(-1).p), null);
    room.say(a, { t: "pose", p: mounted });
    room.say(a, { t: "pose", p: { ...mounted, seq: 3 } });
    assert.equal(b.of("pose").length, 3);
    room.core.left(b);
    room.wake();
    assert.deepEqual(join("viewer"), off);
    room.core.left(a);
    const again = room.join("rider");
    const next = packet(0, exact);
    room.say(again, { t: "pose", p: next });
    assert.deepEqual(join("another"), next);
  });
}

test("unchanged v1 rides and bare legacy flight", () => {
  for (const mount of legacy) {
    const p = packet(0, mount);
    assert.deepEqual(p, { v: 1, seq: 0, ...sample, mount });
    assert.equal(show(p), mount);
    assert.equal(oldShow(p), mount);
  }
  assert.equal(show(packet(0)), "dragon");
  assert.equal(show({ ...packet(0), mount: "future", mountExact: "car" }), "dragon");
});

test("only matching pairs survive, unrelated fields never propagate", () => {
  const plain = packet(1, "kart");
  for (const mountExact of [null, false, {}, ["car"], 1, "prototype", "toString", "future", "basketbike", "bike"]) {
    const p = { ...plain, mountExact, extra: 1 };
    assert.deepEqual(validatePose(p).pose, plain);
  }
  for (const anim of ["idle", "walk", "run", "sit", "air"]) {
    const p = { ...packet(1, "car"), anim };
    assert.deepEqual(validatePose(p).pose, packet(1, null, anim));
    assert.equal(show(p), null);
  }
  for (const bad of [{ v: 2 }, { seq: -1 }, { x: Infinity }, { anim: "ride" }]) {
    assert.equal(validatePose({ ...packet(1, "car"), ...bad }).ok, false);
  }
});

test("same-base switches and dismount stay paired through interpolation", () => {
  const manager = new RemotePlayerManager({ localSessionId: "local", localUserId: "me", interpolation: { delayMs: 600 } });
  manager.upsertPresence({ v: 1, userId: "rider", sessionId: "peer", placeZoneId: ZONE, joinedAt: 1 }, 0);
  const steps = ["scooter", "skateboard", "kickboard", "car", "sled", "dragon", null];
  steps.forEach((kind, seq) => {
    const p = packet(seq, kind, kind ? "fly" : "walk");
    assert.ok(manager.receivePose("peer", p, seq * 250, ZONE).accepted);
  });
  for (let t = 0; t <= 1500; t += 25) {
    const [s] = manager.sample(600 + t);
    const want = steps[Math.min(Math.round(t / 250), steps.length - 1)];
    assert.equal(s.mount, want, "ms=" + t);
    assert.equal(s.anim, want ? "fly" : "walk");
  }
});

test("the normal channel does not relay or replay winter mount details", () => {
  const room = new TestRoom();
  const a = room.join("rider"), b = room.join("viewer");
  room.say(a, { t: "pose", p: packet(1, "sled") });
  assert.equal(b.of("pose").length, 0);
  assert.deepEqual(room.join("late").of("welcome")[0].poses, []);
  room.say(a, { t: "pose", p: packet(2, "kart") });
  assert.equal(show(b.of("pose").at(-1).p), "kart");
});
