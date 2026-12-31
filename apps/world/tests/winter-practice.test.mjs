import assert from 'node:assert/strict';
import test from 'node:test';
import { bestRide, createPractice } from '../src/winter/practice.js';
import { COURSE } from '../src/winter/course.js';
import { bearing } from '../src/winter/exploration.js';

function run(storage, brake = 0) {
  const sim = createPractice('ride', 'sid', 'alice', storage);
  sim.send({ op: 'move', x: 1, z: 0 });
  assert.equal(sim.tick(1999).phase, 'countdown');
  let state = sim.tick(1);
  assert.equal(state.players[0].input, undefined);
  for (let i = 0; i < 2000 && state.phase === 'playing'; i++) {
    const p = state.players[0];
    const x = (COURSE.gates[p.checkpoint]?.x ?? 0) - p.x;
    sim.send({ op: 'move', x: Math.max(-.7, Math.min(.7, x - p.vx * .36)), z: i < brake ? -1 : .7 });
    state = sim.tick(20);
  }
  assert.equal(state.phase, 'result');
  assert.equal(state.players[0].checkpoint, 3);
  sim.send({ op: 'start' });
  assert.equal(sim.tick(0).players[0].checkpoint, 0);
  return state;
}

test('a free ride records only complete personal bests, scoped by browser and user', () => {
  const data = new Map();
  const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  const miss = createPractice('ride', 'sid', 'alice', storage);
  assert.equal(miss.tick(100000).players[0].checkpoint, 0);
  assert.equal(data.size, 0);
  const one = run(storage);
  assert.match(one.result, /개인 최고/);
  assert.equal(bestRide('alice', storage), one.players[0].finishMs);
  assert.equal(bestRide('bob', storage), null);
  const slower = run(storage, 80);
  assert.ok(slower.players[0].finishMs > one.players[0].finishMs);
  assert.equal(bestRide('alice', storage), one.players[0].finishMs);
});

test('when browser storage is disabled the rider can still finish and replay', () => {
  const broken = () => { throw Error('blocked'); };
  assert.match(run({ getItem: broken, setItem: broken }).result, /저장 안 됨/);
});

test('bot strafes and scores against an idle opponent, replay clears shots and score', () => {
  const sim = createPractice('bot', 'local', 'alice');
  let state = sim.tick(3000);
  assert.ok(state.players[1].z > 0);
  assert.equal(state.shots.length, 0);
  state = sim.tick(20000);
  assert.equal(state.players[1].score, 5);
  assert.match(state.result, /AI 승리/);
  sim.send({ op: 'start' });
  state = sim.tick(0);
  assert.equal(state.players[1].score, 0);
  assert.equal(state.shots.length, 0);
  assert.equal(state.phase, 'countdown');
});

test('practice targets never retaliate, observe launch cooldown and expire after 30 seconds', () => {
  const sim = createPractice('target', 'local', 'alice');
  sim.send({ op: 'throw' });
  assert.equal(sim.tick(2000).shots.length, 0);
  for (let n = 0; n < 5; n++) {
    sim.send({ op: 'throw' });
    sim.send({ op: 'throw' });
    assert.equal(sim.tick(0).shots.length, 1);
    assert.equal(sim.tick(900).players[0].score, n + 1);
  }
  assert.match(sim.tick(1).result, /5\/5/);
  sim.send({ op: 'start' });
  assert.match(sim.tick(32000).result, /0\/5/);
});

test('crystal guide rotates with camera facing and points towards the target', () => {
  const p = { x: 0, z: 0 };
  assert.equal(bearing(p, { x: 0, z: 5 }, 0), '↑');
  assert.equal(bearing(p, { x: 0, z: -5 }, 0), '↓');
  assert.equal(bearing(p, { x: 1, z: 0 }, 0), '→');
  assert.equal(bearing(p, { x: 1, z: 0 }, Math.PI), '←');
  assert.equal(bearing(p, { x: 1, z: 0 }, -Math.PI / 2), '↑');
  for (const yaw of [-25, -Math.PI / 3, .4, 1, Math.PI, 17.9]) {
    assert.equal(bearing(p, { x: -Math.sin(yaw), z: Math.cos(yaw) }, yaw), '↑');
    assert.equal(bearing(p, { x: Math.cos(yaw), z: Math.sin(yaw) }, yaw), '→');
  }
});
