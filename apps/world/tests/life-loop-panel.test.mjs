import test from 'node:test';
import assert from 'node:assert/strict';
import { createBagView } from '../src/life-loop/bag-view.js';
import { LIFE_GOAL, LIFE_ITEM } from '../src/life-loop/life-loop-catalog.js';
import { createLifeLoopChip } from '../src/life-loop/life-loop-chip.js';
import { createLifeLoopMarks } from '../src/life-loop/life-loop-marks.js';
import { createLifeLoopPanel } from '../src/life-loop/life-loop-panel.js';
import { LIFE_NODES, LIFE_NODE_KIND } from '../src/life-loop/life-loop-places.js';
import { nextLifeStep } from '../src/life-loop/life-loop-progress.js';
import { createLifeLoopStore, freshLifeState } from '../src/life-loop/life-loop-store.js';
import { createProjectView, openRequirements } from '../src/life-loop/project-view.js';
import { craftableTimes, createWorkbenchView } from '../src/life-loop/workbench-view.js';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';

const fibres = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER), leaves = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.LEAF);

/** The three windows over a real ledger. Time and timers only move when the test says so. */
function desk({ fibre = 0, fabric = 0, leaf = 0 } = {}) {
  const page = lifeLoopPage(), clock = { now: 1_760_000_000_000 }, timers = [], store = createLifeLoopStore({ now: () => clock.now }), crafted = [], given = [], preview = [];
  let n = 0;
  const createId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, focus = { held: false, free: true, acquire() { if (!this.free) return false; return this.held = true; }, release() { this.held = false; } };
  const gather = (plants, amount) => { for (let got = 0; got < amount;) { for (const { nodeId } of plants) if (got < amount && store.settleHarvest({ attemptId: createId(), nodeId }).ok) got++; clock.now += 60_000; } };
  gather(fibres, fabric * 2);
  for (let k = 0; k < fabric; k++) assert.ok(store.craft({ requestId: createId(), recipeId: 'recipe.plant_fiber_fabric' }).ok);
  gather(fibres, fibre); gather(leaves, leaf);
  const setTimer = (run, ms) => timers.push({ run, ms }), rest = () => { for (const { run } of timers.splice(0)) run(); };
  const element = page.doc.createElement('div'), guides = { allowed: true, works: true, count: 0 };
  const panel = createLifeLoopPanel({ doc: page.doc, focus, views: {
    workbench: createWorkbenchView({ store, createId, setTimer, onCrafted: ({ recipe }) => crafted.push(recipe.recipeId), preview: { element, open: id => preview.push(`open ${id}`), show: id => preview.push(`show ${id}`), close: () => preview.push('close') } }),
    project: createProjectView({ store, createId, setTimer, onContributed: receipt => given.push(receipt) }),
    bag: createBagView({ store, canGuide: () => guides.allowed, onGuide: () => { guides.count++; return guides.works; } })
  } });
  store.subscribe(() => panel.render());
  const find = selector => page.doc.querySelector(selector), confirm = () => find('.life-confirm'), status = () => find('.life-panel-status')?.textContent;
  return { ...page, store, panel, focus, crafted, given, preview, rest, guides, find, confirm, status, press: text => find('#life-loop-panel').querySelectorAll('button').find(node => node.textContent.includes(text)).click(), receipts: () => store.state.receipts.length };
}

test('the window holds the input while it is open and gives the focus back', () => {
  const d = desk(), before = d.doc.createElement('button');
  d.doc.body.append(before); before.focus();
  d.focus.free = false;
  assert.equal(d.panel.open('bag'), false, 'somebody else has the input');
  d.focus.free = true;
  assert.equal(d.panel.open('nothing'), false);
  assert.equal(d.panel.open('bag'), true);
  assert.deepEqual([d.focus.held, d.panel.view, d.find('#life-loop-panel').hidden, d.panel.open('project')], [true, 'bag', false, false]);
  assert.equal(d.find('#life-loop-panel').contains(d.doc.activeElement), true);
  assert.equal(d.find('#life-loop-panel').getAttribute('aria-labelledby'), d.find('h2').id);
  assert.equal(d.key('Escape').defaultPrevented, true);
  assert.deepEqual([d.focus.held, d.panel.view, d.find('#life-loop-panel').hidden, d.doc.activeElement === before], [false, null, true, true]);
  assert.equal(d.panel.close(), false);
  assert.equal(d.key('Escape').defaultPrevented, false, 'a closed window leaves the keys alone');
});

test('Tab goes round inside the window', () => {
  const d = desk({ fibre: 2 });
  d.panel.open('workbench');
  const stops = d.find('#life-loop-panel').querySelectorAll('button:not(:disabled)');
  stops.at(-1).focus();
  assert.equal(d.key('Tab').defaultPrevented, true);
  assert.equal(d.doc.activeElement, stops[0]);
  d.key('Tab', { shiftKey: true });
  assert.equal(d.doc.activeElement, stops.at(-1));
  assert.equal(d.key('Tab', { target: stops[1], shiftKey: false }).defaultPrevented, true, 'the last one again');
  stops[1].focus();
  assert.equal(d.key('Tab').defaultPrevented, false, 'in between the browser goes on');
});

test('typing in a focused field never crafts with F or closes the workbench with Escape', () => {
  const d = desk({ fibre: 2 });
  d.panel.open('workbench');
  const input = d.doc.createElement('input');
  d.doc.body.append(input);
  assert.equal(d.key('KeyF', { target: input }).defaultPrevented, false);
  assert.equal(d.key('Escape', { target: input }).defaultPrevented, false);
  assert.equal(d.panel.view, 'workbench');
  assert.equal(d.store.held(LIFE_ITEM.FIBER), 2);
  d.key('KeyF');
  assert.equal(d.store.held(LIFE_ITEM.FABRIC), 1);
});

test('the workbench: compare, look, confirm once', () => {
  const d = desk({ fibre: 5 });
  d.panel.open('workbench');
  assert.deepEqual(d.preview, [`open ${LIFE_ITEM.FABRIC}`]);
  assert.match(d.find('.life-needs').textContent, /식물섬유5 \/ 2/);
  assert.match(d.confirm().textContent, /식물섬유 2개 사용/);
  assert.equal(d.crafted.length, 0, 'opening it makes nothing');
  d.key('KeyF');
  assert.deepEqual([d.crafted, d.store.held(LIFE_ITEM.FABRIC), d.store.held(LIFE_ITEM.FIBER)], [['recipe.plant_fiber_fabric'], 1, 3]);
  assert.match(d.status(), /직물 1개가 있어요/);
  // A second press at once is the same wish; so is a key that stays down.
  assert.equal(d.confirm().disabled, true);
  d.key('KeyF'); d.key('KeyF', { repeat: true }); d.confirm().click();
  assert.equal(d.store.held(LIFE_ITEM.FABRIC), 1);
  d.rest(); d.key('KeyF');
  assert.deepEqual([d.store.held(LIFE_ITEM.FABRIC), d.store.held(LIFE_ITEM.FIBER)], [2, 1]);
  assert.match(d.status(), /직물 2개가 모였어요.*직물 쿠션/);
  d.rest();
  assert.equal(d.confirm().disabled, true, 'one fibre is not enough');
  assert.match(d.confirm().textContent, /식물섬유 1개가 더 필요해요/);
  d.press('직물 쿠션');
  assert.equal(d.preview.at(-1), `show ${LIFE_ITEM.CUSHION}`);
  assert.match(d.confirm().textContent, /쿠션 만들기/);
  d.key('KeyF');
  assert.deepEqual([d.store.held(LIFE_ITEM.CUSHION), d.store.held(LIFE_ITEM.FABRIC)], [1, 0]);
  d.panel.close();
  assert.equal(d.preview.at(-1), 'close');
});

test('the workbench opens with what comes next', () => {
  const d = desk({ fabric: 2 });
  d.panel.open('workbench');
  assert.match(d.confirm().textContent, /쿠션 만들기/);
  assert.equal(d.find('[aria-pressed="true"]').textContent.includes('직물 쿠션'), true);
  assert.equal(craftableTimes({ plan: { consumes: [{ itemId: 'a', quantity: 2 }, { itemId: 'b', quantity: 1 }] } }, { a: 5, b: 1 }), 1);
});

test('weaving while a desk frame is ready reports the fabric count without a cushion prompt', () => {
  const d = desk({ fabric: 2, fibre: 4 });
  assert.ok(d.store.craft({ requestId: 'cushion-1', recipeId: 'recipe.fabric_cushion' }).ok);
  assert.ok(d.store.place({ requestId: 'place-1', placement: { id: '00000000-0000-4000-8000-0000000000aa', itemId: LIFE_ITEM.CUSHION, surface: 'floor', x: -1.5, z: -.25, yaw: 0 } }).ok);
  d.store.chooseGoal(LIFE_GOAL.FRAME);
  for (const kind of [LIFE_NODE_KIND.LOG, LIFE_NODE_KIND.ORE]) {
    const { nodeId } = LIFE_NODES.find(node => node.kind === kind);
    assert.ok(d.store.settleHarvest({ attemptId: 'gather-' + kind, nodeId }).ok);
  }
  d.panel.open('workbench');
  assert.match(d.confirm().textContent, /탁상 액자 만들기/);
  d.find('[data-focus="recipe.plant_fiber_fabric"]').click();
  d.key('KeyF');
  assert.match(d.status(), /직물 1개가 있어요/);
  d.rest(); d.key('KeyF');
  assert.match(d.status(), /직물 2개가 있어요/);
  assert.match(nextLifeStep(d.store.state).text, /액자 만들기/);
});

test('the notice board: a deliberate amount, never everything by itself and never too much', () => {
  const d = desk({ fabric: 6 });
  d.panel.open('project');
  assert.match(d.find('h2').textContent, /모의/);
  assert.match(d.find('.life-panel-note').textContent, /모의 진행/);
  assert.match(d.find('#life-loop-panel').textContent, /전체 96% · 내가 보탠 재료 0개. 처음 96%는 체험용으로 미리 채워 둔 값이에요/);
  assert.match(d.find('#life-loop-panel').textContent, /실제 공사나 다른 이용자의 기여가 아니고/);
  assert.match(d.confirm().textContent, /^직물 1개 보태기/, 'one, although six are there');
  assert.equal(d.find('[aria-label="하나 적게"]').disabled, true);
  for (let k = 0; k < 9; k++) d.find('[aria-label="하나 많이"]').click();
  assert.match(d.confirm().textContent, /^직물 4개 보태기/, 'no more than the four that are missing');
  assert.equal(d.find('[aria-label="하나 많이"]').disabled, true);
  for (let k = 0; k < 2; k++) d.find('[aria-label="하나 적게"]').click();
  d.key('KeyF'); d.key('KeyF');
  assert.deepEqual([d.given.length, d.given[0].quantity, d.store.held(LIFE_ITEM.FABRIC)], [1, 2, 4]);
  assert.match(d.status(), /직물 2개를 보탰어요. 앞으로 2개/);
  d.rest();
  assert.match(d.confirm().textContent, /^직물 1개 보태기/, 'the amount starts at one again');
  d.find('[aria-label="하나 많이"]').click(); d.key('KeyF'); d.rest();
  assert.equal(d.given.at(-1).projectFinished, true);
  assert.equal(d.confirm(), null, 'finished: nothing left to press');
  assert.match(d.find('#life-loop-panel').textContent, /모의 건설이 공용 라운지까지 모두 끝났어요. 완공은 한 번만/);
  d.key('KeyF');
  assert.deepEqual([d.given.length, d.store.held(LIFE_ITEM.FABRIC)], [2, 2]);
  assert.deepEqual(openRequirements(d.store.state), []);
});

test('the notice board without fabric says where it comes from', () => {
  const d = desk();
  d.panel.open('project');
  assert.equal(d.confirm().disabled, true);
  assert.match(d.find('.life-need-hint').textContent, /직물이 없어요/);
  d.key('KeyF');
  assert.equal(d.given.length, 0);
});

test('the bag tells what is there, leads home and starts over only when asked twice', () => {
  const d = desk({ fibre: 3, leaf: 1 });
  d.panel.open('bag');
  const rows = d.find('.life-bag').querySelectorAll('li').map(row => row.textContent);
  assert.equal(rows.length, 2);
  assert.ok(rows.some(row => row.includes('식물섬유3개')) && rows.some(row => row.includes('낙엽1개')));
  assert.match(d.find('.life-panel-note').textContent, /계정 가방과 따로이고 이 기기에만/);
  assert.match(d.find('#life-loop-panel').textContent, /새로고침하면 사라져요/, 'this browser cannot store');
  d.press('시험 기록 처음부터');
  assert.equal(d.store.held(LIFE_ITEM.FIBER), 3, 'only a question so far');
  d.press('취소'); d.press('시험 기록 처음부터'); d.press('지우기');
  assert.deepEqual([d.store.state.bag, d.receipts()], [{}, 0]);
  d.guides.works = false; d.key('KeyF');
  assert.deepEqual([d.panel.view, d.guides.count], ['bag', 1]);
  assert.match(d.status(), /안내할 수 없어요/);
  d.guides.works = true; d.key('KeyF');
  assert.deepEqual([d.panel.view, d.guides.count], [null, 2]);
  d.guides.allowed = false; d.panel.open('bag');
  assert.equal(d.confirm(), null, 'indoors there is no way to show');
});

test('once the first cushion lies in the room the bag asks what comes next: the build or one more cushion', () => {
  const d = desk({ fabric: 2 }), cards = () => d.find('.life-goals')?.querySelectorAll('button').map(card => [card.textContent, card.getAttribute('aria-pressed'), card.disabled]) ?? null, next = () => d.find('.life-next').textContent;
  d.panel.open('bag');
  assert.deepEqual([cards(), next()], [null, '🛋️ 다음: 작업대에서 쿠션 만들기'], 'nothing to choose on the first round');
  assert.ok(d.store.craft({ requestId: 'cushion-1', recipeId: 'recipe.fabric_cushion' }).ok);
  assert.ok(d.store.place({ requestId: 'place-1', placement: { id: '00000000-0000-4000-8000-0000000000aa', itemId: LIFE_ITEM.CUSHION, surface: 'floor', x: -1.5, z: -.25, yaw: 0 } }).ok);
  assert.deepEqual(cards(), [['🏗️모의 건설에 보태기직물 8/12', 'true', false], ['🛋️쿠션 더 만들기내 방에 1/6', 'false', false], ['🖼️탁상 액자 만들기내 방에 0/6', 'false', false], ['🪙만든 물건 팔기로그인하면 열려요', 'false', true]]);
  assert.equal(next(), '🌿 다음: 모의 건설용 섬유 채집 0/4');
  d.find('[data-focus="goal-CUSHION"]').focus(); d.press('쿠션 더 만들기');
  assert.deepEqual([d.store.state.goal, next(), cards().map(([, pressed]) => pressed)], [LIFE_GOAL.CUSHION, '🌿 다음: 쿠션용 섬유 채집 0/4', ['false', 'true', 'false', 'false']]);
  assert.equal(d.doc.activeElement.dataset.focus, 'goal-CUSHION', 'the focus stays on the card');
  d.press('탁상 액자 만들기');
  assert.equal(next(), '🪓 다음: 목재와 철물 모으기 0/2');
  d.panel.close();
  d.panel.open('workbench');
  assert.equal(d.preview.at(-1), `open ${LIFE_ITEM.FRAME}`);
  assert.equal(d.confirm().disabled, true);
  d.panel.close(); d.panel.open('bag');
  d.press('모의 건설에 보태기');
  assert.equal(next(), '🌿 다음: 모의 건설용 섬유 채집 0/4');
});

test('a goal with nothing left to do cannot be chosen', () => {
  const d = desk({ fabric: 6 });
  assert.ok(d.store.craft({ requestId: 'cushion-1', recipeId: 'recipe.fabric_cushion' }).ok);
  assert.ok(d.store.place({ requestId: 'place-1', placement: { id: '00000000-0000-4000-8000-0000000000aa', itemId: LIFE_ITEM.CUSHION, surface: 'floor', x: -1.5, z: -.25, yaw: 0 } }).ok);
  assert.ok(d.store.contribute({ requestId: 'give-1', itemId: LIFE_ITEM.FABRIC, quantity: 4 }).receipt.projectFinished);
  d.panel.open('bag');
  const [build, cushion] = d.find('.life-goals').querySelectorAll('button');
  assert.deepEqual([build.disabled, cushion.disabled], [true, false]);
  assert.match(build.textContent, /모두 끝났어요/);
  assert.match(d.find('.life-next').textContent, /한 바퀴 완료/);
  cushion.click();
  assert.match(d.find('.life-next').textContent, /쿠션용 섬유 채집 0\/4/);
});

test('a change from another tab redraws the window and keeps the focus on the same button', () => {
  const d = desk({ fabric: 3 });
  d.panel.open('project');
  d.find('[aria-label="하나 많이"]').focus();
  d.store.contribute({ requestId: 'elsewhere-0001', itemId: LIFE_ITEM.FABRIC, quantity: 1 });
  assert.equal(d.doc.activeElement.getAttribute('aria-label'), '하나 많이');
  assert.equal(d.doc.activeElement.isConnected, true);
  d.panel.dispose();
  assert.deepEqual([d.find('#life-loop-panel'), d.doc.listeners.length, d.focus.held], [null, 0, false]);
});

test('the chip names the step, the way and the key, and opens the bag', () => {
  const page = lifeLoopPage(), opened = [], chip = createLifeLoopChip({ doc: page.doc, onOpen: () => opened.push(true) }), step = nextLifeStep(freshLifeState(1000));
  chip.update(step, true, { name: '섬유풀', distance: '72m', turn: 44 });
  assert.match(chip.element.textContent, /섬유풀 72m섬유풀 채집하기0\/4/);
  assert.equal(page.doc.querySelector('.life-chip-arrow').style.transform, 'rotate(40deg)');
  assert.match(chip.element.getAttribute('aria-label'), /섬유풀 채집하기 0\/4. 실습 가방 열기/);
  chip.update(step, true, null);
  assert.match(chip.element.textContent, /시험판/);
  assert.equal(page.doc.querySelector('.life-chip-arrow').hidden, true);
  chip.element.click();
  chip.update(step, false);
  assert.deepEqual([opened.length, chip.element.hidden, chip.element.getAttribute('aria-keyshortcuts')], [1, true, 'B']);
  chip.dispose();
  assert.equal(page.doc.querySelector('.life-chip'), null);
});

test('the marks follow the scene: a name, a ring that always shows, and a gain that rises alone', () => {
  const page = lifeLoopPage(), screen = { x: 200, y: 300, z: 5 }, point = { clone: () => point };
  const marks = createLifeLoopMarks({ doc: page.doc, camera: { camera: { worldToScreen: () => screen } }, canvas: { clientWidth: 390, clientHeight: 844, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }) }, reducedMotion: () => true });
  const root = page.doc.querySelector('.life-marks'), label = page.doc.querySelector('.life-mark'), ring = page.doc.querySelector('.life-ring');
  assert.equal(root.getAttribute('aria-hidden'), 'true', 'the F button and the status line say the same aloud');
  marks.name({ point, icon: '🌿', title: '섬유풀', hint: 'F를 길게', near: true }); marks.update(.1);
  assert.deepEqual([label.hidden, label.classList.contains('is-near'), ring.hidden], [false, true, true]);
  assert.match(label.style.left, /200px/);
  screen.z = -1; marks.update(.1);
  assert.equal(label.hidden, true, 'behind the camera');
  marks.hold({ point, icon: '🧺', progress: .5 }); marks.update(.1);
  assert.deepEqual([label.hidden, ring.hidden], [true, false], 'whoever holds always sees how long it takes');
  const half = Number(page.doc.querySelector('.life-ring-fill').style.strokeDashoffset);
  marks.hold({ point, icon: '🧺', progress: 1 }); marks.update(.1);
  assert.ok(half > 0 && Number(page.doc.querySelector('.life-ring-fill').style.strokeDashoffset) === 0);
  screen.z = 5; marks.hold(null); marks.gain(point, '🌿 식물섬유 +1');
  assert.match(page.doc.querySelector('.life-gain').style.left, /px/, 'it has its place before the next frame');
  marks.update(.1);
  assert.deepEqual([label.hidden, page.doc.querySelector('.life-gain').textContent, page.doc.querySelector('.life-gain').dataset.still], [true, '🌿 식물섬유 +1', 'true']);
  marks.update(1.5); marks.update(.1);
  assert.deepEqual([page.doc.querySelector('.life-gain'), label.hidden], [null, false]);
  marks.update(.1, false);
  assert.equal(root.hidden, true);
  marks.dispose();
  assert.equal(page.doc.querySelector('.life-marks'), null);
});
