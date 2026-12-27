import './helpers/use-vendored-playcanvas.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { matchMenu, readDirection } = await import('../src/winter/matches.js');

test('quick exit after joystick drag works without a synthetic click and ignores duplicate or stray taps', async () => {
  const { bindMatchExit } = await import('../src/winter/matches.js');
  const button = Object.assign(new EventTarget(), { isConnected: true, getBoundingClientRect: () =>
    ({ left: 10, top: 10, right: 65, bottom: 54 }) });
  let count = 0;
  bindMatchExit(button, () => { count++; });
  const tap = (target, clientX) => button.dispatchEvent(Object.assign(new Event('touchend', { cancelable: true }),
    { changedTouches: [{ target, clientX, clientY: 35 }] }));
  assert.ok(tap({}, 20));
  assert.ok(tap(button, 80));
  assert.equal(count, 0);
  assert.equal(tap(button, 35), false);
  assert.equal(count, 1);
  button.dispatchEvent(new Event('click'));
  assert.equal(count, 1);
  const keyboard = Object.assign(new EventTarget(), { isConnected: true });
  bindMatchExit(keyboard, () => { count++; });
  keyboard.dispatchEvent(new Event('click'));
  assert.equal(count, 2);
});

test('match menu never enters a game by proximity or lists an ordinary join during play', () => {
  const choices = (state, holding = false) => matchMenu(state, holding).actions.map(([, input]) => input);
  const waiting = { mode: 'team', phase: 'waiting', now: 100, players: [{ offlineUntil: 0 }] };
  assert.equal(choices(undefined, true).length, 0);
  assert.deepEqual(choices(waiting), [{ op: 'join', mode: 'team' }, { op: 'watch' }]);
  const play = { ...waiting, phase: 'playing' };
  assert.deepEqual(choices(play), [{ op: 'watch' }]);
  assert.equal(choices({ ...play, players: [{ offlineUntil: 500 }] })[1].op, 'join');
  assert.deepEqual(choices({ ...play, phase: 'result' }), [{ op: 'watch' }]);
});

test('joystick, arrow keys and WASD resolve to bounded axes without editing the controller', () => {
  const controller = { keys: new Set(['KeyD', 'ArrowRight']), touchVector: { x: 0, y: -1 } };
  const { x, z } = readDirection(controller);
  assert.equal(x, z);
  assert.ok(Math.abs(Math.hypot(x, z) - 1) < .001);
  controller.keys.add('KeyA');
  assert.deepEqual(readDirection(controller), { x: 0, z: 1 });
  assert.equal(controller.keys.size, 3);
});

test('sled enrollment is explicit and a missed flag tells the player which way to steer', async () => {
  const { raceHint } = await import('../src/winter/matches.js');
  assert.deepEqual(matchMenu(null, false, 'sled').actions[0][1], { op: 'join', mode: 'sled' });
  assert.equal(matchMenu({ mode: 'solo', phase: 'waiting' }, false, 'sled').actions.length, 0);
  assert.match(raceHint({ x: 0, z: 15, checkpoint: 0 }), /왼쪽/);
  assert.match(raceHint({ x: -1, z: 20, checkpoint: 1 }), /빙판.*오른쪽/);
  assert.match(raceHint({ x: 1, z: 34, checkpoint: 1 }), /직진/);
  assert.match(raceHint({ x: 0, z: 60, checkpoint: 3 }), /결승/);
  assert.match(raceHint({ rank: 2, finishMs: 12345 }), /2위.*12.35/);
});
