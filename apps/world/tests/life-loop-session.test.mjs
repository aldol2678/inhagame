import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { claimLifeLoopSession, LIFE_LOOP_SESSION_LOCK, LIFE_LOOP_SESSION_NOTICE } from '../src/life-loop/life-loop-session.js';
import { createLifeLoopStore, LIFE_LOOP_STORAGE_KEY } from '../src/life-loop/life-loop-store.js';
import { LIFE_ITEM } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODES } from '../src/life-loop/life-loop-places.js';

const fibre = LIFE_NODES.find(node => node.enabled && node.itemId === LIFE_ITEM.FIBER);
const leaf = LIFE_NODES.find(node => node.enabled && node.itemId === LIFE_ITEM.LEAF);
const START = 1_760_000_000_000;
const nextTurn = () => new Promise(resolve => setImmediate(resolve));

/** Same-origin lock manager model: callback owns lock until its returned promise settles,
 * ifAvailable never queues, and a terminated document releases its locks. The browser
 * test uses the native LockManager; these tests do not claim to validate the UA. */
function lockManager() {
  const active = new Map();
  function window(id) {
    const manager = { async request(name, options, run) {
      assert.equal(name, LIFE_LOOP_SESSION_LOCK);
      assert.deepEqual(options, { mode: 'exclusive', ifAvailable: true });
      if (active.has(name)) return run(null);
      const owner = { id };
      active.set(name, owner);
      try { await run({ name, mode: 'exclusive' }); }
      finally { if (active.get(name) === owner) active.delete(name); }
    } };
    return { manager, terminate() {
      for (const [name, owner] of active) if (owner.id === id) active.delete(name);
    } };
  }
  return { window, active };
}
function storage() {
  let raw = null, reads = 0, writes = 0;
  return {
    get stats() { return { reads, writes }; },
    getItem(key) { assert.equal(key, LIFE_LOOP_STORAGE_KEY); reads++; return raw; },
    setItem(key, value) { assert.equal(key, LIFE_LOOP_STORAGE_KEY); writes++; raw = value; }
  };
}
async function open({ manager }, data, at = START) {
  const lease = await claimLifeLoopSession(manager);
  if (!lease.ok) return lease;
  const store = createLifeLoopStore({ storage: data, now: () => at });
  return { ...lease, store, close() { store.dispose(); lease.release(); } };
}

test('same-timestamp start: only one window can create a writer; denial does not touch storage', async () => {
  const locks = lockManager(), a = locks.window('a'), b = locks.window('b'), data = storage();
  const [first, second] = await Promise.all([open(a, data), open(b, data)]);
  assert.equal(first.ok, true);
  assert.deepEqual(second, { ok: false, code: 'BUSY' });
  assert.deepEqual(data.stats, { reads: 0, writes: 0 });
  assert.equal(first.store.settleHarvest({ attemptId: 'same-at', nodeId: fibre.nodeId }).ok, true);
  first.close(); await nextTurn();
  const next = await open(b, data);
  assert.equal(next.ok, true);
  assert.equal(next.store.state.milestones.startedAt, START);
  assert.equal(next.store.held(LIFE_ITEM.FIBER), 1);
  assert.ok(next.store.settleHarvest({ attemptId: 'second-at', nodeId: leaf.nodeId }).ok);
  assert.deepEqual(next.store.state.bag, { [LIFE_ITEM.FIBER]: 1, [LIFE_ITEM.LEAF]: 1 });
  assert.equal(next.store.state.receipts.length, 2);
  next.close(); await nextTurn();
  assert.equal(locks.active.size, 0);
});

test('losing window can close immediately without events; owner completes and a new window recovers its save', async () => {
  const locks = lockManager(), a = locks.window('a'), b = locks.window('b'), data = storage();
  const first = await open(a, data);
  const denied = await open(b, data);
  assert.equal(denied.code, 'BUSY');
  b.terminate(); // no storage event or operation in the losing window
  assert.ok(first.store.settleHarvest({ attemptId: 'kept-on-close', nodeId: fibre.nodeId }).ok);
  a.terminate(); // browser terminates document, without awaiting application cleanup
  const c = await open(locks.window('c'), data);
  assert.equal(c.ok, true);
  assert.equal(c.store.held(LIFE_ITEM.FIBER), 1);
  assert.ok(c.store.settleHarvest({ attemptId: 'new-window', nodeId: leaf.nodeId }).ok);
  assert.deepEqual(c.store.state.bag, { [LIFE_ITEM.FIBER]: 1, [LIFE_ITEM.LEAF]: 1 });
  c.close(); first.close(); await nextTurn();
  assert.equal(locks.active.size, 0);
});

test('second window is denied instead of silently queued; reload obtains new lock after explicit release', async () => {
  const locks = lockManager(), a = locks.window('a'), b = locks.window('b'), c = locks.window('c');
  const lease = await claimLifeLoopSession(a.manager);
  assert.equal((await claimLifeLoopSession(b.manager)).code, 'BUSY');
  assert.equal(lease.release(), true);
  assert.equal(lease.release(), false);
  await nextTurn();
  const next = await claimLifeLoopSession(c.manager);
  assert.equal(next.ok, true);
  assert.equal((await claimLifeLoopSession(b.manager)).code, 'BUSY');
  next.release(); await nextTurn();
});

test('missing or denied lock APIs fail closed; the notices explain how to continue', async () => {
  for (const locks of [null, {}, { request() { throw Error('forbidden'); } }, { request() { return Promise.reject(Error('denied')); } }]) {
    assert.deepEqual(await claimLifeLoopSession(locks), { ok: false, code: 'UNAVAILABLE' });
  }
  assert.match(LIFE_LOOP_SESSION_NOTICE.BUSY, /닫고.*새로고침/);
  assert.match(LIFE_LOOP_SESSION_NOTICE.UNAVAILABLE, /일반 캠퍼스/);
  assert.match(LIFE_LOOP_SESSION_NOTICE.RETURNED, /새로고침/);
});

test('the runtime acquires before opening any store or installing actions and tears down before release', () => {
  const source = readFileSync(new URL('../src/life-loop/start.js', import.meta.url), 'utf8');
  const boundary = source.indexOf('function startLifeLoopRuntime(');
  const gate = source.slice(0, boundary), runtime = source.slice(boundary);
  assert.match(gate, /locks = windowRef\.navigator\?\.locks \?\? null/);
  assert.match(gate, /await claimLifeLoopSession\(locks\)/);
  assert.match(gate, /if \(!session\.ok\) \{[\s\S]*?return null;/);
  assert.doesNotMatch(gate, /createLifeLoopStore\s*\(/);
  assert.match(runtime, /createLifeLoopStore\s*\(/);
  assert.match(gate, /if \(api\) api\.stop\(\)/);
  assert.match(runtime, /part\.dispose\(\);[\s\S]*?releaseSession\(\);/);
  assert.match(gate, /event\.persisted.*[\s\S]*?"RETURNED"/);
});
