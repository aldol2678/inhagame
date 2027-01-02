import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarvestAttempts } from '../src/life-loop/harvest-attempt.js';
import { createLifeLoopAccount, LIFE_ANSWER_MS, LIFE_RETRY_MS, LIFE_RPC } from '../src/life-loop/life-loop-account.js';
import { LIFE_GOAL, LIFE_ITEM, LIFE_OFFER } from '../src/life-loop/life-loop-catalog.js';
import { createLifeLoopLedger, isPending, LIFE_KEPT, whenSettled } from '../src/life-loop/life-loop-ledger.js';
import { LIFE_NODES, LIFE_NODE_KIND } from '../src/life-loop/life-loop-places.js';
import { createLifeLoopStore, createLifeReader, freshLifeState } from '../src/life-loop/life-loop-store.js';
import { accountRefusal, keptWords } from '../src/life-loop/life-loop-words.js';

// The server itself is asked in supabase/tests/integration/life-rpg*.test.mjs. Here the answers are written by
// hand: late ones, lost ones, old ones, and the ones of somebody who has signed out meanwhile.
const START = Date.parse('2027-01-01T03:00:00.000Z'), [fibre] = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER);
const market = (more = {}) => ({ shopId: LIFE_OFFER.shopId, name: '매입대', dailyCap: 30, weeklyCap: 90, day: '2027-01-01', weekFrom: '2026-12-28', soldToday: 0, soldThisWeek: 0,
  prices: LIFE_OFFER.prices.map(entry => ({ ...entry, priceVersion: 1 })), ...more });
const stateOf = (revision, more = {}) => ({ ...structuredClone(freshLifeState(START)), revision, serverNow: START, market: null, ...more });
const tick = async (times = 12) => { for (let k = 0; k < times; k++) await Promise.resolve(); };

/** An account over a server that answers what the test says. Time passes only when it is told to. */
function account({ offset = 0, more = {} } = {}) {
  const clock = { at: START }, timers = [], calls = [], heard = [], who = { current: true };
  const setTimer = (run, ms) => { const timer = { run, at: clock.at + ms }; timers.push(timer); return timer; }, clearTimer = timer => { const i = timers.indexOf(timer); if (i >= 0) timers.splice(i, 1); };
  const client = { rpc: (name, args) => new Promise((resolve, reject) => calls.push({ name, args, resolve, reject, ok: (state, rest = {}) => resolve({ data: { ok: true, ...rest, ...state ? { state: { ...state, serverNow: clock.at + offset } } : {} } }),
    no: (code, state, rest = {}) => resolve({ data: { ok: false, code, ...rest, ...state ? { state: { ...state, serverNow: clock.at + offset } } : {} } }) })) };
  const ledger = createLifeLoopAccount({ client, isCurrent: () => who.current, now: () => clock.at, setTimer, clearTimer, onChange: change => heard.push(change.type), ...more });
  const pass = async ms => { const until = clock.at + ms; await tick(); for (let next; (next = timers.filter(timer => timer.at <= until).sort((a, b) => a.at - b.at)[0]);) { clearTimer(next); clock.at = Math.max(clock.at, next.at); next.run(); await tick(); } clock.at = until; await tick(); };
  const open = async (state = stateOf(1)) => { const reading = ledger.refresh(); await tick(); calls.at(-1).ok(state); assert.equal(await reading, 'OPEN'); calls.length = heard.length = 0; };
  return { ledger, reader: createLifeReader(() => ledger.state, () => ledger.now()), calls, heard, clock, who, pass, open, timers };
}
const craft = { requestId: 'wish-1', recipeId: 'recipe.plant_fiber_fabric' };

test('before the first answer nothing is asked and nothing is shown as the account’s', async () => {
  const a = account();
  assert.deepEqual([a.ledger.loaded, a.ledger.state.bag], [false, {}]);
  assert.deepEqual(await a.ledger.craft(craft), { ok: false, code: 'LOADING' });
  assert.deepEqual([a.ledger.chooseGoal(LIFE_GOAL.CUSHION), a.ledger.track('Q1'), a.ledger.observeDay(), a.calls.length], [false, false, false, 0]);
  const reading = a.ledger.refresh();
  assert.equal(a.ledger.refresh(), reading, 'asked twice at once it is read once');
  await tick();
  assert.deepEqual(a.calls.map(({ name, args }) => [name, args]), [[LIFE_RPC.READ, {}]]);
  a.calls[0].ok(stateOf(4, { bag: { [LIFE_ITEM.FIBER]: 3 }, market: market() }));
  assert.equal(await reading, 'OPEN');
  assert.deepEqual([a.ledger.loaded, a.ledger.state.bag, a.ledger.state.market.dailyCap, a.heard], [true, { [LIFE_ITEM.FIBER]: 3 }, 30, ['READ']]);
  assert.ok(Object.isFrozen(a.ledger.state) && Object.isFrozen(a.ledger.state.bag));
});

test('a server without the life RPG, or with the gate shut, says so and is not asked again', async () => {
  for (const answer of [{ data: { ok: false, code: 'CLOSED' } }, { error: { code: 'PGRST202', message: 'no function' }, status: 404 }]) {
    const a = account(), reading = a.ledger.refresh();
    await tick(); a.calls[0].resolve(answer);
    assert.deepEqual([await reading, a.ledger.loaded, a.calls.length], ['CLOSED', false, 1]);
  }
  for (const code of ['PERMANENT_ACCOUNT_REQUIRED', 'ACCOUNT_UNAVAILABLE']) {
    const a = account(), reading = a.ledger.refresh();
    await tick(); a.calls[0].resolve({ error: { message: code }, status: 403 });
    assert.equal(await reading, code);
    assert.match(accountRefusal(code), /계정/);
  }
});

test('a wish names what is wanted, never what comes of it', async () => {
  const a = account();
  await a.open(stateOf(1, { market: market() }));
  const wishes = [
    [a.ledger.craft(craft), LIFE_RPC.ACT, 'CRAFT', { recipeId: craft.recipeId }], [a.ledger.contribute({ requestId: 'w2', itemId: LIFE_ITEM.FABRIC, quantity: 2 }), LIFE_RPC.ACT, 'CONTRIBUTE', { itemId: LIFE_ITEM.FABRIC, quantity: 2 }],
    [a.ledger.learn({ requestId: 'w3', techniqueId: 't' }), LIFE_RPC.ACT, 'LEARN', { techniqueId: 't' }], [a.ledger.unlearn({ requestId: 'w4', skillId: 's' }), LIFE_RPC.ACT, 'UNLEARN', { skillId: 's' }],
    [a.ledger.acceptQuest({ requestId: 'w5', questId: 'Q1' }), LIFE_RPC.ACT, 'ACCEPT', { questId: 'Q1' }], [a.ledger.reportQuest({ requestId: 'w6', questId: 'Q1', acceptedAt: 5 }), LIFE_RPC.ACT, 'REPORT', { questId: 'Q1', acceptedAt: 5 }],
    [a.ledger.acceptDaily({ requestId: 'w7', questId: 'D', day: 'x' }), LIFE_RPC.ACT, 'ACCEPT_DAILY', { questId: 'D', day: 'x' }], [a.ledger.reportDaily({ requestId: 'w8', questId: 'D', day: 'x' }), LIFE_RPC.ACT, 'REPORT_DAILY', { questId: 'D', day: 'x' }],
    [a.ledger.place({ requestId: 'w9', placement: { id: 'p' } }), LIFE_RPC.ACT, 'PLACE', { placement: { id: 'p' } }], [a.ledger.takeBack({ requestId: 'w10', placementId: 'p' }), LIFE_RPC.ACT, 'TAKE_BACK', { placementId: 'p' }],
    [a.ledger.setPostcard({ requestId: 'w11', placementId: 'p', postcardId: null }), LIFE_RPC.ACT, 'POSTCARD', { placementId: 'p', postcardId: null }]
  ];
  for (const [k, [asked, name, type, payload]] of wishes.entries()) {
    await tick();
    assert.equal(a.calls.length, k + 1, 'one after the other, in the order they were wished');
    assert.deepEqual([a.calls[k].name, a.calls[k].args.p_type, a.calls[k].args.p_payload], [name, type, payload]);
    a.calls[k].ok(stateOf(2 + k), { receipt: { key: `w${k}` } });
    assert.equal((await asked).ok, true);
  }
  const sold = a.ledger.sell({ requestId: 's1', shopId: LIFE_OFFER.shopId, itemId: LIFE_ITEM.FRAME, quantity: 2, priceVersion: 1 });
  await tick();
  assert.deepEqual([a.calls.at(-1).name, a.calls.at(-1).args], [LIFE_RPC.SELL, { p_request_id: 's1', p_shop_id: LIFE_OFFER.shopId, p_item_id: LIFE_ITEM.FRAME, p_quantity: 2, p_price_version: 1 }]);
  a.calls.at(-1).ok(stateOf(40), { receipt: { type: 'SELL', coins: 14 } });
  assert.equal((await sold).receipt.coins, 14);
});

test('an answer that is lost is asked for again under the same key, and told as news once', async () => {
  const a = account();
  await a.open();
  const asked = a.ledger.craft(craft);
  await tick();
  a.calls[0].reject(new Error('network'));
  await a.pass(LIFE_RETRY_MS[0]);
  assert.deepEqual(a.calls.map(({ args }) => args.p_request_id), ['wish-1', 'wish-1']);
  a.calls[1].ok(stateOf(2, { bag: { [LIFE_ITEM.FABRIC]: 1 } }), { replayed: true, receipt: { key: 'wish-1' } });
  const first = await asked;
  assert.deepEqual([first.ok, first.replayed, a.ledger.connected], [true, false, true], 'the first try had reached the server; nobody was told');
  const again = a.ledger.craft(craft);
  await tick(); a.calls[2].ok(stateOf(2, { bag: { [LIFE_ITEM.FABRIC]: 1 } }), { replayed: true, receipt: { key: 'wish-1' } });
  assert.equal((await again).replayed, true, 'the same press twice is told once');
});

test('without any answer nobody claims to know; the same wish goes out under the old key, another one under its own', async () => {
  const a = account();
  await a.open();
  const lost = async wish => { const asked = wish(); await a.pass(3 * LIFE_ANSWER_MS + LIFE_RETRY_MS[0] + LIFE_RETRY_MS[1]); return asked; };
  assert.deepEqual(await lost(() => a.ledger.craft(craft)), { ok: false, code: 'NO_ANSWER' });
  assert.deepEqual([a.calls.length, a.ledger.connected], [3, false]);
  assert.match(accountRefusal('NO_ANSWER'), /두 번 처리되지 않아요/);
  const same = a.ledger.craft({ ...craft, requestId: 'wish-2' });
  await tick();
  assert.equal(a.calls.at(-1).args.p_request_id, 'wish-1');
  a.calls.at(-1).ok(stateOf(2), { replayed: true, receipt: { key: 'wish-1' } });
  assert.deepEqual([(await same).replayed, a.ledger.connected], [false, true]);
  const next = a.ledger.craft({ ...craft, requestId: 'wish-3' });
  await tick();
  assert.equal(a.calls.at(-1).args.p_request_id, 'wish-3', 'answered: the next one is a new wish');
  a.calls.at(-1).ok(stateOf(3)); await next;
  assert.equal((await lost(() => a.ledger.craft({ ...craft, requestId: 'wish-4' }))).code, 'NO_ANSWER');
  const other = a.ledger.craft({ requestId: 'wish-5', recipeId: 'recipe.campus_leaf_dye' });
  await tick();
  assert.equal(a.calls.at(-1).args.p_request_id, 'wish-5');
  a.calls.at(-1).no('NOT_ENOUGH', stateOf(3)); await other;
});

test('what the server refuses as a whole is not tried again', async t => {
  t.mock.method(console, 'warn', () => {});
  const a = account();
  await a.open();
  for (const [answer, code] of [[{ error: { message: 'boom' }, status: 400 }, 'UNAVAILABLE'], [{ data: 'nonsense' }, 'UNAVAILABLE'], [{ data: { ok: true, state: { revision: 'x' } } }, 'UNAVAILABLE'], [{ data: { ok: false, code: 'CLOSED' } }, 'CLOSED']]) {
    const asked = a.ledger.craft(craft), before = a.calls.length;
    await tick(); a.calls.at(-1).resolve(answer);
    assert.deepEqual([(await asked).code, a.calls.length], [code, before + 1]);
  }
  const asked = a.ledger.craft(craft);
  await tick(); a.calls.at(-1).resolve({ error: { message: 'busy' }, status: 503 });
  await a.pass(LIFE_RETRY_MS[0]);
  a.calls.at(-1).no('NOT_ENOUGH', stateOf(2, { bag: { [LIFE_ITEM.FIBER]: 1 } }), { itemIds: [LIFE_ITEM.FIBER] });
  assert.deepEqual(await asked, { ok: false, code: 'NOT_ENOUGH', itemIds: [LIFE_ITEM.FIBER] });
  assert.equal(a.reader.held(LIFE_ITEM.FIBER), 1, 'a refusal brings the truth with it');
});

test('an older state that arrives late does not take anything back', async () => {
  const a = account();
  await a.open(stateOf(8, { bag: { [LIFE_ITEM.FABRIC]: 2 } }));
  const reading = a.ledger.refresh();
  await tick(); a.calls[0].ok(stateOf(5, { bag: {} }));
  await reading;
  assert.equal(a.reader.held(LIFE_ITEM.FABRIC), 2);
});

test('the server’s clock tells when a plant is back, whatever this device’s clock says', async () => {
  const a = account({ offset: 3_600_000 });
  await a.open(stateOf(1, { readyAt: { [fibre.nodeId]: START + 3_600_000 + 20_000 } }));
  assert.equal(a.ledger.now(), START + 3_600_000);
  assert.equal(a.reader.nodeReady(fibre.nodeId), false);
  a.clock.at += 20_001;
  assert.equal(a.reader.nodeReady(fibre.nodeId), true);
  // Past midnight in Korea the state is read again, once.
  a.clock.at = Date.parse('2027-01-01T15:00:01.000Z') - 3_600_000;
  assert.deepEqual([a.ledger.observeDay(), a.ledger.observeDay()], [true, false]);
  await tick();
  assert.deepEqual(a.calls.map(({ name }) => name), [LIFE_RPC.READ]);
});

test('a harvest is announced, waits for the announcement, and waits out a clock that saw less of the work', async () => {
  const a = account(), wish = { attemptId: 'h1', nodeId: fibre.nodeId };
  await a.open();
  assert.equal((await a.ledger.settleHarvest({ attemptId: 'never', nodeId: fibre.nodeId })).ok, false, 'never announced');
  const begun = a.ledger.beginHarvest(wish), settled = a.ledger.settleHarvest(wish);
  await tick();
  assert.deepEqual(a.calls.map(({ name, args }) => [name, args]), [[LIFE_RPC.BEGIN, { p_attempt_id: 'h1', p_node_id: fibre.nodeId }]]);
  a.calls[0].ok(stateOf(1));
  assert.equal((await begun).ok, true);
  await tick();
  assert.deepEqual(a.calls[1].args, { p_request_id: 'h1', p_type: 'HARVEST', p_payload: { nodeId: fibre.nodeId } });
  a.calls[1].no('TOO_EARLY', stateOf(1), { remainingMs: 300 });
  await a.pass(300);
  assert.equal(a.calls.length, 2);
  await a.pass(40);
  assert.deepEqual([a.calls.length, a.calls[2].args.p_request_id], [3, 'h1']);
  a.calls[2].ok(stateOf(2, { bag: { [LIFE_ITEM.FIBER]: 1 } }), { receipt: { key: 'h1' } });
  assert.deepEqual([(await settled).ok, a.reader.held(LIFE_ITEM.FIBER)], [true, 1]);
  // A harvest the server did not let begin gives nothing, and asks nothing more.
  const refused = a.ledger.beginHarvest({ attemptId: 'h2', nodeId: fibre.nodeId }), nothing = a.ledger.settleHarvest({ attemptId: 'h2', nodeId: fibre.nodeId });
  await tick(); a.calls[3].no('NODE_EMPTY', stateOf(2));
  assert.deepEqual([(await refused).code, (await nothing).code, a.calls.length], ['NODE_EMPTY', 'NODE_EMPTY', 4]);
});

test('a goal shows at once, and the server has the last word', async () => {
  const a = account();
  await a.open(stateOf(1, { milestones: { ...freshLifeState(START).milestones, firstPlacedAt: START } }));
  assert.equal(a.ledger.chooseGoal(LIFE_GOAL.FRAME), true);
  assert.deepEqual([a.ledger.state.goal, a.heard], [LIFE_GOAL.FRAME, ['GOAL']]);
  assert.equal(a.ledger.chooseGoal(LIFE_GOAL.FRAME), false, 'chosen already');
  assert.equal(a.ledger.chooseGoal(LIFE_GOAL.SELL), true, 'an account can sell');
  await tick();
  assert.deepEqual(a.calls.map(({ args }) => args.p_payload), [{ goal: 'FRAME' }], 'sent in order');
  a.calls[0].ok(stateOf(2, { goal: LIFE_GOAL.FRAME }));
  await tick();
  assert.equal(a.ledger.state.goal, LIFE_GOAL.SELL, 'the answer to the first choice does not undo the second');
  a.calls[1].no('CLOSED');
  await tick();
  assert.equal(a.ledger.state.goal, LIFE_GOAL.FRAME, 'refused: back to what the server knows');
});

test('after somebody else signed in, no answer and no wish of the old account counts', async () => {
  const a = account();
  await a.open();
  const asked = a.ledger.craft(craft), second = a.ledger.craft({ ...craft, requestId: 'wish-2' });
  await tick();
  a.who.current = false;
  a.calls[0].ok(stateOf(9, { bag: { [LIFE_ITEM.FABRIC]: 7 } }));
  assert.deepEqual([(await asked).code, (await second).code], ['ACCOUNT_CHANGED', 'ACCOUNT_CHANGED']);
  assert.deepEqual([a.ledger.state.bag, a.heard, a.calls.length], [{}, [], 1], 'nothing shown, nothing told, nothing sent');
});

test('a market that makes no sense is no market', async () => {
  const a = account();
  for (const [k, [raw, prices]] of [[null, null], [{ ...market(), dailyCap: -1 }, null], [{ ...market(), prices: 'x' }, null], [market({ prices: [{ itemId: LIFE_ITEM.FRAME, unitPrice: 0, priceVersion: 1 }, { itemId: LIFE_ITEM.DYE, unitPrice: 6, priceVersion: 2, more: 1 }] }), [{ itemId: LIFE_ITEM.DYE, unitPrice: 6, priceVersion: 2 }]]].entries()) {
    await a.open(stateOf(k + 1, { market: raw }));
    assert.deepEqual(a.ledger.state.market?.prices ?? null, prices);
  }
});

// ---- which ledger it is -------------------------------------------------------------------------------------
function both({ connected = true } = {}) {
  const clock = { at: START }, timers = [], opened = [], heard = [], memory = new Map(), storage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, String(value)) };
  const trial = createLifeLoopStore({ storage, now: () => clock.at });
  const store = createLifeLoopLedger({ trial, now: () => clock.at, setTimer: (run, ms) => { timers.push({ run, ms }); return timers.at(-1); }, clearTimer: timer => { const i = timers.indexOf(timer); if (i >= 0) timers.splice(i, 1); },
    openAccount({ userId, isCurrent, onChange }) {
      if (!connected) return null;
      const calls = [], client = { rpc: (name, args) => new Promise(resolve => calls.push({ name, args, resolve, ok: state => resolve({ data: { ok: true, state } }) })) };
      opened.push({ userId, calls, isCurrent });
      return createLifeLoopAccount({ client, isCurrent, now: () => clock.at, onChange });
    } });
  store.subscribe(change => heard.push(change.type));
  return { store, trial, opened, heard, timers, memory, clock };
}
const harvest = { attemptId: 't1', nodeId: fibre.nodeId };

test('without an account the trial plays as ever, answers at once and sells nothing', () => {
  const { store, trial, heard } = both();
  store.setAccount(null);
  assert.deepEqual([store.kept, store.canReset, store.persistent, store.userId, store.beginHarvest(harvest)], [LIFE_KEPT.DEVICE, true, true, null, null]);
  const result = store.settleHarvest(harvest);
  assert.deepEqual([isPending(result), result.ok, store.held(LIFE_ITEM.FIBER), trial.held(LIFE_ITEM.FIBER), store.nodeReady(fibre.nodeId)], [false, true, 1, 1, false]);
  assert.deepEqual(heard, ['HARVEST']);
  assert.deepEqual(store.sell({}), { ok: false, code: 'ACCOUNT_ONLY' });
  let seen = null;
  whenSettled(result, value => { seen = value; });
  assert.equal(seen, result, 'nobody waits for the trial');
  assert.match(keptWords(store).label, /기기/);
});

test('signing in leaves the trial record where it is and shows only the account’s', async () => {
  const { store, trial, opened, heard, memory } = both();
  store.settleHarvest(harvest);
  const before = JSON.stringify([...memory]);
  store.setAccount('u1');
  assert.deepEqual([store.kept, store.held(LIFE_ITEM.FIBER), store.canReset, store.state.market], [LIFE_KEPT.LOADING, 0, false, undefined]);
  assert.deepEqual([store.craft(craft), store.chooseGoal(LIFE_GOAL.CUSHION), store.track('Q1'), (await store.beginHarvest(harvest)).code], [{ ok: false, code: 'LOADING' }, false, false, 'LOADING']);
  await tick();
  opened[0].calls[0].ok(stateOf(3, { bag: { [LIFE_ITEM.TIMBER]: 5 }, market: market() }));
  await tick();
  assert.deepEqual([store.kept, store.state.bag, heard], [LIFE_KEPT.ACCOUNT, { [LIFE_ITEM.TIMBER]: 5 }, ['HARVEST', 'LEDGER', 'READ']]);
  store.reset();
  assert.equal(JSON.stringify([...memory]), before, 'the account’s play never touches the record of this device');
  const asked = store.craft(craft);
  assert.equal(isPending(asked), true);
  await tick();
  store.setAccount('u1');
  assert.equal(opened.length, 1, 'the same account again changes nothing');
  store.setAccount(null);
  await tick();
  opened[0].calls[1].ok(stateOf(4, { bag: { [LIFE_ITEM.TIMBER]: 99 } }));
  assert.equal((await asked).code, 'ACCOUNT_CHANGED');
  assert.deepEqual([store.kept, store.state.bag, trial.state.bag], [LIFE_KEPT.DEVICE, { [LIFE_ITEM.FIBER]: 1 }, { [LIFE_ITEM.FIBER]: 1 }]);
  store.setAccount('u2');
  assert.deepEqual([opened.map(({ userId }) => userId), store.state.bag], [['u1', 'u2'], {}], 'nothing of the one before shows for the next');
});

test('a server with the life RPG shut leaves the trial, without a connection it is the trial too', async () => {
  const shut = both();
  shut.store.setAccount('u1');
  await tick();
  shut.opened[0].calls[0].resolve({ data: { ok: false, code: 'CLOSED' } });
  await tick();
  assert.deepEqual([shut.store.kept, shut.store.closed, shut.store.canReset, shut.store.settleHarvest(harvest).ok], [LIFE_KEPT.DEVICE, true, true, true]);
  const alone = both({ connected: false });
  alone.store.setAccount('u1');
  assert.deepEqual([alone.store.kept, alone.store.closed, alone.store.settleHarvest(harvest).ok], [LIFE_KEPT.DEVICE, false, true]);
});

test('a first read that fails is tried again and never turns into the trial', async () => {
  const { store, opened, timers } = both();
  store.setAccount('u1');
  for (let k = 0; k < 2; k++) {
    await tick();
    opened[0].calls[k].resolve({ error: { message: 'boom' }, status: 400 });
    await tick();
    assert.deepEqual([store.kept, store.settleHarvest(harvest).code, timers.length], [LIFE_KEPT.LOADING, 'LOADING', 1]);
    timers.shift().run();
  }
  await tick();
  opened[0].calls[2].ok(stateOf(1));
  await tick();
  assert.equal(store.kept, LIFE_KEPT.ACCOUNT);
});

test('once the work is done the hands are free, nothing can cancel it, and the next one waits for the answer', async t => {
  t.mock.method(console, 'warn', () => {});
  let answer = null, n = 0;
  const ends = [], waits = [], attempts = createHarvestAttempts({ createId: () => `a${++n}`, settle: () => new Promise((resolve, reject) => { answer = { resolve, reject }; }), onEnd: outcome => ends.push(outcome), onSettling: node => waits.push(node.nodeId) });
  const work = () => { let result = null; while (!(result = attempts.advance(100))); return result; };
  attempts.begin(fibre, 'KEY');
  assert.equal(attempts.id, 'a1');
  assert.equal(work().settling, true);
  assert.deepEqual([attempts.active, attempts.settling?.nodeId, waits, ends.length, attempts.begin(fibre, 'KEY'), attempts.cancel('MOVED')], [false, fibre.nodeId, [fibre.nodeId], 0, null, null]);
  answer.resolve({ ok: true, receipt: { key: 'a1' } });
  await tick();
  assert.deepEqual([ends.length, ends[0].state, ends[0].receipt.key, attempts.settling], [1, 'SUCCEEDED', 'a1', null]);
  attempts.begin(fibre, 'KEY'); work(); answer.resolve({ ok: false, code: 'NODE_EMPTY' }); await tick();
  attempts.begin(fibre, 'KEY'); work(); answer.reject(new Error('gone')); await tick();
  assert.deepEqual(ends.slice(1).map(({ state, code, receipt }) => [state, code, receipt]), [['FAILED', 'NODE_EMPTY', null], ['FAILED', 'UNKNOWN', null]]);
});
