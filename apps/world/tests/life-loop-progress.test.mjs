import test from 'node:test';
import assert from 'node:assert/strict';
import { DORM_1_ENTRANCE } from '../src/dorm1-layout.js';
import { DORM_1_LOBBY_MY_ROOM } from '../src/rooms/dorm1-lobby-layout.js';
import { CRAFTED_PLACEMENT_LIMIT } from '../src/life-loop/crafted-furniture-rules.js';
import { LIFE_GOAL, LIFE_ITEM, LIFE_OFFER, LIFE_PROJECT } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_BUYER, LIFE_NODES, LIFE_NODE_KIND, LIFE_NODE_RULES, LIFE_PROJECT_BOARD, LIFE_WORKBENCH } from '../src/life-loop/life-loop-places.js';
import { FABRIC_PER_CUSHION, FIBER_PER_FABRIC, LIFE_STEP, lifeGoals, nextLifeStep, projectProgress, timeUntil } from '../src/life-loop/life-loop-progress.js';
import { createLifeLoopStore, freshLifeState } from '../src/life-loop/life-loop-store.js';
import { placeOfStep, wayTo } from '../src/life-loop/life-loop-way.js';

const { FIBER, LEAF, FABRIC, CUSHION } = LIFE_ITEM, { GATHER, WEAVE, CRAFT, PLACE, BUILD, DONE } = LIFE_STEP;
const fresh = freshLifeState(1000), { project } = fresh, here = { x: 0, z: 0 };
/** A ledger after the first round, with so many cushions in the room and so much fabric in the build. */
const later = ({ goal = LIFE_GOAL.BUILD, cushions = 1, fabric = 8, finishedAt = null } = {}) => ({
  ...fresh, goal, placements: Array(cushions).fill({ itemId: CUSHION }), milestones: { ...fresh.milestones, firstPlacedAt: 2000 }, project: { ...project, received: { ...project.received, [FABRIC]: fabric }, finishedAt }
});
const step = (bag, ledger = fresh) => { const { id, done, total } = nextLifeStep({ ...ledger, bag }); return [id, done, total]; };

test('the first round is the same for everybody: gather, weave, sew, place', () => {
  assert.deepEqual([FIBER_PER_FABRIC, FABRIC_PER_CUSHION], [2, 2]);
  assert.deepEqual(step({}), [GATHER, 0, 4]);
  assert.deepEqual(step({ [FIBER]: 3, [LEAF]: 9 }), [GATHER, 3, 4], 'leaves are welcome but not asked for');
  assert.deepEqual(step({ [FIBER]: 4 }), [WEAVE, 0, 2]);
  assert.deepEqual(step({ [FIBER]: 2, [FABRIC]: 1 }), [WEAVE, 1, 2]);
  assert.deepEqual(step({ [FABRIC]: 1 }), [GATHER, 0, 2], 'one fabric is there already');
  assert.deepEqual(step({ [FABRIC]: 2 }), [CRAFT, null, null]);
  assert.deepEqual(step({ [CUSHION]: 1 }), [PLACE, null, null]);
  assert.deepEqual(lifeGoals(fresh), [], 'nothing to choose yet');
  assert.deepEqual(step({}, { ...fresh, goal: LIFE_GOAL.CUSHION }), step({}));
});

test('after it the build is what comes next, and an empty bag leads to the plants, not to the board', () => {
  assert.deepEqual(step({}, later()), [GATHER, 0, 4]);
  assert.deepEqual(step({ [FIBER]: 4 }, later()), [WEAVE, 0, 2]);
  assert.deepEqual(step({ [FIBER]: 2, [FABRIC]: 1 }, later()), [WEAVE, 1, 2]);
  assert.deepEqual(step({ [FABRIC]: 2 }, later()), [BUILD, 8, 12]);
  assert.deepEqual(step({ [FIBER]: 1, [FABRIC]: 1 }, later()), [BUILD, 8, 12], 'one fabric is worth the way when there is no fibre for a second');
  assert.deepEqual(step({}, later({ fabric: 11 })), [GATHER, 0, 2], 'no more than the build still takes');
  assert.deepEqual(step({ [FABRIC]: 1, [FIBER]: 9 }, later({ fabric: 11 })), [BUILD, 11, 12]);
  assert.deepEqual(step({}, later({ fabric: 12, finishedAt: 1 })), [DONE, null, null]);
});

test('or one more cushion, whichever the player chooses, as long as the room has a place for it', () => {
  const more = later({ goal: LIFE_GOAL.CUSHION }), noBuyer = ['SELL', false, false, '0/0'], choices = ledger => lifeGoals(ledger).map(({ goal, chosen, open, done, total }) => [goal, chosen, open, `${done}/${total}`]);
  assert.deepEqual([step({}, more), step({ [FABRIC]: 2 }, more), step({ [CUSHION]: 1 }, more)], [[GATHER, 0, 4], [CRAFT, null, null], [PLACE, null, null]]);
  assert.deepEqual(choices(later()), [['BUILD', true, true, '8/12'], ['CUSHION', false, true, '1/6'], ['FRAME', false, true, '0/6'], noBuyer]);
  assert.deepEqual(choices(more), [['BUILD', false, true, '8/12'], ['CUSHION', true, true, '1/6'], ['FRAME', false, true, '0/6'], noBuyer]);
  assert.deepEqual(choices(later({ goal: LIFE_GOAL.CUSHION, cushions: CRAFTED_PLACEMENT_LIMIT })), [['BUILD', true, true, '8/12'], ['CUSHION', false, false, '6/6'], ['FRAME', false, false, '0/6'], noBuyer], 'a full room: the build goes on');
  const finished = later({ goal: LIFE_GOAL.CUSHION, fabric: 12, finishedAt: 1 });
  assert.deepEqual([choices(finished), step({}, finished)], [[['BUILD', false, false, '12/12'], ['CUSHION', true, true, '1/6'], ['FRAME', false, true, '0/6'], noBuyer], [GATHER, 0, 4]], 'a finished build: cushions go on');
});

test('whatever the bag holds, the step can be done with it', () => {
  let asked = 0;
  for (const goal of Object.values(LIFE_GOAL)) for (const ledger of [{ ...fresh, goal }, ...[0, 1, 6].flatMap(cushions => [8, 9, 10, 11].map(fabric => later({ goal, cushions, fabric }))), later({ goal, fabric: 12, finishedAt: 1 })])
    for (let fiber = 0; fiber <= 5; fiber++) for (let fabric = 0; fabric <= 3; fabric++) for (let cushion = 0; cushion <= 1; cushion++) {
      const [id, done, total] = step({ [FIBER]: fiber, [FABRIC]: fabric, [CUSHION]: cushion }, ledger), what = JSON.stringify({ goal, fiber, fabric, cushion, id, done, total });
      if (id === LIFE_STEP.SUPPLIES) assert.ok(goal === LIFE_GOAL.FRAME && ledger.milestones.firstPlacedAt && total === 2, what);
      if (id === GATHER) assert.ok(fiber < total && total <= 4, what);
      if (id === WEAVE) assert.ok(fiber >= FIBER_PER_FABRIC && fabric < total, what);
      if (id === CRAFT) assert.ok(fabric >= FABRIC_PER_CUSHION, what);
      if (id === PLACE) assert.ok(cushion > 0 && ledger.placements.length < CRAFTED_PLACEMENT_LIMIT, what);
      if (id === BUILD) assert.ok(fabric > 0 && !ledger.project.finishedAt, what);
      if (id === DONE) assert.ok(ledger.project.finishedAt, what);
      asked++;
    }
  assert.equal(asked, 4 * 14 * 48, 'without a buyer the goal to sell goes on with the build');
});

let ids = 0;
const id = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;
/** Does what the step says and nothing else, on the real ledger, until `done`. Tells the steps it was led through. */
function follow(store, clock, done) {
  const spots = [[-1.5, -.25], [-1.5, -1.5], [1.5, -1.5], [2.75, -1.5], [-2.75, -1.5], [-2.75, -.25]], seen = [], craft = recipeId => store.craft({ requestId: id(), recipeId });
  const act = {
    GATHER() { const plant = LIFE_NODES.find(node => node.kind === LIFE_NODE_KIND.FIBER && store.nodeReady(node.nodeId)); if (!plant) { clock.now += 5000; return { ok: true }; } clock.now += plant.holdMs; return store.settleHarvest({ attemptId: id(), nodeId: plant.nodeId }); },
    WEAVE: () => craft('recipe.plant_fiber_fabric'), CRAFT: () => craft('recipe.fabric_cushion'),
    PLACE() { const [x, z] = spots[store.state.placements.length]; return store.place({ requestId: id(), placement: { id: id(), itemId: CUSHION, surface: 'floor', x, z, yaw: 0 } }); },
    BUILD: () => store.contribute({ requestId: id(), itemId: FABRIC, quantity: 1 })
  };
  for (let guard = 0; guard < 300 && !done(store.state); guard++) {
    const { id: next } = nextLifeStep(store.state), result = act[next]?.();
    assert.equal(result?.ok, true, `${next}: ${result?.code} with ${JSON.stringify(store.state.bag)}`);
    if (seen.at(-1) !== next) seen.push(next);
  }
  assert.ok(done(store.state), `led nowhere: ${seen.join()}`);
  return seen;
}
test('whoever only does what the steps say gets a cushion into the room and the build finished', () => {
  const clock = { now: 1_760_000_000_000 }, store = createLifeLoopStore({ now: () => clock.now });
  assert.deepEqual(follow(store, clock, state => state.placements.length === 1), [GATHER, WEAVE, CRAFT, PLACE]);
  assert.deepEqual(follow(store, clock, state => state.project.finishedAt), [GATHER, WEAVE, BUILD, GATHER, WEAVE, BUILD], 'two trips with two fabrics each');
  assert.deepEqual([projectProgress(store.state.project), nextLifeStep(store.state).id, store.state.bag], [1, DONE, {}], 'and nothing is left over');
  assert.ok(clock.now - 1_760_000_000_000 < 15 * 60_000, 'without the walking the whole round is far below 15 minutes');
});

test('and whoever chooses cushions is led on until the room is full, then to the build', () => {
  const clock = { now: 1_760_000_000_000 }, store = createLifeLoopStore({ now: () => clock.now });
  follow(store, clock, state => state.placements.length === 1);
  store.chooseGoal(LIFE_GOAL.CUSHION);
  assert.deepEqual(follow(store, clock, state => state.placements.length === 2), [GATHER, WEAVE, CRAFT, PLACE]);
  follow(store, clock, state => state.placements.length === CRAFTED_PLACEMENT_LIMIT);
  assert.equal(store.state.project.contributed, 0, 'no fabric went to the build meanwhile');
  assert.deepEqual(follow(store, clock, state => state.project.finishedAt), [GATHER, WEAVE, BUILD, GATHER, WEAVE, BUILD]);
  assert.equal(store.state.goal, LIFE_GOAL.CUSHION, 'the choice itself stays: a piece taken back is asked for again');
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
  assert.deepEqual([at(LIFE_STEP.PLACE, 'ROOM_PERSONAL_BASIC'), at(LIFE_STEP.GATHER, 'ROOM_DORM1_LOBBY').name, at(LIFE_STEP.DONE)], [null, '캠퍼스 출구', null]);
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

test('the frame route follows either order and counts only matching pieces', () => {
  const { TIMBER, HARDWARE, FRAME } = LIFE_ITEM;
  const ledger = later({ goal: LIFE_GOAL.FRAME });
  assert.deepEqual(step({ [FRAME]: 1 }, { ...fresh, goal: LIFE_GOAL.FRAME }), [GATHER, 0, 4]);
  for (const first of [TIMBER, HARDWARE]) {
    assert.deepEqual(step({ [first]: 3, [CUSHION]: 1 }, ledger), [LIFE_STEP.SUPPLIES, 1, 2]);
    assert.match(nextLifeStep({ ...ledger, bag: { [first]: 1 } }).text, first === TIMBER ? /철물/ : /목재/);
  }
  assert.deepEqual(step({ [TIMBER]: 1, [HARDWARE]: 1 }, ledger), [CRAFT, null, null]);
  assert.deepEqual(step({ [FRAME]: 1, [TIMBER]: 1, [HARDWARE]: 1 }, ledger), [PLACE, null, null]);
  ledger.placements.push({ id: 'desk', itemId: FRAME });
  assert.deepEqual(lifeGoals(ledger).map(choice => choice.done), [8, 1, 1, 0]);
  assert.equal(step({}, ledger)[0], LIFE_STEP.DISPLAY);
  assert.equal(step({}, { ...ledger, postcardByPlacementId: { desk: 'poi.inkyung-pond' } })[0], LIFE_STEP.SUPPLIES);
});

test('a first exhibition pauses the route until the player chooses a goal, even across room changes', () => {
  const ledger = { ...later({ goal: LIFE_GOAL.FRAME }), awaitingGoal: true };
  assert.equal(nextLifeStep(ledger).id, LIFE_STEP.CHOOSE);
  assert.ok(lifeGoals(ledger).every(choice => !choice.chosen));
  for (const space of ['ROOM_PERSONAL_BASIC', 'ROOM_DORM1_LOBBY', 'campus'])
    assert.equal(placeOfStep(LIFE_STEP.CHOOSE, { space }), null);
  assert.equal(nextLifeStep({ ...ledger, awaitingGoal: false }).id, LIFE_STEP.SUPPLIES);
});

test('no choice is advertised when the room is full and the build is complete', () => {
  const ledger = { ...later({ goal: LIFE_GOAL.FRAME, cushions: CRAFTED_PLACEMENT_LIMIT, finishedAt: 5 }), awaitingGoal: true };
  assert.equal(nextLifeStep(ledger).id, LIFE_STEP.DONE);
  assert.equal(nextLifeStep({ ...ledger, placements: ledger.placements.slice(1) }).id, LIFE_STEP.CHOOSE);
});

/** What the server tells of the buyer, as far as the goal asks for it. */
const buyer = (soldToday = 0, soldThisWeek = soldToday) => ({ dailyCap: 30, weeklyCap: 90, soldToday, soldThisWeek, prices: LIFE_OFFER.prices });
test('the goal to sell makes a frame and takes it to the buyer, until the day or the week is full', () => {
  const { TIMBER, HARDWARE, FRAME, DYE } = LIFE_ITEM, { SUPPLIES, SELL, CHOOSE } = LIFE_STEP;
  const selling = (soldToday, soldThisWeek) => ({ ...later({ goal: LIFE_GOAL.SELL }), market: buyer(soldToday, soldThisWeek) });
  assert.deepEqual([step({}, selling()), step({ [TIMBER]: 1 }, selling()), step({ [TIMBER]: 1, [HARDWARE]: 1 }, selling())], [[SUPPLIES, 0, 2], [SUPPLIES, 1, 2], [CRAFT, null, null]]);
  assert.match(nextLifeStep({ ...selling(), bag: { [TIMBER]: 1, [HARDWARE]: 1 } }).text, /팔 액자 만들기/);
  for (const made of [FRAME, CUSHION, FABRIC, DYE]) assert.deepEqual(step({ [made]: 1, [TIMBER]: 1 }, selling(7)), [SELL, 7, 30], `${made} is made already`);
  assert.deepEqual(step({ [TIMBER]: 5 }, selling()), [SUPPLIES, 1, 2], 'nobody is sent to sell raw wood');
  assert.deepEqual(step({ [CUSHION]: 1, [FRAME]: 1 }, selling(21)), [SELL, 21, 30], 'nine coins are left: the frame fits, the cushion would not');
  assert.match(nextLifeStep({ ...selling(21), bag: { [CUSHION]: 1, [FRAME]: 1 } }).text, /액자/);
  assert.equal(step({ [CUSHION]: 1 }, selling(21))[0], SUPPLIES, 'a cushion is ten: a frame is made instead');
  assert.equal(step({ [FRAME]: 9 }, selling(28))[0], CHOOSE);
  assert.equal(step({ [FRAME]: 9 }, selling(0, 88))[0], CHOOSE);
  const card = ledger => { const { chosen, open, closed, done, total } = lifeGoals(ledger).at(-1); return [chosen, open, closed, done, total]; };
  assert.deepEqual([card(selling()), card(selling(28)), card(selling(0, 88)), card({ ...selling(), market: null }), card({ ...selling(), market: undefined })],
    [[true, true, null, 0, 30], [true, false, 'DAY', 28, 30], [true, false, 'WEEK', 0, 30], [false, false, 'MARKET', 0, 0], [false, false, 'ACCOUNT', 0, 0]]);
  assert.equal(nextLifeStep({ ...selling(), market: null }).id, GATHER, 'nothing is bought: the build goes on');
  assert.ok(card({ ...selling(), placements: Array(CRAFTED_PLACEMENT_LIMIT).fill({ itemId: CUSHION }) })[0], 'a full room does not keep anybody from selling');
  assert.equal(placeOfStep(SELL, { store: {}, position: here, space: 'campus' }).name, LIFE_BUYER.name);
  assert.equal(placeOfStep(SELL, { store: {}, position: here, space: 'ROOM_PERSONAL_BASIC' }).name, '로비 출구');
  assert.equal(placeOfStep(LIFE_STEP.WAIT, { store: {}, position: here, space: 'campus' }), null);
});
