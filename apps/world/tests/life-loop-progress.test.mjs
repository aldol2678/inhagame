import test from 'node:test';
import assert from 'node:assert/strict';
import { DORM_1_ENTRANCE } from '../src/dorm1-layout.js';
import { DORM_1_LOBBY_MY_ROOM } from '../src/rooms/dorm1-lobby-layout.js';
import { LIFE_ITEM, LIFE_PROJECT } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODES, LIFE_NODE_KIND, LIFE_NODE_RULES, LIFE_PROJECT_BOARD, LIFE_WORKBENCH } from '../src/life-loop/life-loop-places.js';
import { FABRIC_PER_CUSHION, FIBER_PER_FABRIC, LIFE_STEP, nextLifeStep, projectProgress, timeUntil } from '../src/life-loop/life-loop-progress.js';
import { createLifeLoopStore } from '../src/life-loop/life-loop-store.js';
import { placeOfStep, wayTo } from '../src/life-loop/life-loop-way.js';

const project = { stage: 3, received: { ...LIFE_PROJECT.start.received }, contributed: 0, finishedAt: null };
const step = (bag, placements = [], build = project) => { const { id, done, total } = nextLifeStep({ bag, placements, project: build }); return [id, done, total]; };
const here = { x: 0, z: 0 };

test('one step at a time, from the first plant to the finished build', () => {
  assert.deepEqual([FIBER_PER_FABRIC, FABRIC_PER_CUSHION], [2, 2]);
  assert.deepEqual(step({}), [LIFE_STEP.GATHER, 0, 4]);
  assert.deepEqual(step({ [LIFE_ITEM.FIBER]: 3, [LIFE_ITEM.LEAF]: 9 }), [LIFE_STEP.GATHER, 3, 4], 'leaves are welcome but not asked for');
  assert.deepEqual(step({ [LIFE_ITEM.FIBER]: 4 }), [LIFE_STEP.WEAVE, 0, 2]);
  assert.deepEqual(step({ [LIFE_ITEM.FIBER]: 2, [LIFE_ITEM.FABRIC]: 1 }), [LIFE_STEP.WEAVE, 1, 2]);
  assert.deepEqual(step({ [LIFE_ITEM.FABRIC]: 1 }), [LIFE_STEP.GATHER, 0, 2], 'one fabric is there already');
  assert.deepEqual(step({ [LIFE_ITEM.FABRIC]: 2 }), [LIFE_STEP.CRAFT, null, null]);
  assert.deepEqual(step({ [LIFE_ITEM.CUSHION]: 1 }), [LIFE_STEP.PLACE, null, null]);
  assert.deepEqual(step({}, [{}]), [LIFE_STEP.BUILD, 8, 12]);
  assert.deepEqual(step({}, [{}], { ...project, finishedAt: 1 }), [LIFE_STEP.DONE, null, null]);
});

test('the steps follow the real ledger all the way', () => {
  let now = 1_760_000_000_000, n = 0;
  const store = createLifeLoopStore({ now: () => now }), id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, seen = [];
  const look = () => { const { id: next } = nextLifeStep(store.state); if (seen.at(-1) !== next) seen.push(next); };
  look();
  for (let guard = 0; guard < 200 && seen.at(-1) !== LIFE_STEP.DONE; guard++) {
    const at = seen.at(-1), { bag } = store.state;
    if (at === LIFE_STEP.PLACE) store.place({ requestId: id(), placement: { id: id(), itemId: LIFE_ITEM.CUSHION, surface: 'floor', x: -1.5, z: -.25, yaw: 0 } });
    else if (at === LIFE_STEP.CRAFT) store.craft({ requestId: id(), recipeId: 'recipe.fabric_cushion' });
    else if ((bag[LIFE_ITEM.FIBER] ?? 0) >= 2) store.craft({ requestId: id(), recipeId: 'recipe.plant_fiber_fabric' });
    else if (at === LIFE_STEP.BUILD && bag[LIFE_ITEM.FABRIC]) store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 1 });
    else {
      const plant = LIFE_NODES.find(node => node.kind === LIFE_NODE_KIND.FIBER && store.nodeReady(node.nodeId));
      if (plant) { now += plant.holdMs; store.settleHarvest({ attemptId: id(), nodeId: plant.nodeId }); } else now += 5000;
    }
    look();
  }
  assert.deepEqual(seen, ['GATHER', 'WEAVE', 'CRAFT', 'PLACE', 'BUILD', 'DONE']);
  assert.equal(projectProgress(store.state.project), 1);
  assert.ok(now - 1_760_000_000_000 < 15 * 60_000, 'without the walking the whole round is far below 15 minutes');
});

test('the progress of the build counts finished stages in full and never more than is needed', () => {
  assert.equal(projectProgress({ stage: 1, received: {}, finishedAt: null }), 0);
  assert.ok(Math.abs(projectProgress(project) - (2 + 32 / 36) / 3) < 1e-9);
  assert.equal(projectProgress({ stage: 2, received: { [LIFE_ITEM.TIMBER]: 999 }, finishedAt: null }), (1 + 36 / 54) / 3);
  assert.equal(projectProgress({ stage: 3, received: {}, finishedAt: 5 }), 1);
});

test('the time to a milestone reads as people say it', () => {
  const at = (from, to) => timeUntil({ startedAt: from, first: to }, 'first');
  assert.deepEqual([at(1000, 43_400), at(1000, 61_000), at(1000, 193_000), at(1000, null), at(null, 5), at(9000, 1000), at(1000, 60_800)], ['42초', '1분 0초', '3분 12초', null, null, null, '1분 0초']);
});

test('every step has a place where it goes on', () => {
  const store = createLifeLoopStore({ now: () => 1000 }), at = (stepId, space = 'campus', position = here) => placeOfStep(stepId, { store, position, space });
  assert.equal(at(LIFE_STEP.WEAVE).position, LIFE_WORKBENCH.position);
  assert.equal(at(LIFE_STEP.CRAFT).position, LIFE_WORKBENCH.position);
  assert.equal(at(LIFE_STEP.BUILD).position, LIFE_PROJECT_BOARD.position);
  assert.equal(at(LIFE_STEP.PLACE).position, DORM_1_ENTRANCE.position);
  assert.equal(at(LIFE_STEP.PLACE, 'ROOM_DORM1_LOBBY').position, DORM_1_LOBBY_MY_ROOM.position);
  assert.deepEqual([at(LIFE_STEP.PLACE, 'ROOM_PERSONAL_BASIC'), at(LIFE_STEP.GATHER, 'ROOM_DORM1_LOBBY'), at(LIFE_STEP.DONE)], [null, null, null]);
});

test('the arrow leads to the nearest plant that is ready, or to the one that is back first', () => {
  let now = 1000;
  const store = createLifeLoopStore({ now: () => now }), fibres = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER), [first] = fibres;
  const wanted = () => placeOfStep(LIFE_STEP.GATHER, { store, position: first.position, space: 'campus' }).position;
  assert.equal(wanted(), first.position);
  store.settleHarvest({ attemptId: 'a', nodeId: first.nodeId });
  assert.notEqual(wanted(), first.position);
  for (const node of fibres.slice(1)) { now += 1000; store.settleHarvest({ attemptId: node.nodeId, nodeId: node.nodeId }); }
  assert.equal(wanted(), first.position, 'all are empty: the first comes back first');
  now = 1000 + LIFE_NODE_RULES[LIFE_NODE_KIND.FIBER].regrowMs;
  assert.equal(wanted(), first.position);
});

test('the arrow turns with the camera: clockwise from where it looks', () => {
  const turn = (x, z, yaw) => Math.round(wayTo({ name: '', position: { x, z } }, here, yaw).turn);
  assert.deepEqual([turn(0, 20, 0), turn(20, 0, 0), turn(-20, 0, 0)], [0, 90, -90], 'looking north');
  // orbit.yaw = -atan2(dx, dz) looks at a place; the arrow then points straight ahead.
  for (const [x, z] of [[20, 0], [13, -40], [-31, 8], [-5, -60]]) assert.ok(Math.abs(turn(x, z, -Math.atan2(x, z))) < 1);
  assert.equal(Math.abs(turn(0, -20, 0)), 180);
  assert.equal(wayTo({ name: '작업대', position: { x: 3, z: 3 } }, here, 0), null, 'right here');
  assert.equal(wayTo(null, here, 0), null);
  assert.match(wayTo({ name: '작업대', position: { x: 0, z: 40 } }, here, 0).distance, /\d+m$/);
});

test('with a corner to pass the arrow points at the corner, and the distance is the way that is walked', () => {
  const goal = { x: 0, z: 40 }, corner = { x: 30, z: 0 }, straight = wayTo({ name: '', position: goal }, here, 0), past = wayTo({ name: '', position: goal, way: [corner, goal] }, here, 0);
  assert.deepEqual([Math.round(straight.turn), Math.round(past.turn)], [0, 90]);
  assert.equal(past.distance, wayTo({ name: '', position: { x: 0, z: 80 } }, here, 0).distance, '30 and then 50');
  assert.equal(wayTo({ name: '', position: { x: 3, z: 3 }, way: [corner, { x: 3, z: 3 }] }, here, 0), null, 'right here, whatever the way');
});
