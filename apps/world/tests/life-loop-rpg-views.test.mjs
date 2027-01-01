import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContextActionController } from '../src/context-action.js';
import { createBagView } from '../src/life-loop/bag-view.js';
import { frameSlots } from '../src/life-loop/frame-slots.js';
import { createGrowthPage } from '../src/life-loop/growth-view.js';
import { LIFE_GOAL, LIFE_ITEM, LIFE_POSTCARD_IDS, LIFE_STACK_LIMIT } from '../src/life-loop/life-loop-catalog.js';
import { createLifeLoopChip } from '../src/life-loop/life-loop-chip.js';
import { createLifeLoopGathering, HARVEST_END_TEXT } from '../src/life-loop/life-loop-gathering.js';
import { createLifeLoopMarks } from '../src/life-loop/life-loop-marks.js';
import { createLifeLoopPanel } from '../src/life-loop/life-loop-panel.js';
import { LIFE_NODE_KIND, LIFE_NODES } from '../src/life-loop/life-loop-places.js';
import { createLifeLoopStore, freshLifeState, LIFE_LOOP_STORAGE_KEY } from '../src/life-loop/life-loop-store.js';
import { gainWords, harvestPlan, LIFE_SKILL, LIFE_SKILLS, TECHNIQUES, turnWords } from '../src/life-loop/life-rpg-growth.js';
import { LIFE_QUEST, questStatus, TRACK_DAILY } from '../src/life-loop/life-rpg-quests.js';
import { createProjectView } from '../src/life-loop/project-view.js';
import { createQuestsPage } from '../src/life-loop/quests-view.js';
import { createSeniorView } from '../src/life-loop/senior-view.js';
import { createWorkbenchView } from '../src/life-loop/workbench-view.js';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';

const START = Date.parse('2027-01-01T03:00:00.000Z'), DAY = 86_400_000; // noon in Korea
const T = Object.fromEntries(TECHNIQUES.map(({ techniqueId }) => [techniqueId.split('.').at(-1), techniqueId]));
const xpOf = (...values) => Object.fromEntries(LIFE_SKILLS.map(({ skillId }, i) => [skillId, values[i] ?? 0]));
const [log] = LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.LOG);
const cushion = { id: '00000000-0000-4000-8000-0000000000c1', itemId: LIFE_ITEM.CUSHION, surface: 'floor', x: -1.5, z: -.25, yaw: 0 };
const FRAMES = frameSlots('00000000-0000-4000-8000-0000000000f1', 180, () => true).filter((slot, i, all) => i === 0 || i === all.length - 1);
const framed = { id: '00000000-0000-4000-8000-0000000000f1', itemId: LIFE_ITEM.FRAME, surface: 'desk', x: FRAMES[0].x, z: FRAMES[0].z, yaw: FRAMES[0].yaw };
const stamps = { startedAt: START - 9, firstHarvestAt: START - 8, firstCushionAt: START - 7, firstPlacedAt: START - 6, firstFrameAt: START - 5, firstExhibitedAt: START - 4 };

/** All windows of the errands over a real ledger. Time, timers and the way to the senior only move when asked. */
function desk({ rpg = {}, bag = {}, placements = [], cards = {}, milestones = {}, goal } = {}) {
  const page = lifeLoopPage(), clock = { at: START }, timers = [], fresh = freshLifeState(START), done = [], learned = [], where = { near: true, other: false };
  const map = new Map([[LIFE_LOOP_STORAGE_KEY, JSON.stringify({ ...fresh, bag, placements, postcardByPlacementId: cards, milestones: { ...fresh.milestones, ...milestones }, ...goal ? { goal } : {}, rpg: { ...fresh.rpg, ...rpg } })]]);
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)) }, store = createLifeLoopStore({ storage, now: () => clock.at });
  let n = 0;
  const createId = () => `v-${++n}`, focus = { held: false, acquire() { return this.held = true; }, release() { this.held = false; } }, setTimer = (run, ms) => timers.push({ run, ms });
  const senior = createSeniorView({ store, createId, setTimer, inReach: () => where.near, otherGuidance: () => where.other, onDone: entry => done.push(entry) });
  const growth = createGrowthPage({ store, createId, setTimer, onLearned: receipt => learned.push(receipt.techniqueId) });
  const panel = createLifeLoopPanel({ doc: page.doc, focus, views: {
    senior, bag: createBagView({ store, growth, quests: createQuestsPage({ store, otherGuidance: () => where.other }) }),
    workbench: createWorkbenchView({ store, createId, setTimer, preview: { element: page.doc.createElement('div'), open() {}, show() {}, close() {} } }), project: createProjectView({ store, createId, setTimer })
  } });
  store.subscribe(() => panel.render());
  const find = selector => page.doc.querySelector(selector), root = () => find('#life-loop-panel');
  return { ...page, clock, store, panel, senior, growth, done, learned, where, find, focus, createId, nextTimer: () => timers.shift().run(), rest: () => { for (const { run } of timers.splice(0)) run(); },
    text: () => root().textContent, status: () => find('.life-panel-status')?.textContent, confirm: () => find('.life-confirm'),
    press: text => root().querySelectorAll('button').find(node => node.textContent.includes(text)).click(), focusOn: key => find(`[data-focus="${key}"]`), ids: () => n };
}
const exhibited = { placements: [cushion, framed], cards: { [framed.id]: LIFE_POSTCARD_IDS[1] }, milestones: stamps };
const Q = (one = {}, two = {}) => ({ Q1: { acceptedAt: null, reportedAt: null, ...one }, Q2: { acceptedAt: null, madeAt: null, reportedAt: null, ...two } });
const past = { acceptedAt: START - 3, reportedAt: START - 2 };

test('the bag, growth and errands are pages of one window, which opens on the bag', () => {
  const d = desk({ rpg: { xp: xpOf(0, 100, 0, 0) } });
  d.panel.open('bag');
  const tabs = () => d.find('.life-tabs').querySelectorAll('button').map(tab => [tab.textContent, tab.getAttribute('aria-pressed')]);
  assert.deepEqual(tabs(), [['가방', 'true'], ['성장', 'false'], ['의뢰', 'false']]);
  assert.match(d.focusOn('tab-growth').getAttribute('aria-label'), /배울 수 있는 기술/);
  assert.ok(d.focusOn('tab-growth').querySelector('.life-dot'), 'a point waits there');
  d.focusOn('tab-growth').click();
  assert.deepEqual([d.panel.view, tabs()[1][1], d.doc.activeElement.dataset.focus, d.confirm()], ['bag', 'true', 'tab-growth', null], 'F spends nothing on this page');
  assert.match(d.find('.life-panel-note').textContent, /이 기기의 생활 실습.*낚시 기술과는 따로/);
  d.focusOn('tab-quests').click();
  assert.match(d.find('.life-panel-note').textContent, /이 기기의 생활 실습.*계정 퀘스트/);
  d.panel.close(); d.panel.open('bag');
  assert.equal(tabs()[0][1], 'true');
});

test('growth: what a technique takes and changes is told before the point is spent, and nothing is spent by itself', () => {
  const d = desk({ rpg: { xp: xpOf(0, 300, 0, 0) } });
  d.panel.open('bag'); d.focusOn('tab-growth').click();
  const cards = () => d.find('.life-techniques').querySelectorAll('.life-technique').map(card => [card.dataset.technique, card.dataset.state]);
  assert.equal(d.find('.life-skill[aria-pressed="true"]').dataset.skill, LIFE_SKILL.WOODCUTTING, 'it opens where there is something to learn');
  assert.deepEqual(cards(), [[T.clean_cut, 'open'], [T.stump, 'locked'], [T.split, 'locked']]);
  const card = id => d.find(`[data-technique="${id}"]`).textContent;
  assert.match(card(T.clean_cut), /정교한 벌목＋ 학습 가능.*1\.8초→1\.6초.*✓ 벌목 Lv\.2.*배우기 · 1점 쓰고 1점 남아요/);
  assert.match(card(T.stump), /🔒 잠김.*60초→50초.*‘정교한 벌목’ 먼저 배우기/);
  assert.deepEqual(d.store.state.rpg.learned, []);
  assert.deepEqual(d.find('#life-loop-panel').querySelectorAll('.life-xp').map(bar => bar.getAttribute('aria-valuenow')), ['50', '50'], 'the bars show the numbers beside them: 300 of 600');
  const button = d.focusOn(`learn-${T.clean_cut}`);
  button.click(); button.click();
  assert.deepEqual([d.store.state.rpg.learned, d.learned], [[T.clean_cut], [T.clean_cut]], 'a double press is one wish');
  assert.match(d.status(), /‘정교한 벌목’ 습득/);
  assert.equal(d.focusOn(`learn-${T.stump}`).disabled, true, 'the next card rests before it can be pressed');
  d.rest();
  assert.deepEqual(cards(), [[T.clean_cut, 'learned'], [T.stump, 'open'], [T.split, 'open']]);
  assert.match(card(T.split), /배우기 · 1점 쓰고 0점 남아요/);
  d.focusOn(`learn-${T.split}`).click(); d.rest();
  assert.match(card(T.split), /다음 보너스 · 3번째에 \+1/);
  // Giving back: asked twice, only this skill, and the XP stays.
  const before = d.store.state.rpg.xp;
  d.press('벌목 기술 되돌리기');
  assert.match(d.find('.life-reset').textContent, /2개를 되돌리고 2점을 돌려받을까요\? XP와 재료는 그대로/);
  d.press('취소');
  assert.equal(d.store.state.rpg.learned.length, 2);
  d.press('벌목 기술 되돌리기'); d.focusOn('unlearn-yes').click();
  assert.deepEqual([d.store.state.rpg.learned, d.store.state.rpg.xp], [[], before]);
  assert.match(d.status(), /2점을 돌려받았어요/);
  d.rest();
  assert.equal(d.find('.life-reset'), null);
});

test('at the last level shown there is no next amount, and the XP is still told', () => {
  const d = desk({ rpg: { xp: xpOf(0, 0, 0, 40_000) } });
  d.panel.open('bag'); d.focusOn('tab-growth').click(); d.focusOn(`skill-${LIFE_SKILL.CRAFTING}`).click();
  assert.match(d.find('.life-skill-head').textContent, /제작 Lv\.20누적 40,000 XP$/);
  assert.match(d.find('.life-growth-words').textContent, /종합 생활 Lv\.20/);
});

test('the first errand: only a press accepts it, tracking is a press of its own, and afterwards the second is a question again', () => {
  const d = desk({ ...exhibited });
  d.panel.open('senior');
  assert.match(d.text(), /벌써 네 작품을 걸었다며/);
  assert.deepEqual([questStatus(d.store.state, 'Q1'), d.done.length], ['OFFERED', 0], 'opening it accepts nothing');
  d.key('KeyF');
  assert.deepEqual([questStatus(d.store.state, 'Q1'), d.done.map(entry => entry.type), d.store.state.rpg.tracking], ['READY', ['ACCEPT'], null]);
  d.key('KeyF');
  assert.equal(d.store.state.rpg.quests.Q1.reportedAt, null, 'the next button rests first');
  d.rest();
  assert.match(d.text(), /지금 걸린 풍경/);
  d.key('KeyF');
  assert.ok(d.store.state.rpg.quests.Q1.reportedAt);
  assert.match(d.status(), /첫 전시를 알렸어요 · ‘첫 전시’ 도장 · 제작 XP \+20/);
  assert.deepEqual([questStatus(d.store.state, 'Q2'), d.store.state.rpg.quests.Q2.acceptedAt], ['OFFERED', null]);
  d.rest(); d.press('나중에');
  assert.deepEqual([d.panel.view, d.store.state.rpg.quests.Q2.acceptedAt], [null, null]);
});

test('before the first cushion the senior sends nobody to the frame, and tracking says so when another guidance is on', () => {
  const d = desk();
  d.where.other = true;
  d.panel.open('senior'); d.key('KeyF'); d.rest();
  assert.match(d.text(), /고마워! 다 되면 여기로/);
  d.panel.render(); d.panel.close(); d.panel.open('senior');
  assert.match(d.text(), /서두를 것 없어. 폭신한 쿠션부터/);
  assert.match(d.confirm().textContent, /이 의뢰 추적하기/);
  d.key('KeyF');
  assert.deepEqual([d.panel.view, d.store.state.rpg.tracking, d.store.state.goal], [null, 'Q1', LIFE_GOAL.BUILD]);
  assert.match(d.done.at(-1).text, /지금 켜진 길 안내가 끝나면/);
});

test('handing over one frame takes a second, clear answer; leaving, another window or a stale one change nothing', () => {
  const ready = () => { const d = desk({ ...exhibited, bag: { [LIFE_ITEM.FRAME]: 2 }, rpg: { quests: Q(past, { acceptedAt: START - 1, madeAt: START - 1 }) } }); d.panel.open('senior'); return d; };
  const held = d => [d.store.held(LIFE_ITEM.FRAME), Boolean(d.store.state.rpg.quests.Q2.reportedAt), d.store.state.placements.length];
  let d = ready();
  d.key('KeyF');
  assert.match(d.find('.life-speech').textContent, /^가방의 빈 액자 1개를 건넬까요\? 내 방의 액자는 그대로 남아요\.$/);
  assert.deepEqual(held(d), [2, false, 2]);
  d.key('Escape');
  assert.deepEqual([d.panel.view, held(d)], ['senior', [2, false, 2]], 'back to the talk first');
  d.key('KeyF'); d.press('취소');
  assert.match(d.confirm().textContent, /탁상 액자 건네기/);
  d.key('KeyF');
  assert.equal(d.senior.interrupt(), true); d.panel.render();
  assert.match(d.confirm().textContent, /탁상 액자 건네기/, 'who comes back from another window is asked again');
  d.key('KeyF'); d.rest(); d.where.near = false; d.key('KeyF');
  assert.deepEqual([d.panel.view, held(d)], [null, [2, false, 2]], 'too far away');
  d.where.near = true; d.panel.open('senior'); d.key('KeyF'); d.rest();
  const button = d.confirm();
  button.click(); button.click(); d.key('KeyF');
  assert.deepEqual([held(d), d.done.filter(entry => entry.type === 'REPORT').length], [[1, true, 2], 1], 'one frame, once; the room keeps both pieces');
  assert.equal(d.store.state.postcardByPlacementId[framed.id], LIFE_POSTCARD_IDS[1]);
  // The frame left the bag while the question stood there.
  d = ready(); d.key('KeyF'); d.rest();
  const stale = d.confirm();
  d.store.reset(); stale.click();
  assert.deepEqual([d.store.held(LIFE_ITEM.FRAME), d.store.state.rpg.quests.Q1.acceptedAt], [0, null]);
});

test('accepting the second errand offers more frames by a press, and with two in the room says which to bring', () => {
  const d = desk({ ...exhibited, rpg: { quests: Q(past) } });
  d.panel.open('senior'); d.key('KeyF'); d.rest();
  assert.deepEqual([d.store.state.goal, d.store.state.rpg.tracking], [LIFE_GOAL.BUILD, null]);
  assert.match(d.confirm().textContent, /액자 더 만들기/);
  d.key('KeyF');
  assert.deepEqual([d.store.state.goal, d.store.state.rpg.tracking, d.panel.view], [LIFE_GOAL.FRAME, 'Q2', null]);
  const two = desk({ ...exhibited, placements: [cushion, framed, { ...framed, id: '00000000-0000-4000-8000-0000000000f2', x: FRAMES[1].x, z: FRAMES[1].z }], rpg: { quests: Q(past, { acceptedAt: START - 1, madeAt: START - 1 }) } });
  two.panel.open('senior');
  assert.match(two.text(), /나한테 줄 하나를 골라 가방에/);
});

test('one request a day: free to change before it is taken, once a day after, and midnight ends it in the open window', () => {
  const d = desk({ rpg: { quests: Q(past, { ...past, madeAt: START - 3 }) } }), status = id => d.store.state.rpg.daily[id];
  d.panel.open('senior');
  assert.equal(d.confirm().disabled, true, 'none is chosen for the player');
  d.find('[data-daily="D1"]').click(); d.find('[data-daily="D2"]').click();
  assert.match(d.confirm().textContent, /재료 조사’ 받기/);
  d.key('KeyF'); d.rest();
  assert.deepEqual([status('questId'), status('day')], ['D2', '2027-01-01']);
  d.panel.close(); d.panel.open('bag'); d.focusOn('tab-quests').click();
  d.focusOn(`track-${TRACK_DAILY}`).click();
  assert.equal(d.store.state.rpg.tracking, TRACK_DAILY);
  d.clock.at += DAY; d.store.observeDay();
  assert.match(d.text(), /1월 1일에 받은 ‘공방 재료 조사’는 자정이 지나 끝났어요. 보상은 없고/);
  assert.equal(d.store.state.rpg.tracking, null);
  // The date changed between the picture and the press.
  d.panel.close(); d.panel.open('senior'); d.find('[data-daily="D3"]').click();
  d.clock.at += DAY; d.key('KeyF');
  assert.deepEqual([status('questId'), status('day')], [null, '2027-01-03']);
  assert.match(d.status(), /날짜가 바뀌었어요/);
  d.clock.at -= 2 * DAY; d.panel.render();
  assert.match(d.text(), /마지막으로 확인한 1월 3일보다 앞이에요/);
  assert.equal(d.find('.life-daily'), null);
});

test('an accepted errand is one more card beside the goals, never the chosen one by itself', () => {
  const d = desk({ ...exhibited, rpg: { quests: Q({ acceptedAt: START - 1 }) } });
  d.panel.open('bag');
  const pressed = () => d.find('.life-goals').querySelectorAll('button').filter(card => card.getAttribute('aria-pressed') === 'true').map(card => card.dataset.focus);
  assert.deepEqual(pressed(), ['goal-BUILD']);
  d.press('선배에게 알리러 가기');
  assert.deepEqual([pressed(), d.find('.life-next').textContent], [['goal-Q1'], '💬 다음: 정문 선배에게 첫 전시 알리기']);
  d.press('모의 건설에 보태기');
  assert.deepEqual([pressed(), d.store.state.rpg.tracking, questStatus(d.store.state, 'Q1')], [['goal-BUILD'], null, 'READY']);
  d.press('시험 기록 처음부터');
  assert.match(d.find('.life-reset').textContent, /생활 성장과 의뢰 기록을 모두 지울까요/);
});

test('the bench and the notice board tell the XP beforehand and what came of it', () => {
  const d = desk({ bag: { [LIFE_ITEM.FIBER]: 4, [LIFE_ITEM.FABRIC]: 1 }, milestones: { startedAt: START - 9, firstPlacedAt: START - 6 }, rpg: { xp: xpOf(0, 0, 0, 290), learned: [T.weave], counts: { [T.weave]: 3 } } });
  d.panel.open('workbench'); d.focusOn('recipe.plant_fiber_fabric').click();
  assert.match(d.find('.life-gain-plan').textContent, /^제작 XP \+20 · 식물섬유 절약 이번엔 \+1$/);
  d.key('KeyF');
  assert.match(d.status(), /식물섬유 1개를 돌려받았어요\.\n제작 XP \+20 · 제작 Lv\.3 · 1점 획득/);
  assert.deepEqual([d.store.held(LIFE_ITEM.FIBER), d.store.held(LIFE_ITEM.FABRIC)], [3, 2]);
  assert.match(d.find('.life-gain-plan').textContent, /4번째에 \+1$/);
  d.panel.close(); d.panel.open('project');
  assert.match(d.text(), /1개 보탤 때마다 제작 XP \+5/);
  d.key('KeyF');
  assert.match(d.status(), /직물 1개를 보탰어요.*\n제작 XP \+5/);
});

test('the chip carries a dot for a point to spend and leaves the arrow to another guidance', () => {
  const page = lifeLoopPage(), chip = createLifeLoopChip({ doc: page.doc, onOpen() {} }), step = { icon: '💬', text: '정문 선배에게 알리기' }, dot = () => page.doc.querySelector('.life-dot').hidden;
  chip.update(step, true, null, { aside: '다른 길 안내 중' });
  assert.match(chip.element.textContent, /다른 길 안내 중/);
  assert.deepEqual([page.doc.querySelector('.life-chip-arrow').hidden, dot()], [true, true]);
  chip.update(step, true, { name: '생활동아리 선배', distance: '40m', turn: 90 }, { waiting: true });
  assert.deepEqual([page.doc.querySelector('.life-chip-arrow').hidden, dot()], [false, false]);
  assert.match(chip.element.getAttribute('aria-label'), /배울 수 있는 기술이 있어요\. 실습 가방 열기/);
});

test('a learned technique is in the hold, the tool, the plant and the ledger: 1.6 seconds, 50 seconds, the third with one more', () => {
  const clock = { now: START }, map = new Map(), fresh = freshLifeState(START), page = lifeLoopPage(), button = page.doc.createElement('button'), shown = [], grown = [], gains = [], said = [];
  map.set(LIFE_LOOP_STORAGE_KEY, JSON.stringify({ ...fresh, rpg: { ...fresh.rpg, xp: xpOf(0, 600, 0, 0), firsts: { [LIFE_SKILL.WOODCUTTING]: true }, learned: [T.clean_cut, T.stump, T.split] } }));
  const store = createLifeLoopStore({ storage: { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }, now: () => clock.now });
  const contextActions = createContextActionController({ button, shortcut: 'F', coarsePointer: false });
  let n = 0;
  const gathering = createLifeLoopGathering({ store, contextActions, createId: () => `h-${++n}`, now: () => clock.now, holdSource: () => 'KEY',
    getSituation: () => ({ position: { ...log.position }, grounded: true, moving: false, firstPerson: false, blocked: null }),
    view: { setGrowth: (id, value) => { if (id === log.nodeId) grown.push(value); }, shake() {}, flyBits() {} }, tool: { show: (kind, holdMs) => shown.push([kind, holdMs]), hide() {}, update: () => ({}) },
    basketPoint: () => ({ x: 0, y: 0, z: 0 }), onStatus: text => said.push(text), onGain: gain => gains.push(gain) });
  const frame = ms => { clock.now += ms; gathering.update(ms / 1000); contextActions.refresh(); };
  const chop = () => { frame(0); assert.ok(contextActions.trigger()); let ms = 0; while (gathering.active) { frame(50); ms += 50; } return ms; };
  const hint = () => turnWords(harvestPlan(store.state.rpg, log).bonus);
  assert.deepEqual([hint(), chop(), shown.at(-1)], ['3번째에 +1', 1600, [LIFE_NODE_KIND.LOG, 1600]]);
  frame(25_000);
  assert.equal(grown.at(-1), .5, 'half of fifty seconds');
  frame(24_000);
  assert.equal(gathering.near.ready, false);
  frame(1000);
  assert.equal(gathering.near.ready, true);
  chop(); clock.now += 50_000;
  assert.equal(hint(), '이번엔 +1');
  chop();
  assert.deepEqual([gains.map(({ grants }) => grants[0].quantity), gains.at(-1).bonus.quantity, store.held(log.itemId), hint()], [[1, 1, 2], 1, 4, '3번째에 +1']);
  assert.equal(gainWords(gains.at(-1).xp, store.state.rpg.xp), '벌목 XP +20');
  // Learned or given back while the hold goes on: that harvest is refused as a whole.
  clock.now += 50_000; frame(0); contextActions.trigger(); frame(50);
  assert.ok(store.unlearn({ requestId: 'back-1', skillId: LIFE_SKILL.WOODCUTTING }).ok);
  while (gathering.active) frame(50);
  assert.deepEqual([gains.length, store.held(log.itemId), said], [3, 4, [HARVEST_END_TEXT.EFFECT_CHANGED]]);
});

test('without room for the extra piece everything stays, and the reason names it', () => {
  const clock = { now: START }, fresh = freshLifeState(START), map = new Map([[LIFE_LOOP_STORAGE_KEY, JSON.stringify({ ...fresh, bag: { [log.itemId]: LIFE_STACK_LIMIT - 1 }, rpg: { ...fresh.rpg, xp: xpOf(0, 600, 0, 0), firsts: { [LIFE_SKILL.WOODCUTTING]: true }, learned: [T.clean_cut, T.split], counts: { [T.split]: 2 } } })]]);
  const store = createLifeLoopStore({ storage: { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }, now: () => clock.now }), before = store.state;
  const refused = store.settleHarvest({ attemptId: 'full-1', nodeId: log.nodeId });
  assert.deepEqual([refused.code, refused.onlyBonus, store.state], ['BAG_FULL', true, before]);
  assert.match(HARVEST_END_TEXT.NO_ROOM_FOR_BONUS, /보너스 차례는 그대로/);
});

test('the sheets of the frame and the growth are not undone by the sheet that loads them', async () => {
  const declared = async name => {
    const text = (await readFile(new URL(`../src/life-loop/${name}`, import.meta.url), 'utf8')).replace(/\/\*[^]*?\*\//g, ''), found = new Set();
    for (const [, selectors, body] of text.matchAll(/([^{};]+)\{([^{}]*)\}/g)) for (const selector of selectors.split(',')) for (const line of body.split(';')) {
      if (line.includes(':')) found.add(`${selector.trim()} { ${line.split(':')[0].trim()} }`);
    }
    return found;
  };
  // An @import comes before everything else in its sheet: of two equal selectors the one in life-loop.css wins.
  const after = await declared('life-loop.css');
  assert.ok(after.size > 100);
  for (const name of ['frame.css', 'growth.css']) assert.deepEqual([...await declared(name)].filter(rule => after.has(rule)), [], name);
});

test('a gain that is wide with a new level keeps its whole width on the screen', () => {
  const page = lifeLoopPage(), { doc } = page, create = doc.createElement, point = { clone: () => point };
  doc.createElement = tag => Object.assign(create(tag), { offsetWidth: 300 });
  const marks = createLifeLoopMarks({
    doc, camera: { camera: { worldToScreen: () => ({ x: 386, y: 300, z: 5 }) } }, reducedMotion: () => true,
    canvas: { clientWidth: 390, clientHeight: 844, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }) }
  });
  marks.gain(point, '🪵 목재 +1\n벌목 XP +100 · 벌목 Lv.2 · 1점 획득'); marks.name({ point, icon: '🪵', title: '통나무', hint: '', near: true }); marks.update(.1);
  assert.equal(doc.querySelector('.life-gain').style.left, 'clamp(max(var(--life-side), 158px), 386px, calc(100% - max(var(--life-side), 158px)))');
  marks.update(1.5); marks.update(.1);
  assert.equal(doc.querySelector('.life-mark').style.left, 'clamp(var(--life-side), 386px, calc(100% - var(--life-side)))', 'a name keeps its place');
});

test('an immediate second press cannot hand over a frame, even after cancelling and opening again', () => {
  for (const byKey of [true, false]) {
    const d = desk({ ...exhibited, bag: { [LIFE_ITEM.FRAME]: 1 }, rpg: { quests: Q(past, { acceptedAt: START - 1, madeAt: START - 1 }) } });
    d.panel.open('senior');
    const press = () => byKey ? d.key('KeyF') : d.confirm().click();
    const before = d.store.state;
    press(); press();
    assert.equal(d.confirm().disabled, true);
    assert.equal(d.store.state, before);
    d.press('취소');
    press();
    d.nextTimer(); // the previous question's delay expires
    press();
    assert.equal(d.store.state, before);
    d.nextTimer();
    assert.equal(d.confirm().disabled, false);
    press(); press();
    assert.equal(d.store.held(LIFE_ITEM.FRAME), 0);
    assert.equal(d.store.state.rpg.xp[LIFE_SKILL.CRAFTING], 20);
    assert.deepEqual(d.store.state.postcardByPlacementId, before.postcardByPlacementId);
  }
});

test('a midnight redraw forgets an unconfirmed choice before binding today’s button', () => {
  const d = desk({ rpg: { quests: Q(past, { ...past, madeAt: START - 3 }) } });
  d.clock.at = Date.parse('2027-01-01T23:59:59.999+09:00');
  d.panel.open('senior');
  d.find('[data-daily="D2"]').click();
  const old = d.confirm();
  d.clock.at++;
  d.store.observeDay();
  assert.equal(d.confirm().disabled, true);
  assert.equal(d.find('[data-daily="D2"]').getAttribute('aria-pressed'), 'false');
  old.click(); d.key('KeyF');
  assert.equal(d.store.state.rpg.daily.questId, null);
  d.find('[data-daily="D3"]').click(); d.key('KeyF');
  assert.equal(d.store.state.rpg.daily.questId, 'D3');
  assert.equal(d.store.state.rpg.daily.day, '2027-01-02');
});
