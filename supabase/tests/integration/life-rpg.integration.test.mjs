// Life RPG on the account, through the local Data API as the browser uses it: minted JWTs, real parallel requests.
// Same key at once, the last piece wanted twice, two devices in turn, a purchase beside a sale, and the limits of an
// account. The closed gate is opened for these tests only and closed again. Synthetic accounts, disposable database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

const { API_URL, ANON_KEY, DB_URL, JWT_SECRET, PSQL_FALLBACK_CONTAINER } = process.env;
assert.match(API_URL ?? '', /^http:\/\/(127\.0\.0\.1|localhost):\d+$/, 'the local API only');
assert.match(DB_URL ?? '', /^postgres(?:ql)?:\/\/[^@]*@(127\.0\.0\.1|localhost):\d+\//, 'disposable local DB only');
const run = promisify(execFile), lit = value => `'${String(value).replaceAll("'", "''")}'`;
async function sql(query) {
  const args = ['-v', 'ON_ERROR_STOP=1', '-Atq', '-c', query];
  try { return (await run('psql', [DB_URL, ...args], { encoding: 'utf8', timeout: 20000 })).stdout.trim(); }
  catch (error) {
    if (error.code !== 'ENOENT' || !PSQL_FALLBACK_CONTAINER) throw error;
    return (await run('docker', ['exec', PSQL_FALLBACK_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', ...args], { encoding: 'utf8', timeout: 20000 })).stdout.trim();
  }
}
const users = [];
async function account({ guest = false, banned = false } = {}) {
  const id = randomUUID();
  users.push(id);
  await sql(`insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values (${lit(id)},'authenticated','authenticated',${guest ? 'null' : lit(`rpg-${id}@example.test`)},now(),${guest});
    insert into public.profiles(user_id,nickname,is_banned) values (${lit(id)},${lit(`r${id.slice(0, 8)}`)},${banned});`);
  /** Another device is another session with a token of its own. */
  const device = () => {
    const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url'), now = Math.floor(Date.now() / 1000);
    const text = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, aud: 'authenticated', role: 'authenticated', is_anonymous: guest, session_id: randomUUID(), iat: now, exp: now + 900 })}`;
    const token = `${text}.${createHmac('sha256', JWT_SECRET).update(text).digest('base64url')}`;
    const rpc = async (name, body = {}) => {
      const response = await fetch(`${API_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    };
    const answer = async (name, body) => { const { status, body: value } = await rpc(name, body); assert.equal(status, 200, JSON.stringify(value)); return value; };
    return { rpc, read: () => answer('get_my_world_life_rpg_v1'), begin: (key, nodeId) => answer('start_my_world_life_rpg_harvest_v1', { p_attempt_id: key, p_node_id: nodeId }),
      act: (key, type, payload) => answer('act_my_world_life_rpg_v1', { p_request_id: key, p_type: type, p_payload: payload }),
      sell: (key, itemId, quantity, version = 1) => answer('sell_my_world_life_rpg_item_v1', { p_request_id: key, p_shop_id: 'shop.life_workshop_buyer', p_item_id: itemId, p_quantity: quantity, p_price_version: version }) };
  };
  return { id, device, give: (itemId, n) => sql(`select private.world_inventory_grant_v1(${lit(id)},${lit(itemId)},${n},'SYSTEM','life.it',${lit(`life-it:${id}:${randomUUID()}`)},null,null)`),
    held: async itemId => Number(await sql(`select private.world_life_rpg_held_v1(${lit(id)},${lit(itemId)})`)),
    coins: async () => Number(await sql(`select coalesce((select balance from private.world_wallets where user_id=${lit(id)} and currency_id='currency.induck_coin'),0)`)),
    count: async table => Number(await sql(`select count(*) from private.${table} where user_id=${lit(id)}`)) };
}
const gate = (progress, buying) => sql(`update private.world_life_rpg_runtime set progress_enabled=${progress}, buying_enabled=${buying}`);
const times = (n, make) => Promise.all(Array.from({ length: n }, (_, index) => make(index)));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const FIBER = 'material.plant_fiber', FABRIC = 'material.woven_fabric', TIMBER = 'material.timber', CUSHION = 'furniture.crafted_fabric_cushion';
const node = name => `gathering.practice_yard.${name}`, WEAVE = { recipeId: 'recipe.plant_fiber_fabric' };

test.before(() => gate(true, true));
test.after(async () => { await gate(false, false); if (users.length) await sql(`delete from auth.users where id in (${users.map(lit).join(',')})`); });

test('one harvest asked for twelve times at once is one harvest; two devices at one plant get it once', async () => {
  const me = await account(), phone = me.device(), desk = me.device(), key = randomUUID();
  assert.equal((await phone.begin(key, node('fiber_tuft_01'))).ok, true);
  assert.equal((await phone.act(key, 'HARVEST', { nodeId: node('fiber_tuft_01') })).code, 'TOO_EARLY');
  await pause(1900);
  const answers = await times(12, n => (n % 2 ? phone : desk).act(key, 'HARVEST', { nodeId: node('fiber_tuft_01') }));
  assert.ok(answers.every(answer => answer.ok), JSON.stringify(answers));
  assert.equal(answers.filter(answer => !answer.replayed).length, 1);
  for (const answer of answers) assert.deepEqual(answer.receipt, answers[0].receipt);
  assert.deepEqual([await me.held(FIBER), await me.count('world_life_rpg_receipts'), await me.count('world_item_grants')], [1, 1, 1]);
  assert.equal((await desk.begin(randomUUID(), node('fiber_tuft_01'))).code, 'NODE_EMPTY', 'the other device sees the cut plant');

  const first = randomUUID(), second = randomUUID();
  assert.equal((await phone.begin(first, node('fiber_tuft_02'))).ok, true);
  assert.equal((await desk.begin(second, node('fiber_tuft_02'))).ok, true);
  await pause(1900);
  const [lost, won] = await Promise.all([phone.act(first, 'HARVEST', { nodeId: node('fiber_tuft_02') }), desk.act(second, 'HARVEST', { nodeId: node('fiber_tuft_02') })]);
  assert.deepEqual([lost.code, won.ok], ['ATTEMPT_REPLACED', true]);
  assert.equal(await me.held(FIBER), 2);
});

test('the same key at once makes one fabric; two wishes for the last fibres make one too', async () => {
  const me = await account(), a = me.device(), b = me.device(), key = randomUUID();
  await me.give(FIBER, 4);
  const same = await times(12, n => (n % 2 ? a : b).act(key, 'CRAFT', WEAVE));
  assert.deepEqual([same.filter(answer => answer.ok).length, same.filter(answer => answer.ok && !answer.replayed).length], [12, 1]);
  assert.deepEqual([await me.held(FIBER), await me.held(FABRIC)], [2, 1]);
  const last = await times(8, n => (n % 2 ? a : b).act(randomUUID(), 'CRAFT', WEAVE));
  assert.equal(last.filter(answer => answer.ok).length, 1, JSON.stringify(last));
  assert.ok(last.filter(answer => !answer.ok).every(answer => answer.code === 'NOT_ENOUGH'));
  assert.deepEqual([await me.held(FIBER), await me.held(FABRIC), await me.count('world_life_rpg_receipts')], [0, 2, 2]);
  const { state } = await a.read();
  assert.equal(state.rpg.xp['life.crafting'], 40, 'two fabrics, two times the XP');
});

test('one cushion cannot lie in two places, and comes back once', async () => {
  const me = await account(), a = me.device(), b = me.device();
  await me.give(CUSHION, 1);
  const piece = n => ({ placement: { id: randomUUID(), itemId: CUSHION, surface: 'floor', x: -2 + n, z: 2.5, yaw: 0 } });
  const placed = await times(4, n => (n % 2 ? a : b).act(randomUUID(), 'PLACE', piece(n)));
  assert.equal(placed.filter(answer => answer.ok).length, 1);
  const { state } = await a.read(), [{ id: placementId }] = state.placements;
  assert.deepEqual([state.placements.length, state.bag[CUSHION] ?? 0], [1, 0]);
  const back = await times(4, n => (n % 2 ? a : b).act(randomUUID(), 'TAKE_BACK', { placementId }));
  assert.equal(back.filter(answer => answer.ok).length, 1);
  assert.equal(await me.held(CUSHION), 1);
});

test('sales at once: one key pays once, and no crowd gets over the cap of the day', async () => {
  const me = await account(), a = me.device(), b = me.device(), key = randomUUID();
  await me.give(TIMBER, 40);
  const before = await me.coins(), same = await times(12, n => (n % 2 ? a : b).sell(key, TIMBER, 2));
  assert.equal(same.filter(answer => answer.ok && !answer.replayed).length, 1);
  for (const answer of same) assert.deepEqual(answer.receipt, same[0].receipt);
  assert.deepEqual([await me.coins() - before, await me.held(TIMBER)], [8, 38]);
  const crowd = await times(10, n => (n % 2 ? a : b).sell(randomUUID(), TIMBER, 1));
  assert.equal(crowd.filter(answer => answer.ok).length, 5, 'twenty-two coins of room are five timbers');
  assert.ok(crowd.filter(answer => !answer.ok).every(answer => answer.code === 'CAP_REACHED'));
  assert.deepEqual([await me.coins() - before, await me.held(TIMBER), await me.count('world_life_rpg_sales')], [28, 33, 6]);
  const { state } = await b.read();
  assert.deepEqual([state.market.soldToday, state.market.soldThisWeek, state.market.dailyCap, state.market.weeklyCap], [28, 28, 30, 90]);
});

test('the last piece is sold or used, never both', async () => {
  const me = await account(), a = me.device(), b = me.device();
  for (let round = 0; round < 3; round++) {
    await me.give(FIBER, 2);
    const fabric = await me.held(FABRIC), [sold, made] = await Promise.all([a.sell(randomUUID(), FIBER, 1), b.act(randomUUID(), 'CRAFT', WEAVE)]);
    assert.equal([sold, made].filter(answer => answer.ok).length, 1, JSON.stringify([sold, made]));
    assert.deepEqual([await me.held(FIBER), await me.held(FABRIC) - fabric], sold.ok ? [1, 0] : [0, 1]);
    if (sold.ok) await sql(`select private.world_inventory_mutate_v1(${lit(me.id)},'CONSUME','SYSTEM','life.it',${lit(`life-it/${randomUUID()}`)},'{"consumes":[{"itemId":"${FIBER}","quantity":1}]}')`);
  }
});

test('selling beside a purchase, a reward and a craft does not lock up, and every coin is accounted for', async () => {
  const me = await account(), a = me.device(), b = me.device();
  await me.give(TIMBER, 20); await me.give(FIBER, 20);
  await sql(`select private.world_wallet_apply_v1(${lit(me.id)},'currency.induck_coin',500,'REWARD','life_it','life.it',${lit(`life-it:${me.id}:start`)},null)`);
  const wallet = n => sql(`begin; set local lock_timeout='8s'; select private.world_wallet_apply_v1(${lit(me.id)},'currency.induck_coin',-5,'PURCHASE','life_it','life.it',${lit(`life-it:${me.id}:${n}`)},null);
    select private.world_inventory_grant_v1(${lit(me.id)},'material.fish_carp',1,'SHOP','life.it',${lit(`life-it:${me.id}:carp${n}`)},null,null); commit;`); // wallet, then bag: the order of the shop
  const answers = await Promise.all([...Array.from({ length: 6 }, (_, n) => wallet(n)), ...Array.from({ length: 6 }, () => a.sell(randomUUID(), TIMBER, 1)), ...Array.from({ length: 6 }, () => b.act(randomUUID(), 'CRAFT', WEAVE))]);
  assert.ok(answers.slice(6).every(answer => answer.ok), JSON.stringify(answers.slice(6).filter(answer => !answer.ok)));
  assert.equal(await me.coins(), 500 - 30 + 24);
  assert.deepEqual([await me.held('material.fish_carp'), await me.held(TIMBER), await me.held(FIBER), await me.held(FABRIC)], [6, 14, 8, 6]);
  assert.equal(await sql(`select sum(amount) from private.world_currency_transactions where user_id=${lit(me.id)}`), String(await me.coins()));
});

test('two devices in turn see one ledger, and a reconnect finds it as it was', async () => {
  const me = await account(), phone = me.device(), desk = me.device();
  await me.give(FIBER, 4);
  await phone.act(randomUUID(), 'CRAFT', WEAVE);
  const seen = await desk.read();
  assert.equal(seen.state.bag[FABRIC], 1);
  await desk.act(randomUUID(), 'CRAFT', WEAVE);
  const made = await phone.act(randomUUID(), 'CRAFT', { recipeId: 'recipe.fabric_cushion' });
  assert.ok(made.ok && made.state.revision > seen.state.revision);
  await desk.act(randomUUID(), 'GOAL', { goal: 'SELL' });
  await phone.act(randomUUID(), 'ACCEPT', { questId: 'Q1' });
  await desk.act(randomUUID(), 'TRACK', { id: 'Q1' });
  const [one, two] = [(await phone.read()).state, (await me.device().read()).state], still = ({ serverNow, ...rest }) => rest;
  assert.deepEqual(still(one), still(two));
  assert.deepEqual([one.goal, one.rpg.tracking, one.bag], ['SELL', 'Q1', { [CUSHION]: 1 }]);
});

test('accounts do not see or touch each other, and a guest or a banned account has no way in', async () => {
  const [me, other] = [await account(), await account()], key = randomUUID();
  await me.give(FIBER, 2);
  assert.equal((await me.device().act(key, 'CRAFT', WEAVE)).ok, true);
  assert.equal((await other.device().act(key, 'CRAFT', WEAVE)).code, 'NOT_ENOUGH', 'the key of somebody else opens nothing');
  assert.deepEqual((await other.device().read()).state.bag, {});
  for (const [who, error] of [[await account({ guest: true }), 'PERMANENT_ACCOUNT_REQUIRED'], [await account({ banned: true }), 'ACCOUNT_UNAVAILABLE']]) {
    for (const [name, body] of [['get_my_world_life_rpg_v1', {}], ['start_my_world_life_rpg_harvest_v1', { p_attempt_id: randomUUID(), p_node_id: node('fiber_tuft_01') }], ['act_my_world_life_rpg_v1', { p_request_id: randomUUID(), p_type: 'GOAL', p_payload: { goal: 'FRAME' } }],
      ['sell_my_world_life_rpg_item_v1', { p_request_id: randomUUID(), p_shop_id: 'shop.life_workshop_buyer', p_item_id: TIMBER, p_quantity: 1, p_price_version: 1 }]]) {
      const { status, body: answer } = await who.device().rpc(name, body);
      assert.deepEqual([status, answer.message], [403, error], name);
    }
    assert.equal(await who.count('world_player_life_rpg'), 0);
  }
});

test('closing the gate stops everything at once and loses nothing', async () => {
  const me = await account(), a = me.device();
  await me.give(TIMBER, 3);
  const key = randomUUID(), sold = await a.sell(key, TIMBER, 1);
  assert.equal(sold.ok, true);
  await gate(true, false);
  assert.equal((await a.sell(randomUUID(), TIMBER, 1)).code, 'BUYING_CLOSED');
  assert.deepEqual((await a.sell(key, TIMBER, 1)).receipt, sold.receipt, 'an answer that was lost on the way can still be fetched');
  assert.equal((await a.read()).state.market, null);
  await gate(false, false);
  assert.deepEqual(await a.read(), { ok: false, code: 'CLOSED' });
  await gate(true, true);
  const { state } = await a.read();
  assert.deepEqual([state.bag[TIMBER], state.market.soldToday], [2, 4]);
});
