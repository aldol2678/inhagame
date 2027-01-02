import test from 'node:test';
import assert from 'node:assert/strict';
import { createBagView } from '../src/life-loop/bag-view.js';
import { createBuyerView, mostToSell } from '../src/life-loop/buyer-view.js';
import { LIFE_GOAL, LIFE_ITEM, LIFE_OFFER } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_KEPT } from '../src/life-loop/life-loop-ledger.js';
import { createLifeLoopPanel } from '../src/life-loop/life-loop-panel.js';
import { createLifeReader, freshLifeState } from '../src/life-loop/life-loop-store.js';
import { createWorkbenchView } from '../src/life-loop/workbench-view.js';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';

const START = Date.parse('2027-01-01T03:00:00.000Z'), { FRAME, CUSHION, TIMBER, DYE, FIBER } = LIFE_ITEM;
const prices = (change = {}) => LIFE_OFFER.prices.map(({ itemId, unitPrice }) => ({ itemId, unitPrice, priceVersion: 1, ...change[itemId] }));
const market = (more = {}) => ({ shopId: LIFE_OFFER.shopId, name: '매입대', dailyCap: 30, weeklyCap: 90, day: '2027-01-01', weekFrom: '2026-12-28', soldToday: 0, soldThisWeek: 0, prices: prices(), ...more });
const NO_BUYER = Symbol('the trial has no market'), tick = async () => { for (let k = 0; k < 8; k++) await Promise.resolve(); };

/** The stall over a ledger whose answers the test gives. */
function stall({ kept = LIFE_KEPT.ACCOUNT, closed = false, bag = {}, deal = market() } = {}) {
  const page = lifeLoopPage(), timers = [], asked = [], sold = [], late = [], where = { near: true };
  let n = 0, state = { ...freshLifeState(START), bag, ...deal === NO_BUYER ? {} : { market: deal } };
  const store = {
    get state() { return state; }, kept, closed, persistent: true, canReset: kept === LIFE_KEPT.DEVICE, ...createLifeReader(() => state, () => START), now: () => START,
    sell: wish => new Promise(resolve => asked.push({ wish, answer: (result, next = {}) => { state = { ...state, ...next }; resolve(result); return tick(); } })), chooseGoal: () => false, craft: () => new Promise(() => {})
  };
  const focus = { acquire: () => true, release() {} };
  const panel = createLifeLoopPanel({ doc: page.doc, focus, onLate: text => late.push(text), views: {
    buyer: createBuyerView({ store, createId: () => `sale-${++n}`, inReach: () => where.near, onSold: receipt => sold.push(receipt), setTimer: run => timers.push(run) }),
    bag: createBagView({ store }), workbench: createWorkbenchView({ store, createId: () => 'x', preview: { element: page.doc.createElement('div'), open() {}, show() {}, close() {} } })
  } });
  const find = selector => page.doc.querySelector(selector), text = () => find('#life-loop-panel').textContent;
  const offers = () => find('.life-offers').querySelectorAll('button');
  return { ...page, store, panel, asked, sold, late, where, find, text, offers, confirm: () => find('.life-confirm'), status: () => find('.life-panel-status').textContent, rest: () => { for (const run of timers.splice(0)) run(); },
    pick: itemId => offers().find(node => node.dataset.item === itemId).click(), chosen: () => offers().find(node => node.getAttribute('aria-pressed') === 'true').dataset.item, more: () => find('[data-focus="more"]'), less: () => find('[data-focus="less"]') };
}
const receipt = (itemId, quantity, coins, balanceAfter) => ({ type: 'SELL', itemId, quantity, coins, balanceAfter });

test('the stall opens on something made that is in the bag, one piece, with the price before anything is pressed', () => {
  const s = stall({ bag: { [TIMBER]: 9, [CUSHION]: 2 } });
  s.panel.open('buyer');
  assert.equal(s.chosen(), CUSHION);
  assert.equal(s.confirm().textContent, '직물 쿠션 1개 팔고 10코인 받기');
  assert.match(s.text(), /되돌릴 수 없어요/);
  assert.match(s.text(), /오늘 0 \/ 30코인/);
  assert.match(s.text(), /이번 주 0 \/ 90코인/);
  assert.match(s.text(), /내 방에 놓은 가구는 그대로예요/);
  assert.equal(s.less().disabled, true);
  s.more().click();
  assert.deepEqual([s.confirm().textContent, s.more().disabled, s.asked.length], ['직물 쿠션 2개 팔고 20코인 받기', true, 0], 'no more than there are, and nothing asked yet');
  s.pick(TIMBER);
  assert.equal(s.confirm().textContent, '목재 1개 팔고 4코인 받기', 'another thing starts again at one');
  for (let k = 0; k < 20; k++) s.more().click();
  assert.equal(s.confirm().textContent, '목재 7개 팔고 28코인 받기', 'as far as the coins of the day reach');
});

test('one press is one wish, at the price that was shown, and the coins are told when they are there', async () => {
  const s = stall({ bag: { [FRAME]: 3 } });
  s.panel.open('buyer');
  s.more().click();
  s.confirm().click(); s.confirm().click(); s.key('KeyF');
  assert.deepEqual(s.asked.map(({ wish }) => wish), [{ requestId: 'sale-1', shopId: LIFE_OFFER.shopId, itemId: FRAME, quantity: 2, priceVersion: 1 }]);
  assert.deepEqual([s.confirm().textContent, s.confirm().disabled, s.more().disabled], ['파는 중…', true, true]);
  await s.asked[0].answer({ ok: true, replayed: false, receipt: receipt(FRAME, 2, 14, 1014) }, { bag: { [FRAME]: 1 }, market: market({ soldToday: 14, soldThisWeek: 14 }) });
  assert.equal(s.status(), '탁상 액자 2개를 팔아 14코인을 받았어요. 지갑에 1,014코인이 있어요.');
  assert.deepEqual([s.sold.length, s.confirm().disabled, s.find('.is-refused') === null], [1, true, true], 'a moment of rest against a double press');
  s.rest();
  assert.deepEqual([s.confirm().textContent, s.confirm().disabled], ['탁상 액자 1개 팔고 7코인 받기', false]);
  assert.match(s.text(), /오늘 14 \/ 30코인/);
});

test('a refusal says why, and that nothing is gone', async () => {
  const s = stall({ bag: { [FRAME]: 5 } });
  s.panel.open('buyer');
  const refuse = async (answer, next) => { s.confirm().click(); await s.asked.at(-1).answer({ ok: false, ...answer }, next); s.rest(); return s.status(); };
  assert.match(await refuse({ code: 'PRICE_CHANGED', unitPrice: 6, priceVersion: 2 }, { market: market({ prices: prices({ [FRAME]: { unitPrice: 6, priceVersion: 2 } }) }) }), /값이 바뀌었어요/);
  assert.equal(s.confirm().textContent, '탁상 액자 1개 팔고 6코인 받기', 'the new price is on the button before it is pressed again');
  assert.match(await refuse({ code: 'CAP_REACHED', most: 2, weekly: false }), /오늘 살 수 있는 만큼을 넘어요. 앞으로 2개까지/);
  assert.match(await refuse({ code: 'CAP_REACHED', most: 0, weekly: true }), /이번 주 살 수 있는 만큼을 넘어요. 월요일/);
  assert.match(await refuse({ code: 'NO_ANSWER' }), /두 번 처리되지 않아요/);
  assert.ok(s.find('.is-refused'), 'it does not look like a success');
  assert.match(await refuse({ code: 'BUYING_CLOSED' }, { market: null }), /지금은 물건을 사지 않아요/);
  assert.equal(s.confirm().textContent, '지금은 팔 수 없어요');
  assert.equal(s.confirm().disabled, true);
  assert.deepEqual([s.sold.length, s.store.held(FRAME)], [0, 5]);
});

test('a full day or week, and an empty bag, leave nothing to press', () => {
  const full = stall({ bag: { [FRAME]: 1, [DYE]: 1 }, deal: market({ soldToday: 25, soldThisWeek: 25 }) });
  full.panel.open('buyer');
  assert.deepEqual([full.confirm().textContent, full.confirm().disabled, full.find('.life-amount') === null], ['더 팔 수 없어요', true, true], 'five coins are left: neither seven nor six');
  assert.match(full.text(), /오늘 살 수 있는 만큼을 넘어요. 내일 다시/);
  const week = stall({ bag: { [FRAME]: 1 }, deal: market({ soldToday: 0, soldThisWeek: 88 }) });
  week.panel.open('buyer');
  assert.match(week.text(), /월요일에 다시 와 주세요/);
  const empty = stall();
  empty.panel.open('buyer');
  assert.deepEqual([empty.confirm().textContent, empty.confirm().disabled, empty.offers().length], ['가방에 없어요', true, 8]);
  assert.equal(mostToSell(market({ soldToday: 30 }), { itemId: FIBER, unitPrice: 4 }, () => 9), 0);
});

test('without an account one sees what things are worth, and that signing in opens the sale', () => {
  const trial = stall({ kept: LIFE_KEPT.DEVICE, deal: NO_BUYER, bag: { [FRAME]: 2 } });
  trial.panel.open('buyer');
  assert.deepEqual(trial.offers().map(node => node.querySelector('.life-price').textContent), ['7코인', '10코인', '7코인', '6코인', '4코인', '5코인', '4코인', '2코인']);
  assert.deepEqual([trial.confirm().textContent, trial.confirm().disabled, trial.find('.life-caps') === null], ['로그인하면 팔 수 있어요', true, true]);
  trial.key('KeyF');
  assert.equal(trial.asked.length, 0);
  const shut = stall({ kept: LIFE_KEPT.DEVICE, closed: true, deal: NO_BUYER });
  shut.panel.open('buyer');
  assert.equal(shut.confirm().textContent, '아직 준비 중이에요');
});

test('whoever walked off sells nothing, and an answer that comes after the window was closed is still told', async () => {
  const s = stall({ bag: { [FRAME]: 2 } });
  s.panel.open('buyer');
  s.confirm().click();
  s.key('Escape');
  assert.equal(s.panel.view, null);
  s.panel.open('bag');
  await s.asked[0].answer({ ok: true, replayed: false, receipt: receipt(FRAME, 1, 7, 7) }, { bag: { [FRAME]: 1 } });
  assert.deepEqual([s.panel.view, s.status(), s.sold.length], ['bag', '', 1], 'the other window stays as it is');
  assert.match(s.late[0], /7코인을 받았어요/);
  s.key('Escape'); s.panel.open('buyer'); s.rest();
  s.where.near = false;
  s.confirm().click();
  assert.deepEqual([s.panel.view, s.asked.length], [null, 1]);
});

test('the bag offers selling as a goal to an account, and says why when it is not open', () => {
  const placed = { milestones: { ...freshLifeState(START).milestones, firstPlacedAt: START } }, card = options => {
    const s = stall(options); Object.assign(s.store.state, placed); s.panel.open('bag');
    const node = s.find(`[data-focus="goal-${LIFE_GOAL.SELL}"]`); return [node.textContent, node.disabled];
  };
  assert.deepEqual(card({ deal: market({ soldToday: 7, soldThisWeek: 7 }) }), ['🪙만든 물건 팔기오늘 코인 7/30', false]);
  assert.deepEqual(card({ deal: market({ soldToday: 28, soldThisWeek: 28 }) }), ['🪙만든 물건 팔기내일 또 팔 수 있어요', true]);
  assert.deepEqual(card({ deal: market({ soldToday: 0, soldThisWeek: 90 }) }), ['🪙만든 물건 팔기월요일에 또 팔 수 있어요', true]);
  assert.deepEqual(card({ deal: null }), ['🪙만든 물건 팔기준비 중이에요', true]);
  assert.deepEqual(card({ kept: LIFE_KEPT.DEVICE, deal: NO_BUYER }), ['🪙만든 물건 팔기로그인하면 열려요', true]);
});
