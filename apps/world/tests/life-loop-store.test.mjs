import test from 'node:test';
import assert from 'node:assert/strict';
import { LIFE_GOAL, LIFE_ITEM, LIFE_POSTCARD_IDS, LIFE_PROJECT, LIFE_RECIPE_BY_ID, LIFE_STACK_LIMIT } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODES, LIFE_NODE_KIND } from '../src/life-loop/life-loop-places.js';
import { CRAFTED_PLACEMENT_LIMIT, craftedBox, craftedPlacementAt, craftedPlacementError } from '../src/life-loop/crafted-furniture-rules.js';
import { createLifeLoopStore, freshLifeState, LIFE_LOOP_STORAGE_KEY, LIFE_LOOP_VERSION, LIFE_RECEIPT_LIMIT, readLifeState } from '../src/life-loop/life-loop-store.js';

const fibres = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER), leaves = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.LEAF);
const FABRIC = 'recipe.plant_fiber_fabric', CUSHION = 'recipe.fabric_cushion', DYE = 'recipe.campus_leaf_dye';
const START = 1_760_000_000_000;

function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return { writes: 0, getItem: key => map.get(key) ?? null, setItem(key, value) { this.writes++; map.set(key, String(value)); }, removeItem: key => map.delete(key), keys: () => [...map.keys()] };
}
function ledger({ storage = memoryStorage(), bag = null, at = START, ...rest } = {}) {
  const clock = { at }, heard = [];
  if (bag) storage.setItem(LIFE_LOOP_STORAGE_KEY, JSON.stringify({ ...freshLifeState(at), bag }));
  const store = createLifeLoopStore({ storage, now: () => clock.at, ...rest });
  store.subscribe(change => heard.push(change.type));
  let n = 0;
  return { store, storage, clock, heard, id: () => `t-${++n}` };
}
const piece = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`; // the room only takes ids of this shape
const cushionAt = (n, x, z, yaw = 0, surface = 'floor') => ({ id: piece(n), itemId: LIFE_ITEM.CUSHION, surface, x, z, yaw });

test('gathering, weaving, crafting and placing go through with one receipt each', () => {
  const { store, clock, heard, id } = ledger();
  for (const node of fibres.slice(0, 4)) {
    const result = store.settleHarvest({ attemptId: id(), nodeId: node.nodeId });
    assert.equal(result.ok, true);
    assert.deepEqual(result.receipt.grants, [{ itemId: LIFE_ITEM.FIBER, quantity: 1 }]);
    assert.equal(result.receipt.readyAt, clock.at + node.regrowMs);
  }
  assert.equal(store.held(LIFE_ITEM.FIBER), 4);
  assert.ok(store.craft({ requestId: id(), recipeId: FABRIC }).ok && store.craft({ requestId: id(), recipeId: FABRIC }).ok);
  assert.deepEqual(store.state.bag, { [LIFE_ITEM.FABRIC]: 2 }, 'used up means gone from the bag');
  clock.at += 1000;
  assert.ok(store.craft({ requestId: id(), recipeId: CUSHION }).ok);
  assert.deepEqual(store.state.bag, { [LIFE_ITEM.CUSHION]: 1 });
  const placed = store.place({ requestId: id(), placement: cushionAt(1, -1.5, -.25) });
  assert.deepEqual([placed.ok, placed.receipt.moved], [true, false]);
  assert.deepEqual(store.state.bag, {});
  assert.deepEqual(store.state.placements, [cushionAt(1, -1.5, -.25)]);
  const { startedAt, firstHarvestAt, firstCushionAt, firstPlacedAt } = store.state.milestones;
  assert.deepEqual([startedAt, firstHarvestAt, firstCushionAt, firstPlacedAt], [START, START, START + 1000, START + 1000]);
  assert.deepEqual(heard, ['HARVEST', 'HARVEST', 'HARVEST', 'HARVEST', 'CRAFT', 'CRAFT', 'CRAFT', 'PLACE']);
});

test('the same key again gives the same receipt and nothing else; a key cannot be used for a second wish', () => {
  const { store, storage, heard } = ledger({ bag: { [LIFE_ITEM.FIBER]: 6, [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.FABRIC]: 3 } });
  const wishes = [
    ['harvest', key => store.settleHarvest({ attemptId: key, nodeId: fibres[0].nodeId }), key => store.settleHarvest({ attemptId: key, nodeId: fibres[1].nodeId })],
    ['craft', key => store.craft({ requestId: key, recipeId: FABRIC }), key => store.craft({ requestId: key, recipeId: CUSHION })],
    ['contribute', key => store.contribute({ requestId: key, itemId: LIFE_ITEM.FABRIC, quantity: 1 }), key => store.contribute({ requestId: key, itemId: LIFE_ITEM.FABRIC, quantity: 2 })],
    ['place', key => store.place({ requestId: key, placement: cushionAt(1, -1.5, -.25) }), key => store.place({ requestId: key, placement: cushionAt(1, -2, -1) })],
    ['take back', key => store.takeBack({ requestId: key, placementId: piece(1) }), key => store.takeBack({ requestId: key, placementId: piece(2) })]
  ];
  for (const [name, wish, other] of wishes) {
    const first = wish(name.replace(' ', '-')), state = store.state, writes = storage.writes, told = heard.length;
    assert.equal(first.ok, true, name);
    for (let k = 0; k < 3; k++) {
      const again = wish(name.replace(' ', '-'));
      assert.deepEqual([again.ok, again.replayed], [true, true], name);
      assert.deepEqual(again.receipt, first.receipt, name);
    }
    assert.deepEqual(other(name.replace(' ', '-')), { ok: false, code: 'KEY_REUSED' }, name);
    assert.equal(store.state, state, `${name}: nothing changed`);
    assert.deepEqual([storage.writes, heard.length], [writes, told], `${name}: nothing was written or announced`);
  }
  for (const key of [undefined, null, '', 'has space', 'x'.repeat(200), 7]) assert.deepEqual(store.craft({ requestId: key, recipeId: FABRIC }), { ok: false, code: 'INVALID_KEY' });
});

test('a refused wish changes nothing, leaves no receipt and may be tried again under the same key', () => {
  const { store, clock, id } = ledger({ bag: { [LIFE_ITEM.FIBER]: LIFE_STACK_LIMIT, [LIFE_ITEM.LEAF]: 2, [LIFE_ITEM.FABRIC]: 1 } });
  const before = store.state;
  const refusals = [
    [store.settleHarvest({ attemptId: id(), nodeId: fibres[0].nodeId }), 'BAG_FULL'], [store.settleHarvest({ attemptId: id(), nodeId: 'gathering.practice_yard.nowhere' }), 'UNKNOWN_NODE'], [store.settleHarvest({ attemptId: id() }), 'UNKNOWN_NODE'],
    [store.craft({ requestId: id(), recipeId: DYE }), 'NOT_ENOUGH'], [store.craft({ requestId: id(), recipeId: CUSHION }), 'NOT_ENOUGH'], [store.craft({ requestId: id(), recipeId: 'recipe.free_gold' }), 'UNKNOWN_RECIPE'],
    [store.contribute({ requestId: id(), itemId: LIFE_ITEM.LEAF, quantity: 1 }), 'NOT_NEEDED'], [store.contribute({ requestId: id(), itemId: LIFE_ITEM.TIMBER, quantity: 1 }), 'NOT_NEEDED'],
    [store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 5 }), 'OVER_NEED'], [store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 2 }), 'NOT_ENOUGH'],
    ...[0, -1, 1.5, NaN, '1', undefined].map(quantity => [store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity }), 'INVALID_QUANTITY']),
    [store.place({ requestId: id(), placement: cushionAt(1, -1.5, -.25) }), 'NOT_ENOUGH'], [store.takeBack({ requestId: id(), placementId: piece(1) }), 'NOT_PLACED']
  ];
  for (const [result, code] of refusals) assert.deepEqual([result.ok, result.code], [false, code]);
  assert.equal(refusals[8][0].remaining, 4, 'it says how much is needed');
  assert.equal(store.state, before);
  assert.equal(store.state.receipts.length, 0);
  assert.equal(store.craft({ requestId: 'again', recipeId: CUSHION }).ok, false);
  assert.ok(store.craft({ requestId: id(), recipeId: FABRIC }).ok);
  clock.at += 5;
  assert.equal(store.craft({ requestId: 'again', recipeId: CUSHION }).ok, true, 'a refusal does not use the key up');
});

test('a harvested plant stays empty for its own time, for this player alone', () => {
  const { store, clock, id } = ledger(), [fibre] = fibres, [leaf] = leaves;
  assert.equal(store.nodeReady(fibre.nodeId), true);
  store.settleHarvest({ attemptId: id(), nodeId: fibre.nodeId });
  store.settleHarvest({ attemptId: id(), nodeId: leaf.nodeId });
  assert.deepEqual([store.nodeReady(fibre.nodeId), store.nodeReady(leaf.nodeId), store.nodeReady(fibres[1].nodeId)], [false, false, true]);
  clock.at = START + leaf.regrowMs;
  assert.deepEqual([store.nodeReady(fibre.nodeId), store.nodeReady(leaf.nodeId)], [false, true]);
  clock.at = START + fibre.regrowMs - 1;
  assert.equal(store.settleHarvest({ attemptId: id(), nodeId: fibre.nodeId }).code, 'NODE_EMPTY');
  clock.at++;
  assert.equal(store.settleHarvest({ attemptId: id(), nodeId: fibre.nodeId }).ok, true);
  assert.equal(store.held(LIFE_ITEM.FIBER), 2);
});

test('the rehearsal takes only what it still needs and finishes exactly once', () => {
  const { store, id, heard, clock } = ledger({ bag: { [LIFE_ITEM.FABRIC]: 9 } });
  assert.deepEqual(store.state.project.received, LIFE_PROJECT.start.received);
  const part = store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 3 });
  assert.deepEqual([part.receipt.stageFinished, part.receipt.projectFinished, store.state.project.received[LIFE_ITEM.FABRIC]], [null, false, 11]);
  const over = store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 2 });
  assert.deepEqual([over.code, over.remaining, store.held(LIFE_ITEM.FABRIC)], ['OVER_NEED', 1, 6], 'more than is needed is refused as a whole');
  clock.at += 60;
  const last = store.contribute({ requestId: 'last', itemId: LIFE_ITEM.FABRIC, quantity: 1 });
  assert.deepEqual([last.receipt.stageFinished, last.receipt.projectFinished], [3, true]);
  assert.deepEqual([store.state.project.finishedAt, store.state.milestones.projectFinishedAt], [START + 60, START + 60]);
  clock.at += 1000;
  assert.equal(store.contribute({ requestId: 'last', itemId: LIFE_ITEM.FABRIC, quantity: 1 }).replayed, true);
  assert.equal(store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 1 }).code, 'PROJECT_FINISHED');
  assert.deepEqual([store.state.project.finishedAt, store.state.project.contributed, store.held(LIFE_ITEM.FABRIC)], [START + 60, 4, 5]);
  assert.equal(heard.filter(type => type === 'CONTRIBUTE').length, 2);
});

test('an earlier stage takes neither what a later one needs nor more than its own pile', () => {
  const state = { ...freshLifeState(START), bag: { [LIFE_ITEM.FABRIC]: 1 } };
  state.project = { ...state.project, stage: 1, received: { [LIFE_ITEM.TIMBER]: 24, [LIFE_ITEM.HARDWARE]: 11 } };
  const { store } = ledger({ storage: memoryStorage({ [LIFE_LOOP_STORAGE_KEY]: JSON.stringify(state) }) });
  assert.equal(store.contribute({ requestId: 'a', itemId: LIFE_ITEM.FABRIC, quantity: 1 }).code, 'NOT_NEEDED', 'fabric belongs to the third stage');
  assert.equal(store.contribute({ requestId: 'b', itemId: LIFE_ITEM.TIMBER, quantity: 1 }).code, 'NOT_NEEDED', 'a full pile takes no more');
  assert.equal(store.state.project.stage, 1);
});

test('a cushion can be moved and taken back, and never disappears on the way', () => {
  const { store, id } = ledger({ bag: { [LIFE_ITEM.CUSHION]: LIFE_STACK_LIMIT } });
  assert.equal(store.place({ requestId: id(), placement: cushionAt(1, -1.5, -.25) }).ok, true);
  const moved = store.place({ requestId: id(), placement: cushionAt(1, 1.5, -1.5, 45) });
  assert.deepEqual([moved.receipt.moved, store.state.placements.length, store.held(LIFE_ITEM.CUSHION)], [true, 1, LIFE_STACK_LIMIT - 1]);
  assert.equal(store.place({ requestId: id(), placement: cushionAt(2, 1.5, -1.5) }).code, 'FURNITURE_OVERLAP');
  assert.equal(store.place({ requestId: id(), placement: cushionAt(1, 9, 9) }).ok, false, 'not through the wall');
  assert.deepEqual(store.state.placements, [cushionAt(1, 1.5, -1.5, 45)]);
  store.settleHarvest({ attemptId: id(), nodeId: leaves[0].nodeId });
  assert.equal(store.takeBack({ requestId: id(), placementId: piece(1) }).ok, true);
  assert.deepEqual([store.state.placements.length, store.held(LIFE_ITEM.CUSHION)], [0, LIFE_STACK_LIMIT]);
});

test('no more cushions lie in the room than the trial allows', () => {
  const { store, id } = ledger({ bag: { [LIFE_ITEM.CUSHION]: CRAFTED_PLACEMENT_LIMIT + 1 } });
  const spots = [[-1.5, -.25], [-1.5, -1.5], [1.5, -1.5], [2.75, -1.5], [-2.75, -1.5], [-2.75, -.25], [4, -1.5]];
  assert.equal(spots.length, CRAFTED_PLACEMENT_LIMIT + 1);
  const results = spots.map(([x, z], i) => store.place({ requestId: id(), placement: cushionAt(i, x, z) }));
  assert.deepEqual(results.map(({ ok }) => ok), [true, true, true, true, true, true, false]);
  assert.equal(results.at(-1).code, 'PLACEMENT_LIMIT');
  assert.equal(store.held(LIFE_ITEM.CUSHION), 1);
});

test('everything is there again after a reload', () => {
  const { store, storage, id, clock } = ledger({ bag: { [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.FIBER]: 3 } });
  store.settleHarvest({ attemptId: 'before', nodeId: fibres[2].nodeId });
  store.place({ requestId: id(), placement: cushionAt(1, -1.5, -.25, 90) });
  const again = createLifeLoopStore({ storage, now: () => clock.at + 1000 });
  assert.deepEqual(again.state, store.state);
  assert.equal(again.nodeReady(fibres[2].nodeId), false);
  assert.equal(again.settleHarvest({ attemptId: 'before', nodeId: fibres[2].nodeId }).replayed, true, 'even the receipts');
  assert.deepEqual(storage.keys(), [LIFE_LOOP_STORAGE_KEY], 'and nothing else was stored');
});

test('two tabs share one ledger: one plant, one harvest; one fabric, one use', () => {
  const storage = memoryStorage(), listeners = new Set();
  const windowRef = { addEventListener: (type, fn) => type === 'storage' && listeners.add(fn), removeEventListener: (type, fn) => listeners.delete(fn) };
  const a = ledger({ storage, bag: { [LIFE_ITEM.FABRIC]: 2 } }), b = ledger({ storage, windowRef });
  assert.equal(a.store.settleHarvest({ attemptId: 'a-1', nodeId: fibres[0].nodeId }).ok, true);
  assert.equal(b.store.settleHarvest({ attemptId: 'b-1', nodeId: fibres[0].nodeId }).code, 'NODE_EMPTY');
  assert.equal(b.store.craft({ requestId: 'b-2', recipeId: CUSHION }).ok, true);
  assert.equal(a.store.craft({ requestId: 'a-2', recipeId: CUSHION }).code, 'NOT_ENOUGH');
  assert.deepEqual(a.store.state, b.store.state);
  for (const listener of listeners) { listener({ key: LIFE_LOOP_STORAGE_KEY, storageArea: storage }); listener({ key: 'something.else', storageArea: storage }); listener({ key: LIFE_LOOP_STORAGE_KEY, storageArea: memoryStorage() }); }
  assert.deepEqual(b.heard, ['CRAFT', 'OTHER_TAB'], 'only our own entry matters');
  b.store.dispose();
  assert.equal(listeners.size, 0);
});

/**
 * Two windows of one browser as they really are: each works on a copy of the entry of its own, and what one
 * writes reaches the other only later, when `arrive` is called. The last entry written is the one that counts.
 */
function twoWindows(bag = {}, limit = 40) {
  const clock = { at: START }, written = [], start = JSON.stringify({ ...freshLifeState(START), bag });
  let n = 0;
  const windows = ['a', 'b'].map(name => {
    const hears = new Set(), storage = { copy: start, getItem: () => storage.copy, setItem(_, raw) { storage.copy = raw; written.push({ name, raw }); } };
    const store = createLifeLoopStore({ storage, now: () => clock.at, windowRef: { addEventListener: (_, hear) => hears.add(hear), removeEventListener: (_, hear) => hears.delete(hear) } }), told = { undone: 0 };
    store.subscribe(({ undone }) => { told.undone += undone; });
    return { name, storage, store, told, hears, asleep: false };
  });
  function arrive() {
    let rounds = 0;
    for (; written.length; rounds++) {
      assert.ok(rounds < limit, 'the two windows come to rest');
      const news = written.splice(0);
      for (const { storage, asleep } of windows) if (!asleep) storage.copy = news.at(-1).raw;
      for (const { name, hears, storage, asleep } of windows) if (!asleep) for (const _ of news.filter(entry => entry.name !== name)) for (const hear of hears) hear({ key: LIFE_LOOP_STORAGE_KEY, storageArea: storage });
    }
    return rounds;
  }
  clock.at += 1000;
  return { a: windows[0], b: windows[1], windows, clock, arrive, id: () => `w-${++n}` };
}
/** What a bag must hold after exactly these receipts, worked out apart from the ledger. */
function replayed(receipts, bag) {
  const held = { ...bag }, add = (itemId, quantity) => { held[itemId] = (held[itemId] ?? 0) + quantity; };
  for (const { receipt } of receipts) {
    if (receipt.type === 'HARVEST') for (const { itemId, quantity } of receipt.grants) add(itemId, quantity);
    if (receipt.type === 'CRAFT') { const { plan } = LIFE_RECIPE_BY_ID.get(receipt.recipeId); for (const { itemId, quantity } of plan.consumes) add(itemId, -quantity); for (const { itemId, quantity } of plan.grants) add(itemId, quantity); }
    if (receipt.type === 'CONTRIBUTE') add(receipt.itemId, -receipt.quantity);
    if (receipt.type === 'PLACE' && !receipt.moved) add(receipt.placement.itemId, -1);
    if (receipt.type === 'TAKE_BACK') add(receipt.placement.itemId, 1);
  }
  return Object.fromEntries(Object.entries(held).filter(([, quantity]) => quantity).sort());
}
const sorted = bag => Object.fromEntries(Object.entries(bag).sort());
/** All that a window shows. A time that has passed already means nothing, whether it is still written down or not. */
const shown = store => ({ ...store.state, readyAt: LIFE_NODES.filter(({ nodeId }) => !store.nodeReady(nodeId)).map(({ nodeId }) => [nodeId, store.nodeReadyAt(nodeId)]) });

test('two windows at the same moment: what the later entry replaced is added again, once', () => {
  for (const [first, second] of [['a', 'b'], ['b', 'a']]) {
    const two = twoWindows(), { arrive, id } = two;
    assert.ok(two[first].store.settleHarvest({ attemptId: id(), nodeId: fibres[0].nodeId }).ok);
    assert.ok(two[second].store.settleHarvest({ attemptId: id(), nodeId: leaves[0].nodeId }).ok);
    assert.equal(two[first].store.held(LIFE_ITEM.LEAF) + two[second].store.held(LIFE_ITEM.FIBER), 0, 'neither knows of the other yet');
    arrive();
    for (const { store, told } of two.windows) {
      assert.deepEqual([sorted(store.state.bag), store.state.receipts.length, told.undone], [sorted({ [LIFE_ITEM.FIBER]: 1, [LIFE_ITEM.LEAF]: 1 }), 2, 0]);
      assert.deepEqual([store.nodeReadyAt(fibres[0].nodeId), store.nodeReadyAt(leaves[0].nodeId)], [START + 1000 + fibres[0].regrowMs, START + 1000 + leaves[0].regrowMs], 'the plants grow from when they were harvested');
    }
    assert.equal(two.a.storage.copy, two.b.storage.copy);
    assert.equal(arrive(), 0, 'and that is the end of it');
  }
});

test('two windows that want the same plant or the same fabric: one gets it, and the other is told', () => {
  const plant = twoWindows();
  for (const { store } of plant.windows) assert.ok(store.settleHarvest({ attemptId: plant.id(), nodeId: fibres[0].nodeId }).ok);
  plant.arrive();
  assert.deepEqual(plant.windows.map(({ store, told }) => [store.held(LIFE_ITEM.FIBER), store.state.receipts.length, told.undone]), [[1, 1, 1], [1, 1, 0]]);
  const fabric = twoWindows({ [LIFE_ITEM.FABRIC]: 2 });
  assert.ok(fabric.a.store.craft({ requestId: 'sew', recipeId: CUSHION }).ok);
  assert.ok(fabric.b.store.contribute({ requestId: 'give', itemId: LIFE_ITEM.FABRIC, quantity: 1 }).ok);
  fabric.arrive();
  for (const { store } of fabric.windows) assert.deepEqual([store.state.bag, store.state.project.contributed, store.state.receipts.map(({ key }) => key)], [{ [LIFE_ITEM.FABRIC]: 1 }, 1, ['give']], 'the cushion would have needed both');
  assert.deepEqual([fabric.a.told.undone, fabric.b.told.undone], [1, 0]);
  assert.equal(fabric.a.store.craft({ requestId: 'sew', recipeId: CUSHION }).code, 'NOT_ENOUGH', 'what was taken back is not a success any more');
  // The same wish under the same key in both windows is one wish.
  const same = twoWindows({ [LIFE_ITEM.FIBER]: 6 });
  for (const { store } of same.windows) assert.ok(store.craft({ requestId: 'one-wish', recipeId: FABRIC }).ok);
  same.arrive();
  for (const { store, told } of same.windows) assert.deepEqual([sorted(store.state.bag), told.undone], [sorted({ [LIFE_ITEM.FABRIC]: 1, [LIFE_ITEM.FIBER]: 4 }), 0]);
});

test('a window that hung for a while writes an old entry back, and nothing of the other one is lost', () => {
  const two = twoWindows({ [LIFE_ITEM.CUSHION]: 1 }), { a, b, clock, arrive, id } = two;
  b.asleep = true;
  for (const { nodeId } of fibres.slice(0, 4)) { clock.at += 2000; assert.ok(a.store.settleHarvest({ attemptId: id(), nodeId }).ok); arrive(); }
  assert.ok(a.store.craft({ requestId: id(), recipeId: FABRIC }).ok);
  assert.ok(a.store.place({ requestId: id(), placement: cushionAt(1, -1.5, -.25) }).ok); arrive();
  assert.ok(b.store.settleHarvest({ attemptId: id(), nodeId: leaves[0].nodeId }).ok, 'it still knows nothing of all this');
  b.asleep = false; arrive();
  for (const { store, told } of two.windows) assert.deepEqual([sorted(store.state.bag), store.state.placements, store.state.receipts.length, told.undone], [sorted({ [LIFE_ITEM.FIBER]: 2, [LIFE_ITEM.FABRIC]: 1, [LIFE_ITEM.LEAF]: 1 }), [cushionAt(1, -1.5, -.25)], 7, 0]);
  assert.ok(a.store.state.milestones.firstPlacedAt, 'nor a milestone');
});

test('a ledger that was started over in one window is not filled up again from the other', () => {
  const { a, b, clock, arrive, id } = twoWindows();
  for (const { nodeId } of fibres) assert.ok(a.store.settleHarvest({ attemptId: id(), nodeId }).ok);
  arrive(); clock.at += 5000;
  assert.ok(b.store.settleHarvest({ attemptId: id(), nodeId: leaves[0].nodeId }).ok); // `a` hears of this only together with the reset
  clock.at += 5000; b.store.reset(); arrive();
  assert.deepEqual([a.store.state, b.store.state], [freshLifeState(clock.at), freshLifeState(clock.at)]);
  clock.at += 5000; a.store.settleHarvest({ attemptId: id(), nodeId: leaves[1].nodeId }); arrive();
  assert.deepEqual(b.store.state.bag, { [LIFE_ITEM.LEAF]: 1 });
});

test('whatever two windows do and whenever they hear of it, no material appears or disappears', () => {
  let seed = 7, collisions = 0, taken = 0;
  const random = n => { seed = seed * 1103515245 + 12345 & 0x7fffffff; return (seed >> 8) % n; };
  for (let run = 0; run < 120; run++) {
    const bag = { [LIFE_ITEM.FIBER]: 5, [LIFE_ITEM.FABRIC]: 3, [LIFE_ITEM.CUSHION]: 1 }, two = twoWindows(bag), done = new Set();
    for (let k = 0; k < 24; k++) {
      const { store } = two.windows[random(2)], key = two.id(), { placements } = store.state;
      const wish = [
        () => store.settleHarvest({ attemptId: key, nodeId: LIFE_NODES[random(LIFE_NODES.length)].nodeId }),
        () => store.craft({ requestId: key, recipeId: [FABRIC, CUSHION, DYE][random(3)] }),
        () => store.contribute({ requestId: key, itemId: LIFE_ITEM.FABRIC, quantity: 1 }),
        () => store.place({ requestId: key, placement: cushionAt(run * 100 + k, ...[[-1.5, -.25], [-1.5, -1.5], [1.5, -1.5], [2.75, -1.5]][random(4)]) }),
        () => placements.length ? store.takeBack({ requestId: key, placementId: placements[random(placements.length)].id }) : { ok: false }
      ][random(5)];
      if (wish().ok) done.add(key);
      two.clock.at += random(20) * 1000 + 1;
      if (random(3) === 0) two.arrive(); else collisions++;
    }
    two.arrive();
    const { state } = two.a.store, undone = two.a.told.undone + two.b.told.undone;
    assert.deepEqual(shown(two.b.store), shown(two.a.store), `run ${run}: both windows show the same`);
    assert.deepEqual(sorted(state.bag), replayed(state.receipts, bag), `run ${run}: the bag is what the receipts say`);
    assert.equal(new Set(state.receipts.map(({ key }) => key)).size, state.receipts.length, `run ${run}: nothing is there twice`);
    const missing = [...done].filter(key => !state.receipts.some(entry => entry.key === key));
    assert.equal(missing.length, undone, `run ${run}: whatever is missing was announced`);
    assert.ok(state.receipts.every(({ key }) => done.has(key)), `run ${run}: nothing nobody wanted`);
    taken += undone;
  }
  assert.ok(collisions > 1000 && taken > 50, `${collisions} moments apart, ${taken} changes taken back`);
});

test('what the next fabric is for is kept, and only what there is to choose', () => {
  const { store, storage, heard, clock } = ledger();
  assert.equal(store.state.goal, LIFE_GOAL.BUILD);
  assert.deepEqual([store.chooseGoal(LIFE_GOAL.CUSHION), store.chooseGoal(LIFE_GOAL.CUSHION), store.chooseGoal('SELL'), store.chooseGoal()], [true, false, false, false]);
  assert.deepEqual([store.state.goal, store.state.receipts.length, heard], [LIFE_GOAL.CUSHION, 0, ['GOAL']]);
  assert.equal(createLifeLoopStore({ storage, now: () => clock.at }).state.goal, LIFE_GOAL.CUSHION, 'still there after a reload');
  assert.ok(store.settleHarvest({ attemptId: 'h', nodeId: fibres[0].nodeId }).ok);
  assert.equal(store.state.goal, LIFE_GOAL.CUSHION);
  store.reset();
  assert.equal(store.state.goal, LIFE_GOAL.BUILD);
  // An entry of the first version of the trial has no goal, and one that nobody knows is dropped. Selling is an account's.
  const { goal, ...older } = freshLifeState(START);
  assert.deepEqual([older, { ...older, goal: 'FLY' }, { ...older, goal: 'SELL' }].map(entry => readLifeState(JSON.stringify(entry), START).goal), [LIFE_GOAL.BUILD, LIFE_GOAL.BUILD, LIFE_GOAL.SELL]);
});

test('what is asked every frame never looks into the storage; another tab shows as soon as the browser tells', () => {
  const inner = memoryStorage(), listeners = new Set(), windowRef = { addEventListener: (type, fn) => listeners.add(fn), removeEventListener: (type, fn) => listeners.delete(fn) };
  let looks = 0;
  const storage = { getItem: key => { looks++; return inner.getItem(key); }, setItem: (key, value) => inner.setItem(key, value) };
  const { store } = ledger({ storage, windowRef });
  assert.equal(store.state, store.state);
  const before = looks;
  for (let k = 0; k < 60; k++) for (const { nodeId } of fibres) assert.deepEqual([store.nodeReady(nodeId), store.nodeReadyAt(nodeId), store.held(LIFE_ITEM.FIBER), store.persistent, store.state.placements.length], [true, 0, 0, true, 0]);
  assert.equal(looks, before);
  ledger({ storage: inner }).store.settleHarvest({ attemptId: 'other-1', nodeId: fibres[0].nodeId });
  for (const listener of listeners) listener({ key: LIFE_LOOP_STORAGE_KEY, storageArea: storage });
  assert.deepEqual([store.nodeReady(fibres[0].nodeId), store.held(LIFE_ITEM.FIBER)], [false, 1]);
});

test('broken, foreign and impossible entries are dropped instead of guessed', () => {
  const fresh = freshLifeState(START);
  for (const raw of [null, '', 'null', '7', '[]', '{', '"x"', JSON.stringify({ version: LIFE_LOOP_VERSION + 1, bag: { [LIFE_ITEM.CUSHION]: 5 } })]) assert.deepEqual(readLifeState(raw, START), fresh, String(raw));
  const state = readLifeState(JSON.stringify({
    version: LIFE_LOOP_VERSION,
    bag: { [LIFE_ITEM.FIBER]: 1e9, [LIFE_ITEM.FABRIC]: -3, [LIFE_ITEM.LEAF]: 2.5, [LIFE_ITEM.TIMBER]: 9, 'material.unknown': 9, 'currency.coin': 999, __proto__: { polluted: 1 } },
    readyAt: { [fibres[0].nodeId]: START + 1e12, [fibres[1].nodeId]: START - 5, [fibres[2].nodeId]: 'soon', other: START + 9 },
    placements: [cushionAt(1, -1.5, -.25), cushionAt(1, 1.5, -1.5), cushionAt(2, 40, 0), { ...cushionAt(3, 1.5, -1.5), owner: 'me' }, null, cushionAt(4, -1.5, -.25), { ...cushionAt(5, 1.5, -1.5), id: 'not-a-room-id' }],
    project: { projectId: LIFE_PROJECT.projectId, stage: 3, received: { [LIFE_ITEM.FABRIC]: 4000, [LIFE_ITEM.TIMBER]: -1, 'currency.coin': 5 }, contributed: 2, finishedAt: 'yesterday' },
    milestones: { startedAt: START - 100, firstHarvestAt: 'x' }, receipts: [{ key: 'k' }, 5, null, { key: 'good', print: '["CRAFT",{}]', receipt: { type: 'CRAFT' } }]
  }), START);
  assert.deepEqual(state.bag, { [LIFE_ITEM.FIBER]: LIFE_STACK_LIMIT + CRAFTED_PLACEMENT_LIMIT, [LIFE_ITEM.TIMBER]: 9 });
  assert.deepEqual(state.readyAt, { [fibres[0].nodeId]: START + fibres[0].regrowMs }, 'a clock set back does not lock a plant away');
  assert.deepEqual(state.placements, [cushionAt(1, -1.5, -.25)]);
  assert.deepEqual(state.project, { projectId: LIFE_PROJECT.projectId, stage: 3, received: { [LIFE_ITEM.TIMBER]: 0, [LIFE_ITEM.FABRIC]: 12 }, contributed: 2, finishedAt: null });
  assert.deepEqual([state.milestones.startedAt, state.milestones.firstHarvestAt, state.receipts.length], [START - 100, null, 1]);
  assert.equal({}.polluted, undefined);
});

test('without storage the visit goes on in memory and says so', () => {
  const none = createLifeLoopStore({ now: () => START });
  assert.equal(none.persistent, false);
  assert.equal(none.settleHarvest({ attemptId: 'x', nodeId: fibres[0].nodeId }).ok, true);
  assert.equal(none.held(LIFE_ITEM.FIBER), 1);
  const full = { getItem: () => null, setItem() { throw new Error('QuotaExceededError'); } }, store = createLifeLoopStore({ storage: full, now: () => START });
  assert.equal(store.persistent, true);
  assert.equal(store.settleHarvest({ attemptId: 'x', nodeId: fibres[0].nodeId }).ok, true);
  assert.deepEqual([store.persistent, store.held(LIFE_ITEM.FIBER)], [false, 1]);
  const closed = createLifeLoopStore({ storage: { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } }, now: () => START });
  assert.deepEqual([closed.persistent, closed.state.placements.length], [false, 0]);
});

test('receipts are kept for a while, states are frozen, listeners cannot break the ledger, and a reset starts over', t => {
  t.mock.method(console, 'warn', () => {});
  const { store, storage, clock, heard } = ledger();
  store.subscribe(() => { throw new Error('listener'); });
  for (let k = 0; k < LIFE_RECEIPT_LIMIT + 5; k++) { clock.at += 60_000; assert.equal(store.settleHarvest({ attemptId: `h-${k}`, nodeId: fibres[k % 5].nodeId }).ok, k < LIFE_STACK_LIMIT, `harvest ${k}`); if (k === LIFE_STACK_LIMIT) break; }
  assert.equal(heard.length, LIFE_STACK_LIMIT);
  assert.ok(Object.isFrozen(store.state) && Object.isFrozen(store.state.bag) && Object.isFrozen(store.state.receipts[0].receipt));
  assert.throws(() => { store.state.bag[LIFE_ITEM.CUSHION] = 9; }, TypeError);
  const many = Array.from({ length: LIFE_RECEIPT_LIMIT + 40 }, (_, k) => ({ key: `k-${k}`, print: 'p', receipt: { type: 'CRAFT' } }));
  assert.equal(readLifeState(JSON.stringify({ ...freshLifeState(START), receipts: many }), START).receipts.length, LIFE_RECEIPT_LIMIT);
  store.reset();
  assert.deepEqual(store.state, freshLifeState(clock.at));
  assert.deepEqual(JSON.parse(storage.getItem(LIFE_LOOP_STORAGE_KEY)), JSON.parse(JSON.stringify(freshLifeState(clock.at))));
  assert.equal(heard.at(-1), 'RESET');
});

const frameAt = (n, x = 2.5, z = 1.75, yaw = 0) => ({ id: piece(n), itemId: LIFE_ITEM.FRAME, surface: 'desk', x, z, yaw });
const [pond, hall, building, gate] = LIFE_POSTCARD_IDS;

test('log and ore feed a single atomic craft in either order, with the usual regrowth and receipt guards', () => {
  const nodes = [LIFE_ITEM.TIMBER, LIFE_ITEM.HARDWARE].map(item => LIFE_NODES.find(node => node.itemId === item));
  for (const [first, last] of [nodes, nodes.toReversed()]) {
    const { store, clock, id } = ledger(), request = { requestId: 'frame', recipeId: 'recipe.desk_frame' };
    for (const node of [first, last]) {
      const harvest = { attemptId: id(), nodeId: node.nodeId };
      assert.ok(store.settleHarvest(harvest).ok);
      assert.ok(store.settleHarvest(harvest).replayed);
      assert.equal(store.settleHarvest({ ...harvest, attemptId: id() }).code, 'NODE_EMPTY');
      assert.equal(store.nodeReadyAt(node.nodeId), START + 60_000);
      assert.equal(store.held(node.itemId), 1);
      if (node === first) {
        const before = store.state;
        assert.deepEqual(store.craft(request), { ok: false, code: 'NOT_ENOUGH', itemIds: [last.itemId] });
        assert.equal(store.state, before);
      }
    }
    clock.at += 60_000;
    for (const { nodeId } of nodes) assert.ok(store.settleHarvest({ attemptId: id(), nodeId }).ok);
    assert.equal(store.craft(request).replayed, false);
    assert.equal(store.craft(request).replayed, true);
    assert.equal(store.craft({ ...request, recipeId: FABRIC }).code, 'KEY_REUSED');
    assert.deepEqual(store.state.bag, { [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1, [LIFE_ITEM.FRAME]: 1 });
    assert.equal(store.state.receipts.length, 5);
    assert.equal(store.state.milestones.firstCushionAt, null);
    assert.deepEqual(store.state.project.received, { [LIFE_ITEM.TIMBER]: 24, [LIFE_ITEM.FABRIC]: 8 });
  }
});

test('desk bounds include the four rotated corners, the fixed lamp, saved furniture and other crafted pieces', () => {
  const frame = frameAt(1);
  assert.deepEqual(craftedPlacementAt({ id: piece(1), itemId: LIFE_ITEM.FRAME, point: { x: 2.57, z: 1.66 } }), frame);
  for (let yaw = 0; yaw < 360; yaw += 45) assert.equal(craftedPlacementError({ ...frame, yaw }), null);
  assert.equal(craftedBox(frame).minY, .48);
  for (const [x, z, yaw] of [[2.25, 1.75, 0], [2.5, 1.5, 45], [2.5, 2, 180], [3.75, 1.75, 180]]) {
    assert.equal(craftedPlacementError(frameAt(1, x, z, yaw)), 'ROOM_BOUNDS');
  }
  for (const change of [{ surface: 'floor' }, { surface: 'bed' }, { itemId: 'furniture.dorm_monitor' },
    { id: [piece(1)] }, { itemId: [LIFE_ITEM.FRAME] }, { postcardId: pond }]) {
    assert.equal(craftedPlacementError({ ...frame, ...change }), 'INVALID_LAYOUT');
  }
  assert.equal(craftedPlacementError(frameAt(1, 3.25)), 'FURNITURE_OVERLAP');
  assert.equal(craftedPlacementError(frame, { crafted: [frameAt(2)] }), 'FURNITURE_OVERLAP');
  const roomObjects = [{ ...frameAt(2), itemId: 'furniture.study_books_set' }];
  assert.equal(craftedPlacementError(frame, { roomObjects }), 'FURNITURE_OVERLAP');
  assert.equal(craftedPlacementError(frameAt(1, 3.75, 1.75, 90), { roomObjects }), null);
});

test('only placed frames hold art. Replace, move, refuse, remove and replay preserve the six-field placement and stock', () => {
  assert.deepEqual(LIFE_POSTCARD_IDS, ['poi.inkyung-pond', 'poi.main-hall', 'poi.building-5', 'poi.main-gate']);
  const { store, storage, id } = ledger({ bag: { [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.FRAME]: 1 } });
  const place = placement => store.place({ requestId: id(), placement });
  const set = (postcardId, n = 1, requestId = id()) => store.setPostcard({ requestId, placementId: piece(n), postcardId });
  assert.equal(place(frameAt(1, 0, 0)).code, 'ROOM_BOUNDS');
  assert.equal(store.held(LIFE_ITEM.FRAME), 1);
  assert.ok(place(frameAt(1)).ok);
  assert.equal(store.state.milestones.firstPlacedAt, null, 'a frame cannot complete the first cushion');
  assert.ok(place(cushionAt(2, -1.5, -.25)).ok);
  assert.equal(store.state.milestones.firstPlacedAt, START);
  assert.ok(store.chooseGoal(LIFE_GOAL.FRAME));
  assert.ok(set(pond, 1, 'pond').ok);
  const saved = store.state;
  for (const bad of [undefined, '', 'poi.unknown', [pond], 'https://example.com', 'data:image/png;base64,...']) assert.equal(set(bad).code, 'INVALID_POSTCARD');
  assert.equal(set(hall, 2).code, 'NOT_FRAME');
  assert.equal(set(hall, 3).code, 'NOT_PLACED');
  assert.equal(set(hall, 1, 'pond').code, 'KEY_REUSED');
  assert.equal(place(cushionAt(1, 1.5, -1.5)).code, 'INVALID_LAYOUT');
  assert.equal(place(frameAt(1, 3.25)).code, 'FURNITURE_OVERLAP');
  assert.equal(store.state, saved);
  assert.deepEqual(ledger({ storage }).store.state, saved);
  assert.ok(set(hall).ok);
  assert.ok(set(pond, 1, 'pond').replayed);
  const moved = frameAt(1, 2.75, 1.75, 45);
  assert.ok(place(moved).receipt.moved);
  assert.deepEqual(store.state.placements, [moved, cushionAt(2, -1.5, -.25)]);
  assert.deepEqual(store.state.postcardByPlacementId, { [piece(1)]: hall });
  assert.ok(set(null).ok);
  assert.deepEqual(store.state.postcardByPlacementId, {});
  assert.ok(set(gate).ok);
  assert.ok(set(building).ok);
  assert.deepEqual(store.state.bag, {});
  store.reset();
  assert.deepEqual(ledger({ storage }).store.state, freshLifeState(START));
});

test('two frames, twenty round trips. Replaying art or recovery never restores a removed link or grants an extra frame', () => {
  const { store, storage, id } = ledger({ bag: { [LIFE_ITEM.FRAME]: 2 } });
  const expect = (inBag, links) => {
    const { placements, postcardByPlacementId } = store.state;
    assert.equal(store.held(LIFE_ITEM.FRAME), inBag);
    assert.equal(inBag + placements.length, 2);
    assert.deepEqual(postcardByPlacementId, links);
    assert.deepEqual(ledger({ storage }).store.state, store.state);
  };
  const fixed = { [piece(1)]: pond };
  assert.ok(store.place({ requestId: id(), placement: frameAt(1) }).ok);
  assert.ok(store.setPostcard({ requestId: id(), placementId: piece(1), postcardId: pond }).ok);
  expect(1, fixed);
  for (let i = 2; i < 22; i++) {
    const placementId = piece(i), insert = { requestId: id(), placementId, postcardId: hall }, take = { requestId: id(), placementId };
    assert.ok(store.place({ requestId: id(), placement: frameAt(i, 3.75, 1.75, 90) }).ok);
    expect(0, fixed);
    assert.ok(store.setPostcard(insert).ok);
    expect(0, { ...fixed, [placementId]: hall });
    assert.ok(store.takeBack(take).ok);
    assert.ok(store.takeBack(take).replayed);
    assert.ok(store.setPostcard(insert).replayed);
    assert.equal(store.takeBack({ requestId: id(), placementId }).code, 'NOT_PLACED');
    expect(1, fixed);
  }
});

test('the six-piece limit and a full stack reject new furniture but always allow recovery', () => {
  const { store, storage, id } = ledger({ bag: { [LIFE_ITEM.CUSHION]: 5, [LIFE_ITEM.FRAME]: LIFE_STACK_LIMIT, [LIFE_ITEM.TIMBER]: 2, [LIFE_ITEM.HARDWARE]: 2 } });
  const craft = () => store.craft({ requestId: id(), recipeId: 'recipe.desk_frame' });
  const place = placement => store.place({ requestId: id(), placement });
  for (const [i, x] of [-2.75, -1.5, 1.5, 2.75, 4].entries()) assert.ok(place(cushionAt(i, x, -1.5)).ok);
  assert.ok(place(frameAt(7)).ok);
  assert.ok(store.setPostcard({ requestId: id(), placementId: piece(7), postcardId: pond }).ok);
  assert.ok(craft().ok);
  const before = store.state;
  assert.equal(place(frameAt(8, 3.75, 1.75, 90)).code, 'PLACEMENT_LIMIT');
  assert.equal(craft().code, 'BAG_FULL');
  assert.equal(store.state, before);
  assert.ok(store.takeBack({ requestId: id(), placementId: piece(7) }).ok);
  assert.deepEqual(ledger({ storage }).store.state.bag, { [LIFE_ITEM.FRAME]: LIFE_STACK_LIMIT + 1, [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1 });
  assert.deepEqual(store.state.postcardByPlacementId, {});
});

test('v1 migration keeps the whole old ledger and discards only invalid postcard links', () => {
  const { store, id } = ledger({ bag: { [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.FABRIC]: 2 } });
  assert.ok(store.place({ requestId: id(), placement: cushionAt(1, -1.5, -.25) }).ok);
  assert.ok(store.contribute({ requestId: id(), itemId: LIFE_ITEM.FABRIC, quantity: 1 }).ok);
  const { postcardByPlacementId, ...old } = store.state;
  assert.deepEqual(readLifeState(JSON.stringify(old), START), store.state);
  const placements = [...old.placements, frameAt(2), frameAt(3, 3.75, 1.75, 90)];
  const read = links => readLifeState(JSON.stringify({ ...old, placements, postcardByPlacementId: links }), START);
  for (const bad of [null, [], 'invalid']) assert.deepEqual(read(bad), { ...store.state, placements });
  assert.deepEqual(read({ [piece(1)]: gate, [piece(2)]: pond, [piece(3)]: 'poi.unknown', [piece(4)]: hall }),
    { ...store.state, placements, postcardByPlacementId: { [piece(2)]: pond } });
});

test('a disposed writer cannot change a resumed session, even if a delayed callback retained the store', () => {
  const { store, storage, id } = ledger({ bag: { [LIFE_ITEM.FRAME]: 1 } });
  assert.ok(store.place({ requestId: id(), placement: frameAt(1) }).ok);
  store.dispose();
  const next = ledger({ storage }).store;
  assert.ok(next.setPostcard({ requestId: id(), placementId: piece(1), postcardId: pond }).ok);
  const writes = storage.writes;
  assert.equal(store.setPostcard({ requestId: id(), placementId: piece(1), postcardId: hall }).code, 'STOPPED');
  assert.equal(store.takeBack({ requestId: id(), placementId: piece(1) }).code, 'STOPPED');
  assert.equal(store.chooseGoal(LIFE_GOAL.FRAME), false);
  store.reset();
  assert.equal(storage.writes, writes);
  assert.deepEqual(ledger({ storage }).store.state, next.state);
});

test('first craft and exhibition are committed once, survive recovery and reload, and clear on reset', () => {
  const { store, storage, clock, id } = ledger({ bag: {
    [LIFE_ITEM.CUSHION]: 1, [LIFE_ITEM.TIMBER]: 2, [LIFE_ITEM.HARDWARE]: 2
  } });
  const placement = frameAt(2);
  const craft = { requestId: id(), recipeId: 'recipe.desk_frame' };
  const display = { requestId: id(), placementId: placement.id, postcardId: pond };
  assert.ok(store.place({ requestId: id(), placement: cushionAt(1, -2.75, -1.5) }).ok);
  assert.ok(store.chooseGoal(LIFE_GOAL.FRAME));
  assert.equal(store.setPostcard(display).code, 'NOT_PLACED');
  assert.equal(store.state.milestones.firstExhibitedAt, null);
  clock.at += 1250;
  assert.ok(store.craft(craft).ok);
  assert.ok(store.place({ requestId: id(), placement }).ok);
  assert.ok(store.setPostcard({ ...display, requestId: id(), postcardId: null }).ok);
  assert.equal(store.state.milestones.firstExhibitedAt, null);
  clock.at += 500;
  assert.equal(store.setPostcard(display).receipt.firstExhibit, true);
  assert.equal(store.state.awaitingGoal, true);
  clock.at += 1500;
  assert.ok(store.craft(craft).replayed && store.setPostcard(display).replayed);
  assert.ok(store.craft({ ...craft, requestId: id() }).ok);
  assert.equal(store.setPostcard({ ...display, requestId: id(), postcardId: hall }).receipt.firstExhibit, false);
  assert.ok(store.takeBack({ requestId: id(), placementId: placement.id }).ok);
  const saved = ledger({ storage, at: clock.at }).store;
  assert.deepEqual(saved.state.postcardByPlacementId, {});
  assert.equal(saved.held(LIFE_ITEM.FRAME), 2);
  assert.equal(saved.state.milestones.firstFrameAt, START + 1250);
  assert.equal(saved.state.milestones.firstExhibitedAt, START + 1750);
  assert.equal(saved.state.awaitingGoal, true);
  assert.equal(saved.chooseGoal('bogus'), false);
  assert.ok(saved.chooseGoal(LIFE_GOAL.FRAME), 'explicit repeat resumes the same goal');
  assert.equal(ledger({ storage, at: clock.at }).store.state.awaitingGoal, false);
  assert.equal(saved.setPostcard(display).replayed, true);
  assert.equal(saved.state.awaitingGoal, false);
  saved.reset();
  assert.deepEqual(saved.state, freshLifeState(clock.at));
});

test('an earlier v1 display loads quietly and preserves the first retained dates without replacing the active task', () => {
  const { store, storage, clock, id } = ledger({ bag: { [LIFE_ITEM.TIMBER]: 1, [LIFE_ITEM.HARDWARE]: 1 } });
  store.craft({ requestId: id(), recipeId: 'recipe.desk_frame' });
  store.place({ requestId: id(), placement: frameAt(1) });
  clock.at += 400;
  store.setPostcard({ requestId: id(), placementId: piece(1), postcardId: pond });
  assert.equal(store.state.awaitingGoal, false);
  const old = JSON.parse(storage.getItem(LIFE_LOOP_STORAGE_KEY));
  delete old.milestones.firstFrameAt;
  delete old.milestones.firstExhibitedAt;
  delete old.awaitingGoal;
  storage.setItem(LIFE_LOOP_STORAGE_KEY, JSON.stringify(old));
  const restored = ledger({ storage, at: START + 900 }).store;
  assert.equal(restored.state.milestones.firstFrameAt, START);
  assert.equal(restored.state.milestones.firstExhibitedAt, START + 400);
  assert.equal(restored.setPostcard({ requestId: id(), placementId: piece(1), postcardId: hall }).receipt.firstExhibit, false);
  assert.equal(restored.state.awaitingGoal, false);
});

test('an undated legacy exhibition does not celebrate again after recovery and re-entry', () => {
  const storage = memoryStorage();
  const old = { version: 1, placements: [frameAt(1)], postcardByPlacementId: { [piece(1)]: pond } };
  storage.setItem(LIFE_LOOP_STORAGE_KEY, JSON.stringify(old));
  const first = ledger({ storage }).store;
  first.takeBack({ requestId: 'recover-old', placementId: piece(1) });
  const { store, id } = ledger({ storage });
  assert.deepEqual(store.state.postcardByPlacementId, {});
  assert.ok(store.place({ requestId: id(), placement: frameAt(2) }).ok);
  assert.equal(store.setPostcard({ requestId: id(), placementId: piece(2), postcardId: hall }).receipt.firstExhibit, false);
  assert.equal(store.state.milestones.firstExhibitedAt, null);
});
