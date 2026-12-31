import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITY_ATTEMPT_STATE as STATE } from '../src/activity/activity-contract.js';
import { createContextActionController } from '../src/context-action.js';
import { createHarvestAttempts, HARVEST_GAP_MS, HARVEST_STEP_MS } from '../src/life-loop/harvest-attempt.js';
import { createHoldInput, HOLD_SOURCE } from '../src/life-loop/hold-input.js';
import { LIFE_ITEM } from '../src/life-loop/life-loop-catalog.js';
import { createLifeLoopGathering, GATHER_ACTION_ID, GATHER_PRIORITY, growth, HARVEST_END_TEXT, nearestNode } from '../src/life-loop/life-loop-gathering.js';
import { LIFE_NODES, LIFE_NODE_KIND } from '../src/life-loop/life-loop-places.js';
import { createLifeLoopStore } from '../src/life-loop/life-loop-store.js';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';

const fibre = LIFE_NODES.find(node => node.kind === LIFE_NODE_KIND.FIBER), leaf = LIFE_NODES.find(node => node.kind === LIFE_NODE_KIND.LEAF);

/** The whole way from a key or a finger to the ledger, with the real slot, the real attempt and the real ledger. */
function yard({ at = fibre.position } = {}) {
  const clock = { now: 1_760_000_000_000 }, page = lifeLoopPage(), { windowRef, doc, send } = page, button = doc.createElement('button');
  doc.body.append(button);
  const store = createLifeLoopStore({ now: () => clock.now }), said = [], gains = [], calls = [];
  const contextActions = createContextActionController({ button, shortcut: 'F', coarsePointer: false });
  const situation = { position: { x: at.x, z: at.z }, grounded: true, moving: false, firstPerson: false, blocked: null };
  let gathering = null, n = 0;
  const hold = createHoldInput({ windowRef, documentRef: doc, button, isHoldAction: () => gathering.isHoldAction(), interact: () => contextActions.trigger(), onRelease: (source, reason) => gathering.release(source, reason) });
  gathering = createLifeLoopGathering({
    store, contextActions, getSituation: () => ({ ...situation, position: { ...situation.position } }), holdSource: () => hold.source, createId: () => `attempt-${++n}`, now: () => clock.now,
    view: { setGrowth() {}, shake: (id, on) => calls.push(`shake ${on}`), flyBits: () => calls.push('bits') },
    tool: { show: kind => calls.push(`tool ${kind}`), hide: () => calls.push('tool away'), update: () => ({}) },
    basketPoint: () => ({ x: 0, y: 0, z: 0 }), facePoint: point => calls.push(`face ${point.x}`), onStatus: text => said.push(text), onGain: gain => gains.push(gain)
  });
  // As main.js does it: F asks the slot, once per press.
  windowRef.addEventListener('keydown', event => { if (event.code === 'KeyF' && !event.repeat) contextActions.trigger(); });
  const frame = (ms = 50) => { clock.now += ms; gathering.update(ms / 1000); contextActions.refresh(); };
  const frames = (total, ms = 50) => { for (let t = 0; t < total; t += ms) frame(ms); };
  frame();
  return { ...page, button, store, said, gains, calls, contextActions, situation, gathering, hold, clock, frame, frames,
    keyDown: (repeat = false) => page.key('KeyF', { repeat }), keyUp: () => page.key('KeyF', { up: true }),
    fingerDown: (pointerId = 1, more = {}) => send('pointerdown', button, { pointerId, isPrimary: pointerId === 1, pointerType: 'touch', button: 0, ...more }), fingerUp: (pointerId = 1) => send('pointerup', doc.body, { pointerId }),
    // What the browser adds once a finger or a mouse is lifted, and what a key or a screen reader does instead.
    fingerClick: () => send('click', button, { detail: 1 }), activate: () => send('click', button, { detail: 0 }),
    fibres: () => store.held(LIFE_ITEM.FIBER) };
}

test('an attempt ends exactly once, and only a finished one asks the ledger', () => {
  const settled = [], ends = [], attempts = createHarvestAttempts({ createId: () => `a-${settled.length + ends.length}`, settle: request => { settled.push(request); return { ok: true, receipt: { grants: [] } }; }, onEnd: outcome => { ends.push(outcome); attempts.cancel('AGAIN'); } });
  assert.equal(attempts.cancel('NOTHING'), null);
  assert.ok(attempts.begin(fibre, 'KEY'));
  assert.equal(attempts.begin(leaf, 'KEY'), null, 'one at a time');
  let steps = 0;
  while (!attempts.advance(50)) steps++;
  assert.equal((steps + 1) * 50, fibre.holdMs);
  assert.deepEqual([settled.length, ends.length, ends[0].state, attempts.active], [1, 1, STATE.SUCCEEDED, false]);
  assert.equal(attempts.advance(5000), null);
  assert.equal(attempts.cancel('LATE'), null);
  attempts.begin(fibre, 'KEY'); attempts.advance(100);
  assert.equal(attempts.cancel('MOVED').state, STATE.CANCELLED);
  assert.deepEqual([settled.length, ends.length], [1, 2]);
});

test('a slow picture counts for at most a tenth of a second and a long gap ends the attempt', () => {
  const settled = [], attempts = createHarvestAttempts({ createId: () => 'a', settle: request => { settled.push(request); return { ok: true, receipt: {} }; } });
  attempts.begin(fibre, 'KEY');
  for (let k = 0; k < 5; k++) attempts.advance(900);
  assert.equal(attempts.progress, 5 * HARVEST_STEP_MS / fibre.holdMs);
  const outcome = attempts.advance(HARVEST_GAP_MS + 1);
  assert.deepEqual([outcome.state, outcome.code, settled.length], [STATE.EXPIRED, 'FRAME_GAP', 0]);
  attempts.begin(fibre, 'KEY');
  assert.equal(attempts.advance(NaN).code, 'FRAME_GAP');
});

test('a ledger that refuses or breaks gives nothing and ends the attempt', t => {
  t.mock.method(console, 'warn', () => {});
  for (const [settle, code] of [[() => ({ ok: false, code: 'BAG_FULL' }), 'BAG_FULL'], [() => { throw new Error('broken'); }, 'UNKNOWN'], [() => null, 'UNKNOWN']]) {
    const attempts = createHarvestAttempts({ createId: () => 'a', settle });
    attempts.begin(leaf, 'KEY');
    let outcome = null;
    while (!(outcome = attempts.advance(100)));
    assert.deepEqual([outcome.state, outcome.code, outcome.receipt, attempts.active], [STATE.FAILED, code, null, false]);
  }
});

test('F held for its time gives one fibre; holding on gives no second one', () => {
  const y = yard();
  assert.equal(y.contextActions.active.id, GATHER_ACTION_ID);
  assert.equal(y.contextActions.active.priority, GATHER_PRIORITY);
  assert.match(y.button.textContent, /섬유 채집 \(길게\)/);
  y.keyDown();
  assert.equal(y.gathering.active, true);
  assert.deepEqual(y.calls.slice(0, 3), [`face ${fibre.position.x}`, `tool ${LIFE_NODE_KIND.FIBER}`, 'shake true']);
  for (let k = 0; k < 10; k++) y.keyDown(true); // what a keyboard sends while a key stays down
  y.frames(fibre.holdMs - 100);
  assert.equal(y.fibres(), 0);
  y.frames(200);
  assert.deepEqual([y.fibres(), y.gains.length, y.gathering.active], [1, 1, false]);
  y.frames(3000);
  y.keyUp();
  assert.equal(y.fibres(), 1);
  assert.match(y.button.textContent, /다시 자라는 중 \d+초/);
  assert.equal(y.button.disabled, true);
  y.keyDown(); y.frames(2500); y.keyUp();
  assert.equal(y.fibres(), 1, 'an empty plant gives nothing');
  y.clock.now += fibre.regrowMs; y.frame();
  y.keyDown(); y.frames(fibre.holdMs + 100); y.keyUp();
  assert.equal(y.fibres(), 2, 'grown back');
});

test('a finger on the button works the same, and the click that follows it is not a second press', () => {
  const y = yard({ at: leaf.position });
  y.fingerDown(); y.frames(leaf.holdMs + 50); y.fingerUp(); const click = y.fingerClick();
  assert.deepEqual([y.store.held(LIFE_ITEM.LEAF), click.defaultPrevented], [1, true]);
  y.clock.now += leaf.regrowMs; y.frame();
  y.fingerDown(); y.frames(300); y.fingerUp(); y.fingerClick(); y.frames(leaf.holdMs * 2);
  assert.deepEqual([y.store.held(LIFE_ITEM.LEAF), y.gathering.active], [1, false], 'a tap is not a hold');
  assert.equal(y.said.at(-1), HARVEST_END_TEXT.RELEASED);
  y.fingerDown(); y.fingerDown(2); y.frames(200); y.fingerUp(2); y.frames(leaf.holdMs); y.fingerUp();
  assert.equal(y.store.held(LIFE_ITEM.LEAF), 2, 'a second finger neither starts nor stops anything');
  assert.equal(y.send('contextmenu', y.button).defaultPrevented, true, 'a long press opens no menu over the game');
  y.fingerDown(); assert.equal(y.send('contextmenu', y.button).defaultPrevented, false, 'the plant is empty, so nothing is held');
});

test('a hold the phone itself takes away says so', () => {
  for (const [code, happen] of Object.entries({ POINTER_CANCELLED: y => y.send('pointercancel', y.doc.body, { pointerId: 1 }), SCREEN_TURNED: y => y.send('orientationchange', y.windowRef) })) {
    const y = yard();
    y.fingerDown(); y.frames(300); happen(y); y.frames(fibre.holdMs * 2);
    assert.deepEqual([y.gathering.active, y.fibres(), y.said], [false, 0, [HARVEST_END_TEXT[code]]], code);
  }
});

test('a touch that holds is kept from the browser, which would take a sliding finger for a scroll', () => {
  const y = yard();
  y.fingerDown(); assert.equal(y.send('touchstart', y.button).defaultPrevented, true);
  y.frames(fibre.holdMs + 50); y.fingerUp();
  assert.equal(y.fibres(), 1);
  y.contextActions.set('other', { id: 'other', label: '작업대 쓰기', priority: 205, distance: 0, trigger: () => {} });
  y.fingerDown(); assert.equal(y.send('touchstart', y.button).defaultPrevented, false, 'a tap still needs its click');
});

test('a finger that lifts long after its hold was ended starts nothing any more', () => {
  const ways = { 'losing the window': y => y.send('blur', y.windowRef), 'the page being hidden': y => { y.doc.hidden = true; y.send('visibilitychange', y.doc); y.doc.hidden = false; }, 'turning the phone': y => y.send('orientationchange', y.windowRef),
    'jumping': y => { y.situation.grounded = false; y.frame(); y.situation.grounded = true; }, 'a window': y => { y.situation.blocked = 'INPUT_LOCKED'; y.frame(); y.situation.blocked = null; } };
  for (const [name, happen] of Object.entries(ways)) {
    const y = yard();
    y.fingerDown(); y.frames(300); happen(y);
    y.frames(fibre.holdMs * 2); y.fingerUp(); y.fingerClick(); y.frames(fibre.holdMs * 2);
    assert.deepEqual([y.gathering.active, y.fibres(), y.store.state.receipts.length], [false, 0, 0], name);
    y.fingerDown(); y.frames(fibre.holdMs + 50); y.fingerUp(); y.fingerClick();
    assert.equal(y.fibres(), 1, `${name}: the next whole hold counts`);
  }
});

test('a picture that stands still ends the hold and says so', () => {
  const y = yard();
  y.keyDown(); y.frames(600); y.frame(2000);
  assert.deepEqual([y.gathering.active, y.said], [false, [HARVEST_END_TEXT.FRAME_GAP]]);
  y.frames(fibre.holdMs * 2);
  assert.equal(y.fibres(), 0, 'the same press starts nothing new');
  y.keyUp(); y.keyDown(); y.frames(fibre.holdMs);
  assert.equal(y.fibres(), 1);
});

test('the click a finger leaves behind belongs to the press it began with, whatever the button says by then', () => {
  const y = yard(), pressed = [], other = priority => ({ id: 'other', label: '작업대 쓰기', priority, distance: 0, trigger: () => pressed.push(priority) });
  y.fingerDown(); y.frames(fibre.holdMs + 50);
  y.contextActions.set('other', other(205)); y.frames(1000); y.fingerUp(); y.fingerClick();
  assert.deepEqual([y.fibres(), y.contextActions.active.id, pressed], [1, 'other', []], 'held for the plant: the workbench stays closed');
  y.fingerDown(); y.fingerUp(); y.fingerClick();
  assert.deepEqual(pressed, [205], 'the next tap opens it');
  // The other way round: pressed while the button said something else, lifted when the plant is ready.
  y.fingerDown(); y.contextActions.clear('other'); y.clock.now += fibre.regrowMs; y.frame();
  assert.equal(y.contextActions.active.id, GATHER_ACTION_ID);
  y.fingerUp(); y.fingerClick(); y.frames(fibre.holdMs * 2);
  assert.deepEqual([y.gathering.active, y.fibres(), pressed], [false, 1, [205]]);
});

test('a button pressed without holding counts as holding until it is pressed again', () => {
  const y = yard();
  y.activate();
  assert.equal(y.hold.source, HOLD_SOURCE.ASSIST);
  y.frames(500);
  assert.equal(y.gathering.active, true);
  y.activate();
  assert.deepEqual([y.gathering.active, y.fibres()], [false, 0]);
  y.activate(); y.frames(fibre.holdMs + 50);
  assert.equal(y.fibres(), 1);
  const enter = repeat => y.send('keydown', y.button, { code: 'Enter', key: 'Enter', repeat }).defaultPrevented;
  y.clock.now += fibre.regrowMs; y.frame();
  assert.deepEqual([enter(false), enter(true)], [false, true], 'Enter kept down is one press, not many');
});

test('whatever takes the player away ends the attempt without a gain and without a second chance', () => {
  const ways = {
    'letting go of F': y => y.keyUp(), 'losing the window': y => y.send('blur', y.windowRef), 'the page going away': y => y.send('pagehide', y.windowRef),
    'the page being hidden': y => { y.doc.hidden = true; y.send('visibilitychange', y.doc); }, 'turning the phone': y => y.send('orientationchange', y.windowRef),
    'walking off': y => { y.situation.moving = true; }, 'being pushed away': y => { y.situation.position.x += .4; }, 'jumping or falling': y => { y.situation.grounded = false; },
    'changing the view': y => { y.situation.firstPerson = true; }, 'a window, a fight, a ride or another room': y => { y.situation.blocked = 'WINDOW'; },
    'a stalled page': y => y.frame(HARVEST_GAP_MS + 200), 'the trial ending': y => y.gathering.dispose()
  };
  for (const [name, happen] of Object.entries(ways)) {
    const y = yard();
    y.keyDown(); y.frames(fibre.holdMs - 200);
    assert.equal(y.gathering.active, true, name);
    happen(y);
    if (name !== 'the trial ending') y.frame();
    assert.equal(y.gathering.active, false, name);
    // Everything back to normal, the key still down: the ended attempt must not go on.
    Object.assign(y.situation, { moving: false, grounded: true, firstPerson: false, blocked: null, position: { ...fibre.position } });
    if (name !== 'the trial ending') y.frames(fibre.holdMs * 2);
    assert.deepEqual([y.fibres(), y.gains.length, y.store.state.receipts.length], [0, 0, 0], name);
    assert.equal(y.store.nodeReady(fibre.nodeId), true, `${name}: the plant is still there`);
    assert.ok(y.calls.includes('tool away') && y.calls.at(-1) !== 'shake true', name);
  }
});

test('a press while still walking counts once the player stands, and not if they walk on', () => {
  const y = yard();
  y.situation.moving = true; y.frame(); y.keyDown(); y.frames(150);
  assert.equal(y.gathering.active, true);
  y.situation.moving = false; y.frames(fibre.holdMs);
  assert.equal(y.fibres(), 1);
  const z = yard();
  z.situation.moving = true; z.frame(); z.keyDown();
  z.situation.position.z -= .5; z.frame();
  assert.deepEqual([z.gathering.active, z.said], [false, [HARVEST_END_TEXT.MOVED]]);
});

test('nothing is offered far away, in the air or while something else has the player', () => {
  const y = yard({ at: { x: 0, z: -98 } });
  assert.equal(y.contextActions.active, null);
  assert.equal(y.gathering.near, null);
  y.situation.position = { ...fibre.position }; y.situation.blocked = 'MOUNTED'; y.frame();
  assert.equal(y.contextActions.active, null);
  y.situation.blocked = null; y.situation.grounded = false; y.frame(); y.keyDown(); y.frames(2500);
  assert.equal(y.fibres(), 0);
  // The slot may still show what was true a frame ago: it is asked again at the press itself.
  const z = yard(); z.situation.position = { x: 0, z: -98 }; z.keyDown();
  assert.equal(z.gathering.active, false);
});

test('while holding the slot stays with the plant, and an empty plant steps back behind everything', () => {
  const y = yard(), talk = { id: 'npc', label: '대화', priority: 300, distance: .1, trigger: () => true };
  y.keyDown(); y.contextActions.set('npc', talk); y.frame();
  assert.equal(y.contextActions.active.id, GATHER_ACTION_ID);
  y.frames(fibre.holdMs);
  assert.equal(y.contextActions.active.id, 'npc');
  y.contextActions.set('npc', { ...talk, priority: 91 }); y.frame();
  assert.equal(y.contextActions.active.id, 'npc', 'the regrowing plant only informs');
});

test('the nearest ready plant comes first and grows back in full view', () => {
  const store = createLifeLoopStore({ now: () => 1000 }), between = { x: (LIFE_NODES[0].position.x + LIFE_NODES[2].position.x) / 2, z: LIFE_NODES[0].position.z };
  assert.equal(nearestNode(store, { x: 0, z: 0 }), null);
  const first = nearestNode(store, between, 10).node;
  store.settleHarvest({ attemptId: 'a', nodeId: first.nodeId });
  const next = nearestNode(store, first.position, 10);
  assert.notEqual(next.node.nodeId, first.nodeId, 'an empty one only when there is no other');
  assert.equal(nearestNode(store, first.position).node.nodeId, first.nodeId);
  assert.deepEqual([growth(0, 60_000, 1), growth(60_000, 60_000, 0), growth(60_000, 60_000, 30_000), growth(60_000, 60_000, 60_000)], [1, 0, .5, 1]);
  assert.ok(growth(60_000, 60_000, 59_999) < 1, 'never looks ready before it is');
});

test('nothing listens any more after the input is taken away', () => {
  const y = yard();
  y.keyDown(); y.hold.dispose(); y.gathering.dispose(); y.contextActions.refresh();
  assert.deepEqual([y.windowRef.listeners.map(({ type }) => type), y.doc.listeners.length], [['keydown'], 0], 'only what stands for main.js here');
  assert.equal(y.contextActions.active, null);
  assert.equal(y.fibres(), 0);
});

for (const node of LIFE_NODES.filter(node => [LIFE_NODE_KIND.LOG, LIFE_NODE_KIND.ORE].includes(node.kind))) {
  test(`${node.name}: cut short with no change to the node, inventory or receipts`, () => {
    const interrupted = {
      release: y => y.fingerUp(),
      move: y => { y.situation.moving = true; },
      view: y => { y.situation.firstPerson = true; },
      blur: y => y.send('blur', y.windowRef),
      hidden: y => { y.doc.hidden = true; y.send('visibilitychange', y.doc); },
      cancelled: y => y.send('pointercancel', y.doc.body, { pointerId: 1 }),
      otherControl: y => y.send('pointerdown', y.doc.body, { pointerId: 2, isPrimary: false, pointerType: 'touch' }),
      panel: y => { y.situation.blocked = 'INPUT_LOCKED'; },
      transport: y => { y.situation.blocked = 'MOUNTED'; }
    };
    for (const [name, stop] of Object.entries(interrupted)) {
      const y = yard({ at: node.position });
      y.fingerDown(); y.frames(node.holdMs - 100);
      assert.ok(y.gathering.active && y.calls.includes(`tool ${node.kind}`));
      stop(y); y.frames(node.holdMs); y.fingerUp(); y.fingerClick(); y.frames(node.holdMs);
      assert.deepEqual([y.gathering.active, y.store.held(node.itemId), y.store.nodeReadyAt(node.nodeId),
        y.gains.length, y.store.state.receipts.length, y.calls.includes('bits')], [false, 0, 0, 0, 0, false], name);
    }
  });

  test(`${node.name}: hold past completion, wait and harvest once more`, () => {
    const y = yard({ at: node.position });
    assert.ok(y.button.textContent.includes(node.verb));
    y.keyDown(); y.frames(node.holdMs);
    const at = y.clock.now + node.regrowMs;
    const counts = () => [y.store.held(node.itemId), y.store.state.receipts.length, y.gains.length, y.calls.filter(c => c === 'bits').length];
    assert.deepEqual(counts(), [1, 1, 1, 1]);
    assert.equal(y.store.nodeReadyAt(node.nodeId), at);
    assert.match(y.button.textContent, /다시 준비 중 60초/);
    y.keyDown(true); y.frames(node.holdMs); y.keyUp();
    y.fingerDown(); y.frames(node.holdMs); y.fingerUp(); y.fingerClick();
    assert.deepEqual(counts(), [1, 1, 1, 1]);
    assert.equal(y.store.nodeReadyAt(node.nodeId), at);
    y.clock.now = at - 50; y.frame();
    y.fingerDown(); y.frames(node.holdMs); y.fingerUp(); y.fingerClick();
    assert.deepEqual(counts(), [2, 2, 2, 2]);
  });
}
