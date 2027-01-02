// The account's life RPG keeps the rules of the rehearsal in the browser: the same wishes at the same moments give
// the same answers, receipts and state in both. Long random runs through the local store (life-loop-store.js) are
// replayed in one psql session against the private act function, which takes the time as an argument.
// Nothing is opened for that: the runtime gate stays closed and the synthetic accounts are deleted at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { LIFE_GOAL, LIFE_ITEM, LIFE_POSTCARD_IDS, LIFE_RECIPES } from '../../../apps/world/src/life-loop/life-loop-catalog.js';
import { LIFE_NODES } from '../../../apps/world/src/life-loop/life-loop-places.js';
import { createLifeLoopStore, readLifeState } from '../../../apps/world/src/life-loop/life-loop-store.js';
import { LIFE_SKILLS, TECHNIQUES } from '../../../apps/world/src/life-loop/life-rpg-growth.js';
import { DAILY_QUESTS, dailyStatus, dayKey, questStatus } from '../../../apps/world/src/life-loop/life-rpg-quests.js';

const { DB_URL, PSQL_FALLBACK_CONTAINER } = process.env;
assert.match(DB_URL ?? '', /^postgres(?:ql)?:\/\/[^@]*@(127\.0\.0\.1|localhost):\d+\//, 'disposable local DB only');
const lit = value => value === null ? 'null' : `'${String(value).replaceAll("'", "''")}'`;

/** One session for a whole script: a command at a time would take minutes. Returns its output lines. */
function session(script) {
  const args = ['-v', 'ON_ERROR_STOP=1', '-Atq'];
  const attempt = (command, commandArgs) => new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs), out = [], err = [];
    child.stdout.on('data', part => out.push(part)); child.stderr.on('data', part => err.push(part));
    child.on('error', reject); child.stdin.on('error', () => {});
    child.on('close', code => code ? reject(new Error(Buffer.concat(err).toString())) : resolve(Buffer.concat(out).toString().trim().split('\n')));
    child.stdin.end(script);
  });
  return attempt('psql', [DB_URL, ...args]).catch(error => {
    if (error.code !== 'ENOENT' || !PSQL_FALLBACK_CONTAINER) throw error;
    return attempt('docker', ['exec', '-i', PSQL_FALLBACK_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', ...args]);
  });
}
const users = [];
const newUser = () => { const id = randomUUID(); users.push(id); return id; };
const userSql = id => `insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values (${lit(id)},'authenticated','authenticated',${lit(`life-${id}@example.test`)},now(),false);
insert into public.profiles(user_id,nickname,is_banned) values (${lit(id)},${lit(`l${id.slice(0, 8)}`)},false);\n`;
test.after(async () => { if (users.length) await session(`delete from auth.users where id in (${users.map(lit).join(',')});\n`); });

const random = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const START = Date.UTC(2027, 0, 4, 1); // a Monday morning in Korea

/** What both sides can say about an account. Growing times are compared for plants that still grow. */
function comparable(state, at) {
  const rpg = state.rpg, growing = Object.fromEntries(Object.entries(state.readyAt).filter(([, ready]) => ready > at));
  return { goal: state.goal, awaitingGoal: state.awaitingGoal, bag: state.bag, readyAt: growing, placements: state.placements, postcardByPlacementId: state.postcardByPlacementId,
    project: { ...state.project, received: Object.fromEntries(Object.entries(state.project.received).filter(([, n]) => n)) }, milestones: state.milestones,
    rpg: { ...Object.fromEntries(['xp', 'firsts', 'learned', 'quests', 'daily', 'tracking'].map(key => [key, rpg[key]])), counts: Object.fromEntries(Object.entries(rpg.counts).filter(([, n]) => n)),
      growing: Object.fromEntries(Object.entries(rpg.growing).filter(([nodeId]) => growing[nodeId])) } };
}
const plain = value => JSON.parse(JSON.stringify(value));

/** Plays at random, a little in the direction of the next errand, and notes each wish with the answer of the local store. */
function play(seed, steps) {
  const next = random(seed), pick = list => list[Math.floor(next() * list.length)], clock = { at: START }, store = createLifeLoopStore({ now: () => clock.at });
  store.observeDay(); // the ledger begins now, not with the first wish
  const script = [], used = [], ids = Array.from({ length: 8 }, () => randomUUID()), places = [];
  for (const surface of ['floor', 'desk', 'bed']) for (let n = 0; n < 7; n++) places.push({ surface, x: surface === 'desk' ? 2.25 + n * .25 : surface === 'bed' ? -4.25 + (n % 4) * .5 : -2.5 + n * .75, z: surface === 'desk' ? 1.75 : surface === 'bed' ? 1 + Math.floor(n / 4) : -.5 + (n % 3) });
  const note = (type, payload, run) => {
    const key = randomUUID(), before = store.state, answer = run(key);
    script.push({ type, payload, key, at: clock.at, answer: typeof answer === 'boolean' ? null : plain(answer), state: plain(comparable(store.state, clock.at)), before });
    if (answer?.ok) used.push(script.at(-1));
  };
  const wishes = {
    HARVEST() {
      const node = pick(LIFE_NODES), rule = store.nodeRule(node.nodeId), key = randomUUID(), begun = clock.at, empty = !store.nodeReady(node.nodeId);
      if (!empty) clock.at += rule.holdMs + Math.floor(next() * 200);
      store.observeDay();
      const answer = store.settleHarvest({ attemptId: key, nodeId: node.nodeId, rule });
      script.push({ type: 'HARVEST', payload: { nodeId: node.nodeId }, key, begun, at: clock.at, empty, answer: plain(answer), state: plain(comparable(store.state, clock.at)) });
      if (answer.ok) used.push(script.at(-1));
    },
    CRAFT() { const { recipeId } = pick(LIFE_RECIPES); note('CRAFT', { recipeId }, requestId => store.craft({ requestId, recipeId })); },
    CONTRIBUTE() { const itemId = pick([LIFE_ITEM.FABRIC, LIFE_ITEM.FABRIC, LIFE_ITEM.TIMBER, LIFE_ITEM.DYE]), quantity = Math.floor(next() * 6); note('CONTRIBUTE', { itemId, quantity }, requestId => store.contribute({ requestId, itemId, quantity })); },
    PLACE() {
      const spot = pick(places), itemId = spot.surface === 'desk' ? LIFE_ITEM.FRAME : next() < .9 ? LIFE_ITEM.CUSHION : LIFE_ITEM.FRAME, placement = { id: pick(ids), itemId, ...spot, yaw: pick([0, 0, 45, 90, 180, 200]) };
      note('PLACE', { placement }, requestId => store.place({ requestId, placement }));
    },
    POSTCARD() { const placementId = pick([...store.state.placements.map(piece => piece.id), pick(ids)]), postcardId = pick([...LIFE_POSTCARD_IDS, null]); note('POSTCARD', { placementId, postcardId }, requestId => store.setPostcard({ requestId, placementId, postcardId })); },
    TAKE_BACK() { const placementId = pick(ids); note('TAKE_BACK', { placementId }, requestId => store.takeBack({ requestId, placementId })); },
    LEARN() { const { techniqueId } = pick(TECHNIQUES); note('LEARN', { techniqueId }, requestId => store.learn({ requestId, techniqueId })); },
    UNLEARN() { const { skillId } = pick(LIFE_SKILLS); note('UNLEARN', { skillId }, requestId => store.unlearn({ requestId, skillId })); },
    ACCEPT() { const questId = pick(['Q1', 'Q2']); note('ACCEPT', { questId }, requestId => store.acceptQuest({ requestId, questId })); },
    REPORT() { const questId = pick(['Q1', 'Q2']), acceptedAt = next() < .9 ? store.state.rpg.quests[questId].acceptedAt ?? 1 : 1; note('REPORT', { questId, acceptedAt }, requestId => store.reportQuest({ requestId, questId, acceptedAt })); },
    ACCEPT_DAILY() { const questId = pick(DAILY_QUESTS).questId, day = dayKey(clock.at - (next() < .1 ? 86_400_000 : 0)); note('ACCEPT_DAILY', { questId, day }, requestId => store.acceptDaily({ requestId, questId, day })); },
    REPORT_DAILY() { const questId = next() < .9 ? store.state.rpg.daily.questId ?? 'D1' : 'D2', day = dayKey(clock.at); note('REPORT_DAILY', { questId, day }, requestId => store.reportDaily({ requestId, questId, day })); },
    // Selling is a goal of the account alone; the rehearsal refuses it (life-rpg.integration.test.mjs chooses it).
    GOAL() { const goal = pick(Object.values(LIFE_GOAL).filter(goal => goal !== LIFE_GOAL.SELL)); note('GOAL', { goal }, () => store.chooseGoal(goal)); },
    TRACK() { const id = pick(['Q1', 'Q2', 'DAILY', null]); note('TRACK', { id }, () => store.track(id)); },
    AGAIN() { // the same key again, for the same wish and for another one. The browser forgets receipts after 160; the account never does.
      if (!used.length) return;
      const old = pick(used.slice(-120)), other = next() < .3, recipeId = other ? 'recipe.fabric_cushion' : null;
      if (other) { const answer = store.craft({ requestId: old.key, recipeId }); script.push({ type: 'CRAFT', payload: { recipeId }, key: old.key, at: clock.at, answer: plain(answer), state: plain(comparable(store.state, clock.at)) }); return; }
      script.push({ ...old, begun: undefined, at: clock.at, answer: { ...old.answer, replayed: true }, state: plain(comparable(store.state, clock.at)) });
    }
  };
  const weights = { HARVEST: 40, CRAFT: 22, CONTRIBUTE: 3, PLACE: 11, POSTCARD: 5, TAKE_BACK: 1.5, LEARN: 8, UNLEARN: .6, ACCEPT: 2, REPORT: 3, ACCEPT_DAILY: 3, REPORT_DAILY: 3, GOAL: 1.5, TRACK: 2, AGAIN: 3 };
  const bowl = Object.entries(weights), total = bowl.reduce((sum, [, weight]) => sum + weight, 0);
  for (let n = 0; n < steps; n++) {
    clock.at += Math.floor(next() ** 3 * 40_000);
    if (next() < .008) clock.at += 20 * 3_600_000;
    store.observeDay();
    let at = next() * total;
    wishes[bowl.find(([, weight]) => (at -= weight) < 0)[0]]();
  }
  return { script, store, clock };
}

test('random runs of the rehearsal give the same receipts, refusals and state on the account', async t => {
  const seen = new Map();
  await Promise.all([11, 23, 37, 58].map(async seed => { // four accounts side by side, one session each
    const user = newUser(), { script, store, clock } = play(seed, 1200), act = [];
    act.push(userSql(user), `select private.world_life_rpg_open_v1(${lit(user)}, to_timestamp(${START / 1000}));`);
    const at = ms => `to_timestamp(${ms}::numeric / 1000)`;
    for (const wish of script) {
      if (wish.begun) act.push(`select 'B' || private.world_life_rpg_begin_v1(${lit(user)}, ${lit(wish.key)}, ${lit(wish.payload.nodeId)}, ${at(wish.begun)})::text;`);
      act.push(`select 'A' || private.world_life_rpg_act_v1(${lit(user)}, ${lit(wish.key)}, ${lit(wish.type)}, ${lit(JSON.stringify(wish.payload))}::jsonb, ${at(wish.at)})::text;`,
        `select 'S' || private.world_life_rpg_state_v1(${lit(user)}, ${at(wish.at)})::text;`);
    }
    const lines = (await session(act.join('\n'))).filter(Boolean);
    for (const [n, wish] of script.entries()) {
      const where = `seed ${seed}, step ${n}: ${wish.type} ${JSON.stringify(wish.payload)}`;
      if (wish.begun) {
        const begun = JSON.parse(lines.shift().slice(1));
        if (wish.empty) { assert.deepEqual([begun.ok, begun.code, begun.readyAt], [false, 'NODE_EMPTY', wish.answer.readyAt], where); lines.shift(); lines.shift(); seen.set('HARVEST NODE_EMPTY', 1); continue; }
        assert.equal(begun.ok, true, where);
      }
      const answer = JSON.parse(lines.shift().slice(1)), state = JSON.parse(lines.shift().slice(1));
      if (wish.answer) {
        // What the local store says more of in a refusal is words for the screen, not a rule.
        const expected = wish.answer.ok ? wish.answer : { ok: false, code: wish.answer.code, ...Object.fromEntries(Object.keys(answer).filter(key => key !== 'ok' && key !== 'code').map(key => [key, wish.answer[key]])) };
        assert.deepEqual(answer, expected, where);
        seen.set(`${wish.type} ${answer.ok ? answer.replayed ? 'AGAIN' : 'OK' : answer.code}`, (seen.get(`${wish.type} ${answer.ok ? answer.replayed ? 'AGAIN' : 'OK' : answer.code}`) ?? 0) + 1);
      }
      assert.deepEqual(plain(comparable(state, wish.at)), wish.state, where);
      // The page reads the server's state with the reader of its own save: nothing of an account may get lost there.
      assert.deepEqual(plain(comparable(readLifeState(JSON.stringify(state), wish.at), wish.at)), wish.state, `${where}, as the page reads it`);
    }
    assert.equal(lines.length, 0);
    t.diagnostic(`seed ${seed}: ${script.length} wishes, Q1 ${questStatus(store.state, 'Q1')}, Q2 ${questStatus(store.state, 'Q2')}, daily ${dailyStatus(store.state, clock.at)}, ${store.state.rpg.learned.length} techniques`);
  }));
  t.diagnostic([...seen].map(([key, n]) => `${key}×${n}`).sort().join(', '));
  for (const must of ['HARVEST OK', 'HARVEST AGAIN', 'CRAFT OK', 'CRAFT NOT_ENOUGH', 'CRAFT KEY_REUSED', 'CONTRIBUTE OK', 'CONTRIBUTE PROJECT_FINISHED', 'PLACE OK', 'PLACE FURNITURE_OVERLAP', 'PLACE INVALID_LAYOUT', 'PLACE PLACEMENT_LIMIT',
    'POSTCARD OK', 'POSTCARD NOT_FRAME', 'TAKE_BACK OK', 'TAKE_BACK NOT_PLACED', 'LEARN OK', 'LEARN PREREQUISITE', 'LEARN LEVEL_TOO_LOW', 'UNLEARN OK', 'UNLEARN NOTHING_LEARNED',
    'ACCEPT OK', 'REPORT OK', 'REPORT STALE_QUEST', 'REPORT NOT_DONE', 'ACCEPT_DAILY OK', 'ACCEPT_DAILY DAY_CHANGED', 'REPORT_DAILY OK', 'REPORT_DAILY NOT_DONE']) assert.ok(seen.has(must), `the runs never met: ${must}`);
});
