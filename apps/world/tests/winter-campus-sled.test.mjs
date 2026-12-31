import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolids } from '../src/anime-canal/solids.js';
import { AGORA, roadviewGroundHeight as height } from '../src/roadview-layout.js';
import { getPlaceZoneAt } from '../src/place-zone-registry.js';
import { canOccupy, cameraObstaclesNear } from '../src/world-collision.js';
import { overPondWater } from '../src/landmark-detail-layout.js';
import { PLAYER_ORIGIN_Y } from '../src/player-dimensions.js';
import { PlayerController, CAMPUS_MOVEMENT_SPACE as space } from '../src/player-controller.js';
import { SLED_SHAPE, canBoardSled, stepSled } from '../src/mounts/winter-sled.js';
import { WINTER_SLED_ID, remoteMountState } from '../src/mounts/mount-kinds.js';
import { OrbitCameraController } from '../src/orbit-camera-controller.js';
import { createPoseSource } from '../src/online/pose-source.js';
import { encodePose, validatePose } from '../src/network/protocol.js';
import { PosePublisher } from '../src/network/pose-publisher.js';
import { SnapshotInterpolator } from '../src/network/interpolation.js';
import { parkCampusKartAt } from '../src/mounts/campus-kart-world.js';

const { loadLiftField } = await import('../src/anime-canal/lift.js');
const pos = (x, z) => ({ x, z, y: PLAYER_ORIGIN_Y + height(x, z) });
const round = n => Number(n.toFixed(4));
const noPush = { x: 0, z: 0 };
const snap = (p, m) => [p.x, p.y, p.z, m.speed].map(round);
function coast(start, speed, yaw, fps, seconds, verify = () => {}) {
  let p = start, m = { speed, yaw };
  assert.ok(canBoardSled(p, space));
  for (let i = 0; i < seconds * fps; i++) {
    ({ position: p, motion: m } = stepSled(m, p, noPush, 1 / fps, space));
    verify(p, m);
  }
  return { p, m, sample: snap(p, m) };
}

test('W02 | same launch, no push: central lawn slope, level and reverse on both looks', t => {
  let p = pos(6, -24);
  const field = loadLiftField();
  const solids = createSolids({ hills: true, raise: field.heightAt, getPlayerPosition: () => p });
  try {
    for (const look of ['today', 'anime']) {
      solids.setActive(look === 'anime');
      const h = [];
      for (let i = 0; i <= 56; ++i) {
        p = pos(6, -24 - i / 4);
        assert.equal(getPlaceZoneAt(p)?.id, 'AREA_CENTRAL_LAWN');
        assert.ok(canBoardSled(p, space));
        h.push(p.y - PLAYER_ORIGIN_Y);
      }
      assert.deepEqual([0, 12, 24, 56].map(i => round(h[i])), [.3857, .2124, 0, 0]);
      for (const fps of [10, 60]) {
        const down = coast(pos(6, -24), 2.5, 180, fps, 1);
        const flat = coast(pos(6, -31), 2.5, 180, fps, 1);
        const up = coast(pos(6, -29), 2.5, 0, fps, 1);
        const stop = coast(pos(6, -31), 2.5, 180, fps, 5);
        assert.ok(down.m.speed > 2.5 && flat.m.speed < 2.5 && up.m.speed < flat.m.speed);
        assert.equal(stop.m.speed, 0);
        assert.ok(stop.p.z < flat.p.z && stop.p.z > -38);
        t.diagnostic(JSON.stringify({ look, fps, down: down.sample, flat: flat.sample, up: up.sample, stop: stop.sample }));
      }
    }
  } finally { solids.destroy(); }
});

test('W03 | top-speed campus building corner, trunk, pond bank and Agora stair riser', t => {
  const u = (AGORA.stairStart + AGORA.stairEnd) / 2;
  const from = AGORA.frame.at(u, 8), to = AGORA.frame.at(u, 4);
  const cases = [
    ['bldg_04_0', pos(73.458824074, 54.019764), 90],
    ['inkyung_trunk_bank_0', pos(101, 16.94284784), 90],
    ['pond', pos(100, 5), 90],
    ['agora', pos(from.x, from.z), Math.atan2(to.x - from.x, to.z - from.z) * 180 / Math.PI]
  ];
  for (const [id, p, yaw] of cases) {
    const obstacles = cameraObstaclesNear(p, 15);
    let previous;
    for (const fps of [10, 60]) {
      const end = coast(p, 13, yaw, fps, .7, (q, m) => {
        assert.ok(m.speed <= 13);
        assert.ok(canOccupy(q, SLED_SHAPE, obstacles));
        assert.ok(!overPondWater(q.x, q.z));
        assert.equal(q.y, PLAYER_ORIGIN_Y + height(q.x, q.z));
      });
      const travel = Math.hypot(end.p.x - p.x, end.p.z - p.z);
      assert.ok(travel > 2 && travel < 6);
      if (id === 'bldg_04_0') {
        assert.ok(end.m.speed < 7 && end.m.yaw < 35 && end.p.z > 56, 'turns along the facade');
      } else assert.equal(end.m.speed, 0);
      if (previous) assert.deepEqual(end.sample, previous);
      t.diagnostic(JSON.stringify({ id, fps, end: end.sample }));
      previous = end.sample;
    }
  }
});

function rider(p) {
  globalThis.window = { addEventListener() {} };
  globalThis.document = { body: { dataset: {} }, getElementById() { return null; } };
  let yaw = 180;
  const player = {
    getLocalPosition: () => ({ ...p }),
    setLocalPosition: (x, y, z) => Object.assign(p, { x, y, z }),
    getLocalRotation: () => ({ y: Math.sin(yaw * Math.PI / 360), w: Math.cos(yaw * Math.PI / 360) }),
    setLocalEulerAngles: (_, y) => { yaw = y; }
  };
  const controller = new PlayerController(player);
  const { sample } = createPoseSource({ player, controller });
  return { c: controller, sample, packet: () => encodePose(1, sample(.05).pose) };
}

// Cover the network defaults and the release's LIVE_NETWORK_OPTIONS override.
for (const [minIntervalMs, delayMs] of [[250, 200], [500, 600]]) {
  test(`lawn descent at ${1000 / minIntervalMs} Hz: closer sled view from the same v1 packets`, t => {
    const p = pos(6, -24), { c, sample } = rider(p);
    const publisher = new PosePublisher({ minIntervalMs }), wire = [], sent = [];
    const exact = new SnapshotInterpolator({ delayMs }), fallback = new SnapshotInterpolator({ delayMs });
    let frames = 0, error = 0, oldError = 0;
    assert.ok(c.boardSled());
    c.keys.add('KeyW');
    // Replay the three-client lawn route at 60 Hz with 10–40 ms delivery jitter.
    for (let frame = 0; frame <= 180; frame++) {
      const now = frame * 1000 / 60;
      if (p.z < -24.65) c.keys.clear();
      if (p.z < -30.2) c.setSledBrake(true);
      if (frame) c.update(1 / 60, Math.PI);
      const { pose } = sample(1 / 60);
      if (publisher.evaluate(now, pose)) {
        const seq = sent.length, packet = encodePose(seq, pose);
        wire.push({ packet, at: now + [20, 40, 10, 25][seq % 4] });
        publisher.markSent(now, pose);
        sent.push(now);
      }
      while (wire[0]?.at <= now) {
        const { packet, at } = wire.shift();
        const { mountExact, ...base } = packet;
        assert.equal(mountExact, 'sled');
        assert.equal(base.mount, 'kart');
        exact.push(validatePose(packet).pose, at);
        fallback.push(validatePose(base).pose, at);
      }
      if (p.z < -26.1 && p.z >= -30.2) {
        frames++;
        error += Math.abs(exact.sample(now).z - p.z);
        oldError += Math.abs(fallback.sample(now).z - p.z);
      }
    }
    assert.ok(sent.every((at, i) => !i || at - sent[i - 1] >= minIntervalMs));
    assert.ok(frames >= 40 && error < oldError * .5);
    assert.equal(c.groundMotion.speed, 0);
    assert.ok(Math.abs(exact.sample(3000).z - p.z) < .02);
    assert.deepEqual(exact.sample(3000), exact.sample(6000));
    t.diagnostic(JSON.stringify({ packets: sent.length, frames, meanAbsoluteZ: round(error / frames),
      fallbackMeanAbsoluteZ: round(oldError / frames) }));
  });
}

test('W03 | push, steering, coast, brake and resume walking at the arrival point', t => {
  for (const fps of [10, 60]) {
    const p = pos(6, -31), { c, packet } = rider(p);
    const orbit = new OrbitCameraController({}, { addEventListener() {} });
    const initial = orbit.distance;
    assert.ok(c.boardSled());
    orbit.setMounted(c.mounted);
    assert.equal(orbit.distance, initial);
    assert.equal(orbit.mounted, false);
    assert.equal(c.entity.mountKind, WINTER_SLED_ID);
    assert.equal(packet().mount, 'kart');
    assert.equal(remoteMountState(packet()).mountId, WINTER_SLED_ID);
    c.keys.add('KeyW');
    for (let i = 0; i < fps / 2; ++i) c.update(1 / fps, Math.PI);
    assert.ok(c.groundMotion.speed > 4);
    c.keys.add('KeyA');
    for (let i = 0; i < fps / 10; ++i) c.update(1 / fps, Math.PI);
    c.keys.clear();
    const released = { ...p };
    for (let i = 0; i < fps / 5; ++i) c.update(1 / fps, Math.PI);
    assert.ok(p.z < released.z && p.x > released.x);
    c.setSledBrake(true);
    for (let i = 0; i < fps / 2; ++i) c.update(1 / fps, Math.PI);
    assert.equal(c.groundMotion.speed, 0);
    const arrival = { ...p };
    assert.ok(c.transportAction());
    assert.deepEqual(p, arrival);
    assert.deepEqual(remoteMountState(packet()), { mounted: false, mountId: null });
    c.keys.add('KeyW');
    c.update(.05, Math.PI);
    assert.ok(p.z < arrival.z && !c.onSled && c.grounded);
    t.diagnostic(JSON.stringify({ fps, arrival, walk: p }));
  }
});

test('unsafe boarding, invalidated exit, forced cleanup and indoor handoff', () => {
  const p = pos(6, -31), { c } = rider(p);
  assert.equal(canBoardSled(pos(120, 10), space), false);
  assert.equal(canBoardSled(pos(80, 54), space), false);
  assert.equal(canBoardSled({ ...p, y: 2 }, space), false);
  c.setTransportLock('carry', true);
  assert.equal(c.boardSled(), false);
  c.setTransportLock('carry', false);
  c.setMovementSpace({ ...space, obstacles: [] });
  assert.ok(c.boardSled());
  c.space.obstacles.push({ minX: 5, maxX: 7, minZ: -32, maxZ: -30, minY: 0, maxY: 1 });
  assert.equal(c.dismountSled(), false);
  assert.ok(c.sledBrake);
  assert.ok(c.dismountSled({ force: true }));
  c.setMovementSpace();
  assert.ok(c.boardSled());
  c.setMovementSpace({ ...space, id: 'inside' });
  assert.ok(!c.mounted && !c.sledBrake && !c.boardSled());
  c.setMovementSpace();
  parkCampusKartAt({ ...p, y: 0, yaw: 0 });
  assert.equal(c.boardSled(), false);
});
