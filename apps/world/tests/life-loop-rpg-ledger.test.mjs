import test from 'node:test';
import assert from 'node:assert/strict';
import { CRAFTED_PLACEMENT_LIMIT, craftedPlacementError } from '../src/life-loop/crafted-furniture-rules.js';
import { firstFrameSlot } from '../src/life-loop/frame-slots.js';
import { LIFE_GOAL, LIFE_ITEM, LIFE_POSTCARD_IDS, LIFE_STACK_LIMIT } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODE_KIND, LIFE_NODES } from '../src/life-loop/life-loop-places.js';
import { LIFE_STEP } from '../src/life-loop/life-loop-progress.js';
import { createLifeLoopStore, freshLifeState, LIFE_LOOP_STORAGE_KEY, LIFE_RECEIPT_LIMIT, readLifeState } from '../src/life-loop/life-loop-store.js';
import { canLearnSomething, craftPlan, effectWords, freePoints, freshGrowth, grantXp, harvestPlan, learningProblem, levelWords, LIFE_SKILL, LIFE_SKILLS, LIFE_XP_LIMIT, newTitle, OVERALL_LEVELS, overallPosition, readGrowth, skillPosition, TECHNIQUES, techniquesOf } from '../src/life-loop/life-rpg-growth.js';
import { currentLifeStep, DAILY_QUESTS, dailyStatus, dayKey, LIFE_QUEST, questStatus, readQuests, seniorHas, TRACK_DAILY } from '../src/life-loop/life-rpg-quests.js';

// Levels, techniques and errands in the ledger. The expected numbers are those of the balance sheet this was
// built from; they are written out here so that the test needs no other branch.
const FABRIC = 'recipe.plant_fiber_fabric', DYE = 'recipe.campus_leaf_dye', CUSHION = 'recipe.fabric_cushion', FRAME = 'recipe.desk_frame';
const byKind = kind => LIFE_NODES.filter(node => node.kind === kind);
const fibres = byKind(LIFE_NODE_KIND.FIBER), leaves = byKind(LIFE_NODE_KIND.LEAF), [log] = byKind(LIFE_NODE_KIND.LOG), [ore] = byKind(LIFE_NODE_KIND.ORE);
const START = Date.parse('2027-01-01T03:00:00.000Z'), MINUTE = 60_000; // noon in Korea
const piece = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const cushionAt = (n, x = -1.5, z = -.25) => ({ id: piece(n), itemId: LIFE_ITEM.CUSHION, surface: 'floor', x, z, yaw: 0 });
const T = Object.fromEntries(TECHNIQUES.map(({ techniqueId }) => [techniqueId.split('.').at(-1), techniqueId]));

function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return { writes: 0, full: false, getItem: key => map.get(key) ?? null, setItem(key, value) { if (this.full) throw new Error('quota'); this.writes++; map.set(key, String(value)); }, keys: () => [...map.keys()] };
}
let asked = 0; // keys stay different also between players who inherit a ledger
function player({ storage = memoryStorage(), state = null, at = START } = {}) {
  const clock = { at }, heard = [];
  if (state) storage.setItem(LIFE_LOOP_STORAGE_KEY, JSON.stringify(state));
  const store = createLifeLoopStore({ storage, now: () => clock.at });
  store.subscribe(change => heard.push(change));
  const id = () => `r-${++asked}`, ok = result => { assert.equal(result.ok, true, JSON.stringify(result)); return result.receipt; };
  return {
    store, storage, clock, heard, id, ok,
    cut(node) { clock.at = Math.max(clock.at, store.nodeReadyAt(node.nodeId)); return ok(store.settleHarvest({ attemptId: id(), nodeId: node.nodeId })); },
    make: recipeId => ok(store.craft({ requestId: id(), recipeId })),
    learn: techniqueId => ok(store.learn({ requestId: id(), techniqueId })),
    place: placement => ok(store.place({ requestId: id(), placement })),
    hang: (placementId, postcardId = LIFE_POSTCARD_IDS[0]) => ok(store.setPostcard({ requestId: id(), placementId, postcardId })),
    accept: questId => ok(store.acceptQuest({ requestId: id(), questId })),
    report: questId => store.reportQuest({ requestId: id(), questId, acceptedAt: store.state.rpg.quests[questId].acceptedAt }),
    xp: () => LIFE_SKILLS.map(({ skillId }) => store.state.rpg.xp[skillId]), points: () => LIFE_SKILLS.map(({ skillId }) => freePoints(store.state.rpg, skillId))
  };
}
const withRpg = (rpg, rest = {}) => { const state = freshLifeState(START); return { ...state, ...rest, rpg: { ...state.rpg, ...rpg } }; };
const xpOf = (...values) => Object.fromEntries(LIFE_SKILLS.map(({ skillId }, i) => [skillId, values[i] ?? 0]));
const totalOf = p => overallPosition(p.store.state.rpg.xp);
const same = (p, act, code) => { const before = p.store.state, writes = p.storage.writes, result = act(); assert.deepEqual([result.ok, result.code], [false, code]); assert.equal(p.store.state, before, `${code}: nothing changed`); assert.equal(p.storage.writes, writes); return result; };

/** The next free place on the desk, as the room itself finds it. */
function framePlacement(p, n) {
  const crafted = p.store.state.placements, placement = firstFrameSlot(piece(n), slot => !craftedPlacementError(slot, { crafted }));
  return craftedPlacementError(placement, { crafted }) ? null : placement;
}

test('levels: the skill curve of the game, five points at level 5, no next level at 20; the sum of four has its own curve and gives no points', () => {
  for (const [level, skillXp, points, total] of [[1, 0, 0, 0], [2, 100, 1, 200], [3, 300, 2, 600], [4, 600, 3, 1200], [5, 1000, 5, 2000], [10, 4500, 11, 9000], [20, 19000, 23, 38000]]) {
    for (const { skillId } of LIFE_SKILLS) {
      const at = skillPosition(skillId, skillXp);
      assert.deepEqual([at.level, at.points, at.from], [level, points, skillXp]);
      assert.equal(at.next, level === 20 ? null : 50 * level * (level + 1));
      if (skillXp) assert.equal(skillPosition(skillId, skillXp - 1).level, level - 1, 'one short of it');
      assert.equal(skillPosition(skillId, skillXp + 1).level, level);
    }
    const all = overallPosition(xpOf(total));
    assert.deepEqual([all.level, all.from, all.next], [level, total, level === OVERALL_LEVELS ? null : 100 * level * (level + 1)]);
    if (total) assert.equal(overallPosition(xpOf(0, total - 1)).level, level - 1);
  }
  assert.deepEqual([0, 199, 200, 599, 600, 90_000].map(xp => overallPosition(xpOf(xp)).title), [null, null, '생활 새내기', '생활 새내기', '캠퍼스 공방지기', '캠퍼스 공방지기']);
  assert.equal(skillPosition(LIFE_SKILL.MINING, 25_000).xp, 25_000, 'past the last level the XP is kept');
});

test('several levels at once give the points of all of them, once', () => {
  const q = player({ state: withRpg({ xp: xpOf(0, 90) }) }), { xp } = q.cut(log);
  assert.deepEqual([xp.amount, xp.first, xp.from, xp.to, xp.points], [20, 0, 1, 2, 1], 'whoever has XP there has had the first success');
  assert.equal(levelWords(xp), '벌목 Lv.2 · 1점 획득');
  const leap = freshGrowth();
  leap.xp[LIFE_SKILL.CRAFTING] = 90;
  assert.deepEqual(grantXp(leap, LIFE_SKILL.CRAFTING, 1000), { skillId: LIFE_SKILL.CRAFTING, amount: 1000, from: 1, to: 5, points: 5 });
  leap.xp[LIFE_SKILL.CRAFTING] = LIFE_XP_LIMIT - 5;
  assert.equal(grantXp(leap, LIFE_SKILL.CRAFTING, 80).amount, 5, 'never past what a number holds exactly');
});

test('the whole story: cushion, first wood and iron, first exhibition, both errands and a request of the day', () => {
  for (const oreFirst of [false, true]) {
    const p = player(), { store } = p, check = (what, xp, total, level, points, [bag, desk]) => {
      assert.deepEqual(p.xp(), xp, what);
      assert.deepEqual([totalOf(p).xp, totalOf(p).level], [total, level], what);
      assert.deepEqual(p.points(), points, what);
      assert.deepEqual([store.held(LIFE_ITEM.FRAME), store.state.placements.filter(entry => entry.itemId === LIFE_ITEM.FRAME).length], [bag, desk], what);
    };
    p.accept(LIFE_QUEST.ROOM);
    for (const node of fibres.slice(0, 4)) p.cut(node);
    p.make(FABRIC); p.make(FABRIC); p.make(CUSHION);
    check('cushion', [100, 0, 0, 100], 200, 2, [1, 0, 0, 1], [0, 0]);
    p.place(cushionAt(1));
    assert.ok(store.chooseGoal(LIFE_GOAL.FRAME));
    for (const node of oreFirst ? [ore, log] : [log, ore]) assert.equal(p.cut(node).xp.first, 80);
    p.learn(T.clean_cut);
    check('log, ore and a technique', [100, 100, 100, 100], 400, 2, [1, 0, 1, 1], [0, 0]);
    p.make(FRAME);
    const frame = framePlacement(p, 2);
    p.place(frame);
    assert.equal(p.hang(frame.id).firstExhibit, true);
    check('first exhibition', [100, 100, 100, 180], 480, 2, [1, 0, 1, 1], [0, 1]);
    assert.equal(p.ok(p.report(LIFE_QUEST.ROOM)).xp.amount, 20);
    check('first errand', [100, 100, 100, 200], 500, 2, [1, 0, 1, 1], [0, 1]);
    p.accept(LIFE_QUEST.CLUB);
    for (const node of oreFirst ? [ore, log] : [log, ore]) assert.equal(p.cut(node).xp.first, 0);
    const made = p.make(FRAME);
    check('second frame', [100, 120, 120, 280], 620, 3, [1, 0, 1, 1], [1, 1]);
    assert.equal(newTitle(store.state.rpg.xp, made.xp), '캠퍼스 공방지기');
    const room = JSON.stringify([store.state.placements, store.state.postcardByPlacementId]);
    assert.deepEqual(p.ok(p.report(LIFE_QUEST.CLUB)).handed, { itemId: LIFE_ITEM.FRAME, quantity: 1 });
    check('second errand', [100, 120, 120, 300], 640, 3, [1, 0, 1, 2], [0, 1]);
    assert.equal(JSON.stringify([store.state.placements, store.state.postcardByPlacementId]), room, 'the first work hangs where it hung');
    const day = dayKey(p.clock.at);
    p.ok(store.acceptDaily({ requestId: p.id(), questId: 'D1', day }));
    for (const node of fibres.slice(0, 4)) p.cut(node);
    p.ok(store.reportDaily({ requestId: p.id(), questId: 'D1', day }));
    check('request of the day', [220, 120, 120, 300], 760, 3, [1, 0, 1, 2], [0, 1]);
  }
});

test('dye gives as much as fabric, and the build five for each fabric however it is handed over', () => {
  for (const parts of [[4], [1, 3], [1, 1, 1, 1]]) {
    const p = player({ state: withRpg({}, { bag: { [LIFE_ITEM.FABRIC]: 4, [LIFE_ITEM.LEAF]: 3 } }) });
    for (const quantity of parts) p.ok(p.store.contribute({ requestId: p.id(), itemId: LIFE_ITEM.FABRIC, quantity }));
    assert.deepEqual(p.xp(), [0, 0, 0, 20]);
    p.make(DYE);
    assert.deepEqual(p.xp(), [0, 0, 0, 40]);
    assert.equal(p.cut(leaves[0]).xp.amount, 15);
  }
});

test('moving, turning, taking back, pictures, goals and tracking give no XP', () => {
  const p = player({ state: withRpg({}, { bag: { [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.FRAME]: 1 } }) }), { store } = p;
  p.accept(LIFE_QUEST.ROOM); store.track(LIFE_QUEST.ROOM); store.track(null);
  p.place(cushionAt(1)); p.place({ ...cushionAt(1), yaw: 90 });
  const frame = framePlacement(p, 2);
  p.place(frame); p.hang(frame.id); p.hang(frame.id, LIFE_POSTCARD_IDS[1]); p.hang(frame.id, null);
  p.ok(store.takeBack({ requestId: p.id(), placementId: frame.id }));
  store.chooseGoal(LIFE_GOAL.CUSHION);
  assert.deepEqual(p.xp(), [0, 0, 0, 0]);
});

test('twelve techniques: the basic one first, a point for each, and only the points of their own skill', () => {
  assert.equal(TECHNIQUES.length, 12);
  assert.ok(TECHNIQUES.every(({ techniqueId, cost }) => techniqueId.startsWith('trial.') && cost === 1));
  for (const { skillId } of LIFE_SKILLS) {
    const [basic, first, second] = techniquesOf(skillId), at = LIFE_SKILLS.findIndex(entry => entry.skillId === skillId);
    const having = (xp, learned = []) => player({ state: withRpg({ xp: xpOf(...[0, 1, 2, 3].map(i => i === at ? xp : 50_000)), learned }) });
    const wish = (p, techniqueId) => () => p.store.learn({ requestId: p.id(), techniqueId });
    let p = having(99);
    assert.equal(same(p, wish(p, basic.techniqueId), 'LEVEL_TOO_LOW').level, 2, 'the points of the other three do not help');
    p = having(100);
    assert.equal(same(p, wish(p, first.techniqueId), 'PREREQUISITE').requires, basic.techniqueId);
    p.learn(basic.techniqueId);
    same(p, wish(p, basic.techniqueId), 'ALREADY_LEARNED');
    same(p, wish(p, first.techniqueId), 'LEVEL_TOO_LOW');
    p = having(300, [basic.techniqueId]);
    p.learn(first.techniqueId);
    same(p, wish(p, second.techniqueId), 'NOT_ENOUGH_POINTS');
    p = having(600, [basic.techniqueId, first.techniqueId]);
    p.learn(second.techniqueId);
    assert.equal(freePoints(p.store.state.rpg, skillId), 0);
    assert.equal(canLearnSomething(p.store.state.rpg, skillId), false);
    // Given back: the points and nothing else, and the same three can be learned again but no more.
    const { xp, firsts } = p.store.state.rpg, bag = p.store.state.bag;
    const back = p.ok(p.store.unlearn({ requestId: p.id(), skillId }));
    assert.deepEqual([back.points, freePoints(p.store.state.rpg, skillId)], [3, 3]);
    assert.deepEqual([p.store.state.rpg.xp, p.store.state.rpg.firsts, p.store.state.bag], [xp, firsts, bag]);
    same(p, () => p.store.unlearn({ requestId: p.id(), skillId }), 'NOTHING_LEARNED');
    for (const { techniqueId } of [basic, second, first]) p.learn(techniqueId);
    assert.deepEqual(p.store.state.rpg.learned, techniquesOf(skillId).map(entry => entry.techniqueId));
  }
  const p = player();
  same(p, () => p.store.learn({ requestId: p.id(), techniqueId: 'life.fishing.anything' }), 'UNKNOWN_TECHNIQUE');
  same(p, () => p.store.unlearn({ requestId: p.id(), skillId: 'life.fishing' }), 'UNKNOWN_SKILL');
});

test('holding and growing back get shorter by the technique alone, and a plant that grows already keeps its time', () => {
  for (const [node, hold, regrow, basic, branch] of [[log, [1800, 1600], [60_000, 50_000], 'clean_cut', 'stump'], [ore, [1800, 1600], [60_000, 50_000], 'strike', 'vein'],
    [fibres[0], [1800, 1600], [60_000, 50_000], 'pick', 'sprout'], [leaves[0], [1300, 1100], [45_000, 35_000], 'pick', 'sprout']]) {
    const p = player({ state: withRpg({ xp: xpOf(600, 600, 600, 600) }) }), { store, clock } = p, times = () => { const { holdMs, regrowMs } = store.nodeRule(node.nodeId); return [holdMs, regrowMs]; };
    assert.deepEqual(times(), [hold[0], regrow[0]]);
    const first = p.cut(node), growing = first.readyAt;
    assert.equal(growing, clock.at + regrow[0]);
    p.learn(T[basic]);
    assert.deepEqual(times(), [hold[1], regrow[0]]);
    p.learn(T[branch]);
    assert.deepEqual(times(), [hold[1], regrow[1]]);
    assert.deepEqual([store.nodeReadyAt(node.nodeId), store.nodeRegrowMs(node.nodeId)], [growing, regrow[0]], 'what grows already is not touched');
    clock.at = growing;
    assert.equal(p.cut(node).readyAt, clock.at + regrow[1]);
    assert.equal(store.nodeRegrowMs(node.nodeId), regrow[1]);
    p.ok(store.unlearn({ requestId: p.id(), skillId: harvestPlan(store.state.rpg, node).skillId }));
    assert.deepEqual([times(), store.nodeRegrowMs(node.nodeId)], [[hold[0], regrow[0]], regrow[1]]);
    const again = readLifeState(p.storage.getItem(LIFE_LOOP_STORAGE_KEY), clock.at);
    assert.deepEqual([again.readyAt, again.rpg.growing], [store.state.readyAt, { [node.nodeId]: regrow[1] }], 'also after a reload');
  }
});

test('a harvest ends with the rule it was begun with, or not at all', () => {
  const p = player({ state: withRpg({ xp: xpOf(0, 100) }) }), { holdMs, regrowMs } = p.store.nodeRule(log.nodeId);
  p.learn(T.clean_cut);
  same(p, () => p.store.settleHarvest({ attemptId: p.id(), nodeId: log.nodeId, rule: { holdMs, regrowMs } }), 'EFFECT_CHANGED');
  const now = p.store.nodeRule(log.nodeId);
  p.ok(p.store.settleHarvest({ attemptId: p.id(), nodeId: log.nodeId, rule: { holdMs: now.holdMs, regrowMs: now.regrowMs } }));
});

test('every third harvest since learning gives one more of what it was, and is refused whole when that does not fit', () => {
  const p = player({ state: withRpg({ xp: xpOf(600), learned: [T.pick] }) }), { store } = p;
  p.cut(leaves[0]);
  p.learn(T.bundle);
  const got = [fibres[0], leaves[1], fibres[1], leaves[2], fibres[2], leaves[3]].map(node => { const { left, due } = harvestPlan(store.state.rpg, node).bonus, { grants: [grant], bonus, xp } = p.cut(node); return [left, due, grant.itemId, grant.quantity, bonus?.quantity ?? 0, xp.amount]; });
  assert.deepEqual(got, [[3, false, LIFE_ITEM.FIBER, 1, 0, 25], [2, false, LIFE_ITEM.LEAF, 1, 0, 15], [1, true, LIFE_ITEM.FIBER, 2, 1, 25],
    [3, false, LIFE_ITEM.LEAF, 1, 0, 15], [2, false, LIFE_ITEM.FIBER, 1, 0, 25], [1, true, LIFE_ITEM.LEAF, 2, 1, 15]], 'both plants count together; the extra gives no XP');
  // One place left and two to come: no part of it happens, and the turn is still there afterwards.
  for (const [node, id, skill, at] of [[log, LIFE_ITEM.TIMBER, 'split', 1], [ore, LIFE_ITEM.HARDWARE, 'sort', 2], [fibres[3], LIFE_ITEM.FIBER, 'bundle', 0]]) {
    const basic = { split: T.clean_cut, sort: T.strike, bundle: T.pick }[skill];
    const q = player({ state: withRpg({ xp: xpOf(...[0, 1, 2].map(i => i === at ? 600 : 0)), learned: [basic, T[skill]], counts: { [T[skill]]: 2 } }, { bag: { [id]: LIFE_STACK_LIMIT - 1 } }) });
    assert.equal(same(q, () => q.store.settleHarvest({ attemptId: q.id(), nodeId: node.nodeId }), 'BAG_FULL').itemId, id);
    const r = player({ state: withRpg({ ...q.store.state.rpg }, { bag: { [id]: LIFE_STACK_LIMIT - 2 } }) });
    assert.deepEqual([r.cut(node).grants[0].quantity, r.store.held(id), r.store.state.rpg.counts], [2, LIFE_STACK_LIMIT, { [T[skill]]: 0 }]);
  }
});

test('materials come back every fourth fabric, second cushion and second frame; all of the cost has to be there first', () => {
  for (const [recipeId, key, every, itemId, cost, output] of [[FABRIC, 'weave', 4, LIFE_ITEM.FIBER, { [LIFE_ITEM.FIBER]: 2 }, LIFE_ITEM.FABRIC],
    [CUSHION, 'sew', 2, LIFE_ITEM.FABRIC, { [LIFE_ITEM.FABRIC]: 2 }, LIFE_ITEM.CUSHION], [FRAME, 'plane', 2, LIFE_ITEM.TIMBER, { [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1 }, LIFE_ITEM.FRAME]]) {
    const rounds = every * 2, bag = Object.fromEntries(Object.entries(cost).map(([id, quantity]) => [id, quantity * rounds]));
    const learned = TECHNIQUES.map(entry => entry.techniqueId).filter(id => id === T.weave || id === T[key]);
    const p = player({ state: withRpg({ xp: xpOf(0, 0, 0, 600), learned }, { bag: { ...bag, [LIFE_ITEM.LEAF]: 3 } }) });
    p.make(DYE); // another recipe does not count
    for (let k = 1; k <= rounds; k++) {
      const { returned } = craftPlan(p.store.state.rpg, recipeId), before = p.store.held(itemId), receipt = p.make(recipeId);
      assert.deepEqual([returned.left, returned.due, returned.itemId], [every - (k - 1) % every, k % every === 0, itemId]);
      assert.equal(receipt.returned?.quantity ?? 0, k % every ? 0 : 1);
      assert.equal(p.store.held(itemId), before - cost[itemId] + (k % every ? 0 : 1));
    }
    assert.equal(p.store.held(output), rounds);
    // One short of the cost is refused although one would have come back.
    const q = player({ state: withRpg({ xp: xpOf(0, 0, 0, 600), learned, counts: { [T[key]]: every - 1 } }, { bag: { ...cost, [itemId]: cost[itemId] - 1 } }) });
    same(q, () => q.store.craft({ requestId: q.id(), recipeId }), 'NOT_ENOUGH');
    // A full stack of the material: two go, one comes back, nothing overflows.
    const r = player({ state: withRpg({ xp: xpOf(0, 0, 0, 600), learned, counts: { [T[key]]: every - 1 } }, { bag: { ...cost, [itemId]: LIFE_STACK_LIMIT } }) });
    r.make(recipeId);
    assert.equal(r.store.held(itemId), LIFE_STACK_LIMIT - cost[itemId] + 1);
  }
});

test('giving techniques back starts their turns again at nothing', () => {
  const p = player({ state: withRpg({ xp: xpOf(0, 600), learned: [T.clean_cut, T.split], counts: { [T.split]: 2 } }) });
  p.ok(p.store.unlearn({ requestId: p.id(), skillId: LIFE_SKILL.WOODCUTTING }));
  p.learn(T.clean_cut); p.learn(T.split);
  assert.equal(harvestPlan(p.store.state.rpg, log).bonus.left, 3);
});

test('a refused or repeated wish changes nothing, and one key means one wish', () => {
  const p = player({ state: withRpg({ xp: xpOf(0, 600) }) }), { store } = p;
  const wishes = [['learn', { techniqueId: T.clean_cut }, { techniqueId: T.stump }], ['unlearn', { skillId: LIFE_SKILL.WOODCUTTING }, { skillId: LIFE_SKILL.MINING }], ['acceptQuest', { questId: 'Q1' }, { questId: 'Q2' }]];
  for (const [name, wish, other] of wishes) {
    const first = store[name]({ requestId: `k-${name}`, ...wish }), state = store.state, writes = p.storage.writes, heard = p.heard.length;
    assert.equal(first.ok, true, name);
    const again = store[name]({ requestId: `k-${name}`, ...wish });
    assert.deepEqual([again.ok, again.replayed, again.receipt], [true, true, first.receipt]);
    assert.deepEqual(store[name]({ requestId: `k-${name}`, ...other }), { ok: false, code: 'KEY_REUSED' });
    assert.deepEqual([store.state === state, p.storage.writes, p.heard.length], [true, writes, heard]);
  }
});

// ---- errands -------------------------------------------------------------------------------------------------
/** A room as the stage before this one leaves it: a cushion, a frame with a picture, no word of growth. */
function before(extra = {}) {
  const p = player({ state: { ...freshLifeState(START), bag: { [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.FRAME]: 1 } } });
  p.place(cushionAt(1)); p.store.chooseGoal(LIFE_GOAL.FRAME);
  const frame = framePlacement(p, 2);
  p.place(frame); p.hang(frame.id, LIFE_POSTCARD_IDS[2]);
  const { rpg, ...state } = p.store.state;
  return JSON.parse(JSON.stringify({ ...state, ...extra }));
}
test('an entry of the stage before keeps all it has, gets no XP for the past, and may report the first errand at once', () => {
  for (const extra of [{}, { milestones: { startedAt: START, firstPlacedAt: START }, receipts: [] }]) {
    const old = before(extra), p = player({ state: old }), { store } = p;
    for (const name of ['goal', 'awaitingGoal', 'bag', 'readyAt', 'placements', 'postcardByPlacementId', 'project']) if (!(extra.milestones && name === 'awaitingGoal')) assert.deepEqual(store.state[name], old[name], name);
    assert.deepEqual([p.xp(), store.state.rpg.quests.Q1.acceptedAt], [[0, 0, 0, 0], null]);
    assert.equal(questStatus(store.state, 'Q1'), 'OFFERED', 'nothing is accepted by itself');
    p.accept('Q1');
    assert.equal(questStatus(store.state, 'Q1'), 'READY', 'neither the cushion nor the frame has to be made again');
    assert.deepEqual([p.ok(p.report('Q1')).xp.amount, p.xp()], [20, [0, 0, 0, 20]]);
  }
});

test('the first errand is reported once, whatever happens to the room and however many receipts are forgotten', () => {
  const p = player({ state: before() }), { store } = p;
  same(p, () => p.report('Q1'), 'STALE_QUEST');
  p.accept('Q1');
  same(p, () => store.acceptQuest({ requestId: p.id(), questId: 'Q1' }), 'ALREADY_ACCEPTED');
  same(p, () => store.acceptQuest({ requestId: p.id(), questId: 'Q2' }), 'QUEST_LOCKED');
  p.ok(store.takeBack({ requestId: p.id(), placementId: piece(2) }));
  assert.equal(questStatus(store.state, 'Q1'), 'READY', 'what was exhibited was exhibited');
  const { acceptedAt } = store.state.rpg.quests.Q1, key = 'report-once', paid = p.ok(store.reportQuest({ requestId: key, questId: 'Q1', acceptedAt }));
  assert.deepEqual(store.reportQuest({ requestId: key, questId: 'Q1', acceptedAt }), { ok: true, replayed: true, receipt: paid });
  same(p, () => p.report('Q1'), 'ALREADY_REPORTED');
  for (let k = 0; k < LIFE_RECEIPT_LIMIT + 5; k++) p.place({ ...cushionAt(1), yaw: k % 2 * 90 });
  assert.equal(store.state.receipts.some(entry => entry.key === key), false);
  same(p, () => store.reportQuest({ requestId: key, questId: 'Q1', acceptedAt }), 'ALREADY_REPORTED');
  const reloaded = createLifeLoopStore({ storage: p.storage, now: () => p.clock.at });
  assert.equal(reloaded.reportQuest({ requestId: key, questId: 'Q1', acceptedAt }).code, 'ALREADY_REPORTED');
  // The first success of the axe is remembered just as long.
  const q = player();
  q.cut(log);
  for (let k = 0; k < LIFE_RECEIPT_LIMIT / 2; k++) { q.cut(fibres[0]); q.cut(fibres[1]); q.make(FABRIC); }
  assert.equal(q.cut(log).xp.first, 0);
});

/** The second errand accepted, with the first work on the desk. */
function atClub(bag = {}) {
  const p = player({ state: before() });
  p.accept('Q1'); p.ok(p.report('Q1')); p.accept('Q2');
  if (Object.keys(bag).length) { const next = JSON.parse(JSON.stringify(p.store.state)); next.bag = bag; return player({ state: next }); }
  return p;
}
test('the club gets a frame made for it, out of the bag, and never the last one or one from the room', () => {
  // A second frame from before the errand is no new one.
  let p = atClub({ [LIFE_ITEM.FRAME]: 1, [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1 });
  same(p, () => p.report('Q2'), 'NOT_DONE');
  p.make(FRAME);
  assert.equal(questStatus(p.store.state, 'Q2'), 'READY');
  // Both in the room: one has to be taken back by hand.
  p = atClub({ [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1 });
  p.make(FRAME);
  const second = framePlacement(p, 3);
  p.place(second);
  same(p, () => p.report('Q2'), 'NOT_DONE');
  p.store.track('Q2');
  assert.equal(currentLifeStep(p.store.state, p.clock.at).id, LIFE_STEP.TAKE);
  // Only one there is at all: it stays with its owner.
  const lone = atClub({ [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1 });
  lone.make(FRAME);
  const only = player({ state: { ...JSON.parse(JSON.stringify(lone.store.state)), placements: [cushionAt(1)], postcardByPlacementId: {} } });
  assert.equal(only.store.held(LIFE_ITEM.FRAME), 1);
  same(only, () => only.report('Q2'), 'NOT_DONE');
  // Taken back and handed over, twice asked, once done.
  p.ok(p.store.takeBack({ requestId: p.id(), placementId: second.id }));
  const { acceptedAt } = p.store.state.rpg.quests.Q2, room = p.store.state.placements, art = p.store.state.postcardByPlacementId;
  const wish = { requestId: 'hand-over', questId: 'Q2', acceptedAt }, xp = p.xp()[3];
  p.ok(p.store.reportQuest(wish));
  assert.equal(p.store.reportQuest(wish).replayed, true);
  same(p, () => p.store.reportQuest({ ...wish, requestId: 'hand-over-again' }), 'ALREADY_REPORTED');
  assert.deepEqual([p.store.held(LIFE_ITEM.FRAME), p.xp()[3], p.store.state.placements, p.store.state.postcardByPlacementId], [0, xp + 20, room, art]);
  assert.equal(dailyStatus(p.store.state, p.clock.at), 'OFFERED', 'now there is something every day');
});

test('a question that stayed open over a new beginning of the practice reports nothing', () => {
  const p = atClub(), { acceptedAt } = p.store.state.rpg.quests.Q2;
  p.store.reset();
  assert.deepEqual([p.xp(), p.store.state.rpg.learned, p.store.state.rpg.quests.Q1.acceptedAt], [[0, 0, 0, 0], [], null], 'growth and errands go with the rest');
  same(p, () => p.store.reportQuest({ requestId: p.id(), questId: 'Q2', acceptedAt }), 'STALE_QUEST');
});

function withDaily(at = START, bag = {}) {
  const p = atClub(), state = JSON.parse(JSON.stringify(p.store.state));
  Object.assign(state.rpg.quests.Q2, { madeAt: START, reportedAt: START });
  return player({ state: { ...state, bag }, at });
}
test('each request of the day counts what it names, after accepting, and pays twenty in its own skill once', () => {
  const work = {
    D1: [p => p.cut(fibres[0]), p => p.cut(fibres[1]), p => p.cut(fibres[2]), p => p.cut(fibres[3])],
    D2: [p => p.cut(ore), p => p.cut(log)], D3: [p => p.make(FABRIC), p => p.make(FABRIC)]
  };
  for (const { questId, skillId } of DAILY_QUESTS) {
    const p = withDaily(START, { [LIFE_ITEM.FIBER]: 10 }), { store } = p, day = dayKey(START);
    work[questId][0](p); // before accepting: does not count
    p.clock.at = START + 5 * MINUTE;
    p.ok(store.acceptDaily({ requestId: p.id(), questId, day }));
    for (const other of DAILY_QUESTS) same(p, () => store.acceptDaily({ requestId: p.id(), questId: other.questId, day }), 'ALREADY_ACCEPTED');
    p.cut(leaves[0]);
    same(p, () => store.reportDaily({ requestId: p.id(), questId, day }), 'NOT_DONE');
    for (const act of work[questId]) act(p);
    const bag = store.state.bag, xp = store.state.rpg.xp[skillId], wish = { requestId: 'paid', questId, day };
    assert.equal(p.ok(store.reportDaily(wish)).xp.skillId, skillId);
    assert.equal(store.reportDaily(wish).replayed, true);
    same(p, () => store.reportDaily({ ...wish, requestId: 'paid-again' }), 'ALREADY_REPORTED');
    assert.deepEqual([store.state.rpg.xp[skillId], store.state.bag], [xp + 20, bag], 'nothing is handed over');
    assert.equal(dailyStatus(store.state, p.clock.at), 'REPORTED');
  }
  const p = player();
  same(p, () => p.store.acceptDaily({ requestId: p.id(), questId: 'D1', day: dayKey(START) }), 'QUEST_LOCKED');
});

test('midnight in Korea closes the day to the millisecond, and a clock set back does not open it again', () => {
  const last = Date.parse('2027-01-01T14:59:59.999Z'), next = Date.parse('2027-01-01T15:00:00.000Z');
  assert.deepEqual([last, next].map(dayKey), ['2027-01-01', '2027-01-02']);
  const ready = () => { const p = withDaily(START), day = '2027-01-01'; p.ok(p.store.acceptDaily({ requestId: p.id(), questId: 'D1', day })); for (const node of fibres.slice(0, 4)) p.cut(node); p.store.track(TRACK_DAILY); return p; };
  const wish = p => ({ requestId: p.id(), questId: 'D1', day: '2027-01-01' });
  const intime = ready();
  intime.clock.at = last;
  assert.equal(p20(intime.store.reportDaily(wish(intime))), 20);
  const p = ready(), { store, clock } = p, xp = p.xp();
  clock.at = next;
  assert.equal(same(p, () => store.reportDaily(wish(p)), 'DAY_CHANGED').day, '2027-01-02', 'the button of the day before');
  assert.equal(store.observeDay(), true);
  assert.deepEqual([store.state.rpg.daily.expired, store.state.rpg.daily.questId, store.state.rpg.tracking], [{ questId: 'D1', day: '2027-01-01' }, null, null]);
  assert.equal(store.observeDay(), false);
  clock.at = next + 1000;
  same(p, () => store.acceptDaily({ requestId: p.id(), questId: 'D2', day: '2027-01-01' }), 'DAY_CHANGED');
  p.ok(store.acceptDaily({ requestId: p.id(), questId: 'D2', day: '2027-01-02' }));
  clock.at = last - 1999;
  assert.equal(dailyStatus(store.state, clock.at), 'CLOCK_BACK');
  same(p, () => store.reportDaily(wish(p)), 'CLOCK_BACK');
  same(p, () => store.acceptDaily({ requestId: p.id(), questId: 'D1', day: '2027-01-01' }), 'CLOCK_BACK');
  assert.deepEqual(p.xp(), xp, 'nothing was paid for the day before');
  // Work of the next day neither ends the old request nor counts for it.
  const late = ready();
  late.clock.at = next + 30 * MINUTE;
  late.cut(fibres[4]);
  assert.deepEqual([late.store.state.rpg.daily.questId, late.store.state.rpg.daily.expired?.questId], [null, 'D1']);
});
const p20 = result => result.receipt?.xp.amount;

test('the day does not depend on the time zone of the browser', () => {
  const zone = process.env.TZ;
  try {
    for (const TZ of ['America/Los_Angeles', 'Pacific/Kiritimati', 'Asia/Seoul', 'UTC']) { process.env.TZ = TZ; assert.equal(dayKey(Date.parse('2027-01-01T15:00:00.000Z')), '2027-01-02', TZ); }
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});

test('tracking leads along an errand without choosing for the player, and lets go for the first look at the picture', () => {
  const p = player(), { store, clock } = p, now = () => { const { id, quest } = currentLifeStep(store.state, clock.at); return [id, quest ?? null]; };
  assert.deepEqual([store.track('Q2'), store.track(TRACK_DAILY)], [false, false], 'nothing that is still locked');
  assert.ok(store.track('Q1'));
  assert.deepEqual(now(), [LIFE_STEP.REPORT, 'Q1'], 'what is offered is handed out at the gate');
  store.track(null);
  p.accept('Q1');
  assert.equal(store.state.rpg.tracking, null, 'accepting is not tracking');
  assert.ok(store.track('Q1'));
  assert.deepEqual(now(), [LIFE_STEP.GATHER, 'Q1']);
  for (const node of fibres.slice(0, 4)) p.cut(node);
  p.make(FABRIC); p.make(FABRIC); p.make(CUSHION); p.place(cushionAt(1));
  assert.deepEqual([now(), store.state.goal], [[LIFE_STEP.CHOOSE, 'Q1'], LIFE_GOAL.BUILD]);
  store.chooseGoal(LIFE_GOAL.FRAME);
  assert.deepEqual([now(), store.state.rpg.tracking], [[LIFE_STEP.SUPPLIES, 'Q1'], 'Q1']);
  p.cut(log); p.cut(ore); p.make(FRAME);
  assert.deepEqual(now(), [LIFE_STEP.PLACE, 'Q1']);
  const frame = framePlacement(p, 2);
  p.place(frame);
  assert.deepEqual(now(), [LIFE_STEP.DISPLAY, 'Q1']);
  p.hang(frame.id);
  assert.deepEqual([store.state.awaitingGoal, store.state.rpg.tracking, now()], [true, null, [LIFE_STEP.CHOOSE, null]]);
  assert.ok(store.track('Q1'));
  assert.deepEqual([now(), store.state.awaitingGoal], [[LIFE_STEP.REPORT, 'Q1'], true]);
  p.ok(p.report('Q1'));
  assert.deepEqual(now(), [LIFE_STEP.CHOOSE, null], 'after the report the next goal is still to be chosen');
  p.accept('Q2'); store.track('Q2');
  assert.deepEqual(now(), [LIFE_STEP.SUPPLIES, 'Q2']);
  store.chooseGoal(LIFE_GOAL.BUILD);
  assert.deepEqual([store.state.rpg.tracking, questStatus(store.state, 'Q2')], [null, 'ACTIVE'], 'another goal takes the chip, the errand stays');
});

test('what the senior has for the player is told from the ledger', () => {
  const p = player({ state: before() });
  assert.equal(seniorHas(p.store.state, p.clock.at), 'OFFERED');
  p.accept('Q1');
  assert.equal(seniorHas(p.store.state, p.clock.at), 'READY');
  p.ok(p.report('Q1')); p.accept('Q2');
  assert.equal(seniorHas(p.store.state, p.clock.at), null);
});

test('a broken part about growth costs only itself; impossible numbers, techniques and dates are dropped', () => {
  const old = before();
  for (const rpg of [null, 7, 'x', [], { xp: 5, learned: {}, quests: [], daily: 'no', tracking: {} }, { xp: xpOf(-1, 1.5, NaN, '9'), firsts: 3, counts: [], growing: 'x' }]) {
    const state = readLifeState(JSON.stringify({ ...old, rpg }), START + 1);
    for (const name of ['bag', 'placements', 'postcardByPlacementId', 'goal', 'milestones']) assert.deepEqual(state[name], old[name], name);
    assert.deepEqual(state.rpg, freshLifeState(START).rpg);
  }
  const growth = readGrowth({ xp: xpOf(100, 300, 9e15, 0), learned: [T.pick, T.bundle, T.split, T.clean_cut, T.stump, 'trial.magic', T.weave], counts: { [T.split]: 2, [T.bundle]: 1, x: 4 } });
  assert.deepEqual(growth.learned, [T.pick, T.clean_cut, T.stump], 'level, basic technique and points; the catalog decides which branch comes first');
  assert.deepEqual([growth.xp[LIFE_SKILL.MINING], growth.counts], [LIFE_XP_LIMIT, {}]);
  assert.deepEqual(readQuests({ quests: { Q2: { acceptedAt: 5, reportedAt: 6 } }, daily: { day: '2027-01-01', questId: 'D1', acceptedAt: 7 }, tracking: 'Q2' }), freshLifeState(START).rpg && readQuests({}), 'the second errand and the day need the first');
  const paid = readQuests({ quests: { Q1: { reportedAt: 5 } } });
  assert.deepEqual(paid.quests.Q1, { acceptedAt: 5, reportedAt: 5 }, 'what was paid stays paid');
});

test('full storage keeps this visit alive in memory and says so', () => {
  const p = player();
  p.storage.full = true;
  p.accept('Q1');
  assert.deepEqual([p.store.persistent, questStatus(p.store.state, 'Q1')], [false, 'ACTIVE']);
});

test('a window that lost its own change puts it back with the growth that belongs to it, once', () => {
  const storage = memoryStorage(), windows = [0, 1].map(() => { const target = new EventTarget(); return { target, store: createLifeLoopStore({ storage, now: () => START + 1000, windowRef: target }) }; });
  storage.setItem(LIFE_LOOP_STORAGE_KEY, JSON.stringify(freshLifeState(START)));
  for (const { store } of windows) store.observeDay();
  const [a, b] = windows, old = storage.getItem(LIFE_LOOP_STORAGE_KEY);
  assert.ok(a.store.settleHarvest({ attemptId: 'a', nodeId: log.nodeId }).ok);
  storage.setItem(LIFE_LOOP_STORAGE_KEY, old); // the other one had hung with the old entry
  assert.ok(b.store.settleHarvest({ attemptId: 'b', nodeId: fibres[0].nodeId }).ok);
  a.target.dispatchEvent(Object.assign(new Event('storage'), { key: LIFE_LOOP_STORAGE_KEY }));
  assert.deepEqual(LIFE_SKILLS.map(({ skillId }) => a.store.state.rpg.xp[skillId]), [25, 100, 0, 0]);
  a.target.dispatchEvent(Object.assign(new Event('storage'), { key: LIFE_LOOP_STORAGE_KEY }));
  assert.deepEqual(LIFE_SKILLS.map(({ skillId }) => a.store.state.rpg.xp[skillId]), [25, 100, 0, 0]);
});

test('frames are neither made of nothing nor lost: bag, room and club together are what there was and what was made', () => {
  const p = player(), { store } = p, count = () => store.held(LIFE_ITEM.FRAME) + store.state.placements.filter(entry => entry.itemId === LIFE_ITEM.FRAME).length;
  let made = 0, handed = 0;
  p.accept('Q1');
  for (let round = 0; round < 20; round++) {
    p.cut(log); p.cut(ore); p.make(FRAME); made++;
    if (!round) for (const node of fibres.slice(0, 4)) p.cut(node);
    if (!round) { p.make(FABRIC); p.make(FABRIC); p.make(CUSHION); p.place(cushionAt(1)); }
    const frame = store.state.placements.length < CRAFTED_PLACEMENT_LIMIT ? framePlacement(p, 10 + round) : null;
    if (frame) { p.place(frame); p.hang(frame.id, LIFE_POSTCARD_IDS[round % 4]); }
    if (round % 3 === 2) { const last = store.state.placements.findLast(entry => entry.itemId === LIFE_ITEM.FRAME && entry.id !== piece(10)); if (last) p.ok(store.takeBack({ requestId: p.id(), placementId: last.id })); }
    if (questStatus(store.state, 'Q1') === 'READY') { p.ok(p.report('Q1')); p.accept('Q2'); }
    else if (questStatus(store.state, 'Q2') === 'READY') { p.ok(p.report('Q2')); handed++; }
    assert.equal(count() + handed, made, `round ${round}`);
    assert.ok(Object.keys(store.state.postcardByPlacementId).every(id => store.state.placements.some(entry => entry.id === id && entry.itemId === LIFE_ITEM.FRAME)));
  }
  assert.deepEqual([made, handed, store.state.placements.some(entry => entry.id === piece(10))], [20, 1, true]);
});

test('a technique says what it changes in numbers', () => {
  const words = Object.fromEntries(TECHNIQUES.map(entry => { const { before, after } = effectWords(entry, LIFE_NODES); return [entry.techniqueId.split('.').at(-1), `${before} → ${after}`]; }));
  assert.equal(words.clean_cut, '1.8초 → 1.6초');
  assert.equal(words.stump, '60초 → 50초');
  assert.equal(words.pick, '섬유풀 1.8초 · 낙엽 더미 1.3초 → 섬유풀 1.6초 · 낙엽 더미 1.1초');
  assert.equal(words.bundle, '언제나 1개 → 3번째마다 2개');
  assert.equal(words.weave, '없음 → 4번째마다 1개');
  assert.equal(learningProblem(freshGrowth(), T.pick).code, 'LEVEL_TOO_LOW');
});

test('a non-string tracking value cannot select a quest or break the next step', () => {
  for (const tracking of [['Q1'], { toString: null }, ['DAILY']]) {
    const state = before();
    state.rpg = { quests: { Q1: { acceptedAt: START } }, tracking };
    const read = readLifeState(JSON.stringify(state), START);
    assert.equal(read.rpg.tracking, null);
    assert.doesNotThrow(() => currentLifeStep(read, START));
    assert.deepEqual(read.placements, state.placements);
    assert.deepEqual(read.postcardByPlacementId, state.postcardByPlacementId);
    assert.equal(player({ state: read }).store.track(tracking), false);
  }
});

test('invalid dates cannot lock tomorrow or reopen a paid day when its timestamp survives', () => {
  const quests = { Q1: { reportedAt: START - 2 }, Q2: { reportedAt: START - 1 } };
  const read = daily => readQuests({ quests, daily });
  for (const day of ['2027-02-29', '2027-13-40', '9999-99-99', '2028-02-30']) {
    assert.equal(read({ day }).daily.day, null);
    const paid = read({ day, questId: 'D2', reportedAt: START });
    assert.equal(paid.daily.day, '2027-01-01');
    assert.equal(dailyStatus({ rpg: paid }, START), 'REPORTED');
    const accepted = read({ day, questId: 'D3', acceptedAt: START, done: { weave: 1 } });
    assert.equal(accepted.daily.day, '2027-01-01');
    assert.deepEqual(accepted.daily.done, { weave: 1 });
  }
  assert.equal(read({ day: '2028-02-29' }).daily.day, '2028-02-29');
  assert.equal(read({ day: 'invalid', questId: 'D1', reportedAt: 1e100 }).daily.day, null);
});
