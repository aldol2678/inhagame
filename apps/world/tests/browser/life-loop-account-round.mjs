// Life RPG on an account: sign in, gather, make, sell, come back. Run by scripts/life-rpg-browser-local.mjs, which
// resolves the disposable local stack and opens the feature there for as long as the run takes.
//
// The page is the shipped World with the real supabase-js against the local server: GoTrue signs the synthetic member
// in, PostgREST answers, Postgres decides. The test only reads the database; what is in it, the player has done.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";

const { API_URL, DB_URL, ANON_KEY, PSQL_FALLBACK_CONTAINER, LIFE_RPG_SUPABASE_JS, LIFE_RPG_LOCAL_QA } = process.env;
const FIBER = "material.plant_fiber", FABRIC = "material.woven_fabric", CUSHION = "furniture.crafted_fabric_cushion", FRAME = "furniture.crafted_desk_frame", TIMBER = "material.timber", HARDWARE = "material.iron_hardware", SHOP = "shop.life_workshop_buyer", FABRIC_PRICE = 7;
const TUFTS = [[30.6, -81.3], [30.3, -74.2], [36.2, -76.7], [41.9, -81.6]];
const run = promisify(execFile), lit = value => `'${String(value).replaceAll("'", "''")}'`, pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function sql(query) {
  const args = ["-v", "ON_ERROR_STOP=1", "-Atq", "-c", query];
  try { return (await run("psql", [DB_URL, ...args], { encoding: "utf8", timeout: 20_000 })).stdout.trim(); }
  catch (error) {
    if (error.code !== "ENOENT" || !PSQL_FALLBACK_CONTAINER) throw error;
    return (await run("docker", ["exec", PSQL_FALLBACK_CONTAINER, "psql", "-U", "postgres", "-d", "postgres", ...args], { encoding: "utf8", timeout: 20_000 })).stdout.trim();
  }
}

/** What happens on the way between the page and the server: every life RPG call, and the answers that get lost for a while. */
const wire = { calls: [], loseAnswerOf: null, lost: [] };

/** Before the page opens: the real client library, and a way to the local server alone. */
export async function connect(context) {
  assert.equal(LIFE_RPG_LOCAL_QA, "1", "run scripts/life-rpg-browser-local.mjs");
  assert.match(API_URL ?? "", /^http:\/\/(127\.0\.0\.1|localhost):\d+$/, "the local API only");
  assert.match(DB_URL ?? "", /^postgres(?:ql)?:\/\/[^@]*@(127\.0\.0\.1|localhost):\d+\//, "a disposable local database only");
  const library = await readFile(LIFE_RPG_SUPABASE_JS, "utf8");
  await context.addInitScript(config => { globalThis.__INHAGAME_PUBLIC_SUPABASE__ = config; }, { url: API_URL, publishableKey: ANON_KEY });
  await context.route(url => url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/npm/@supabase/supabase-js@"), route =>
    route.fulfill({ status: 200, contentType: "text/javascript; charset=utf-8", body: library }));
  await context.route(url => url.origin === API_URL, async route => {
    const request = route.request(), name = new URL(request.url()).pathname.split("/").at(-1);
    if (request.method() !== "POST" || !name.includes("world_life_rpg")) return route.continue();
    wire.calls.push({ name, body: request.postDataJSON() });
    if (wire.loseAnswerOf !== name) return route.continue();
    const answer = await route.fetch(); // the server has done it, and the phone never hears of it
    wire.lost.push(await answer.json());
    return route.abort("connectionreset");
  });
}

/** A synthetic member with a password of its own, and every one of its devices. */
async function createMember() {
  const email = `life-rpg-${randomUUID()}@example.test`, password = randomUUID();
  const ask = async (path, body, token = ANON_KEY) => {
    const response = await fetch(API_URL + path, { method: "POST", headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const value = await response.json();
    assert.equal(response.status, 200, `${path}: ${JSON.stringify(value)}`);
    return value;
  };
  const { user } = await ask("/auth/v1/signup", { email, password }), id = user.id;
  await sql(`insert into public.profiles(user_id,nickname,is_banned) values (${lit(id)},${lit(`r${id.slice(0, 8)}`)},false) on conflict (user_id) do nothing`);
  return { id, email, password,
    async device() {
      const { access_token: token } = await ask("/auth/v1/token?grant_type=password", { email, password }), rpc = (name, body = {}) => ask(`/rest/v1/rpc/${name}`, body, token);
      return { read: () => rpc("get_my_world_life_rpg_v1"),
        sell: (itemId, quantity) => rpc("sell_my_world_life_rpg_item_v1", { p_request_id: randomUUID(), p_shop_id: SHOP, p_item_id: itemId, p_quantity: quantity, p_price_version: 1 }),
        craft: async recipeId => assert.equal((await rpc("act_my_world_life_rpg_v1", { p_request_id: randomUUID(), p_type: "CRAFT", p_payload: { recipeId } })).ok, true, recipeId),
        async harvest(name) {
          const key = randomUUID(), nodeId = `gathering.practice_yard.${name}`, begin = () => rpc("start_my_world_life_rpg_harvest_v1", { p_attempt_id: key, p_node_id: nodeId });
          let begun = await begin();
          if (begun.code === "NODE_EMPTY") { await pause(begun.readyAt - begun.state.serverNow + 100); begun = await begin(); } // it still grows
          assert.equal(begun.ok, true, JSON.stringify(begun));
          await pause(2000);
          const done = await rpc("act_my_world_life_rpg_v1", { p_request_id: key, p_type: "HARVEST", p_payload: { nodeId } });
          assert.equal(done.ok, true, JSON.stringify(done));
        } };
    },
    /** Goods, coins and receipts as the database has them. */
    books: async () => JSON.parse(await sql(`select jsonb_build_object(
      'bag', (select coalesce(jsonb_object_agg(i, n), '{}') from (select i, private.world_life_rpg_held_v1(${lit(id)}, i) n from unnest(array[${[FIBER, FABRIC, CUSHION, FRAME, TIMBER, HARDWARE].map(lit)}]) i) held where n > 0),
      'coins', coalesce((select balance from private.world_wallets where user_id=${lit(id)} and currency_id='currency.induck_coin'), 0),
      'ledger', (select coalesce(jsonb_agg(amount order by created_at), '[]') from private.world_currency_transactions where user_id=${lit(id)}),
      'receipts', (select count(*) from private.world_life_rpg_receipts where user_id=${lit(id)}),
      'sales', (select coalesce(jsonb_agg(jsonb_build_array(item_id, quantity, coins) order by created_at), '[]') from private.world_life_rpg_sales where user_id=${lit(id)}),
      'placed', (select count(*) from private.world_player_life_rpg_placements where user_id=${lit(id)}),
      'layouts', (select coalesce(sum(jsonb_array_length(l.objects)), 0) from private.world_room_layouts l join public.world_player_rooms r on r.id = l.room_id where r.owner_user_id=${lit(id)}))`)),
    remove: () => sql(`delete from auth.users where id=${lit(id)}`) };
}

export async function playRpg(driver) {
  const { page, mobile, context, origin, reload, result, info, until, photo, screens, walkTo, followArrow, press, hold, holding, offered, look, arrive, openBag, closePanel, sharp, confirm, gather } = driver;
  const click = async selector => { await page.locator(selector).first()[mobile ? "tap" : "click"](); await page.waitForTimeout(120); };
  const panel = name => until("panel " + name, name => window.__INHAGAME_LIFE_LOOP__.panel.view === name, name);
  const kept = name => until("the ledger is " + name, name => window.__INHAGAME_LIFE_LOOP__.store.kept === name, name);
  const trial = () => page.evaluate(async () => { const { LIFE_LOOP_STORAGE_KEY } = await import("/src/life-loop/life-loop-store.js"); return localStorage.getItem(LIFE_LOOP_STORAGE_KEY); });
  const said = () => page.evaluate(() => document.querySelector("#life-loop-panel [role='status']")?.textContent ?? "");
  const status = () => page.evaluate(() => document.getElementById("follow-status").textContent);
  const sellButton = () => page.evaluate(() => { const button = document.querySelector("#life-loop-panel .life-confirm"); return { text: button.textContent, disabled: button.disabled }; });
  const coinsOnScreen = () => page.evaluate(() => document.getElementById("lobby-player-wallet").textContent);
  const stall = async () => { if ((await info()).at[1] > -83.8) await walkTo(29.4, -83.4, .5); await walkTo(31.5, -84.6, .45); // around it: the stall is solid
    await look(0); await offered("물건 팔기"); await press(); await panel("buyer"); await page.waitForTimeout(900); };
  const tuft = async ([x, z], wanted, title = null) => {
    await walkTo(x, z, .32);
    await until("the tuft is ready", () => { const button = document.getElementById("context-action"); return !button.hidden && !button.disabled && button.textContent.includes("섬유 채집"); }, null, 90_000);
    await gather(wanted, title);
  };
  /** The page and the database tell the same story. */
  async function agree(title, expected) {
    const books = await member.books(), { bag } = await info();
    console.log("books", title, JSON.stringify(books));
    (result.books ??= []).push({ title, ...books });
    assert.deepEqual(books.bag, bag, `${title}: the page shows what the server has`);
    for (const [name, value] of Object.entries(expected)) assert.deepEqual(books[name], value, `${title}: ${name}`);
    return books;
  }
  const member = await createMember();
  /** As players do it: in another tab of the same site, where the hub has its login. The World hears of it by itself. */
  async function signIn() {
    const hub = await context.newPage();
    await hub.goto(`${origin}/src/life-loop/life-loop.css`);
    await hub.addScriptTag({ url: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js" });
    const error = await hub.evaluate(async ({ email, password }) => {
      const { url, publishableKey } = globalThis.__INHAGAME_PUBLIC_SUPABASE__;
      return (await window.supabase.createClient(url, publishableKey).auth.signInWithPassword({ email, password })).error?.message ?? null;
    }, { email: member.email, password: member.password });
    assert.equal(error, null);
    await hub.close();
  }
  try {
    // ---- 1. Without an account: the trial, and a stall that only shows its prices ---------------------------------
    await photo("guest-enter");
    await tuft(TUFTS[0], 1);
    await stall(); await photo("guest-stall");
    assert.deepEqual(await sellButton(), { text: "로그인하면 팔 수 있어요", disabled: true });
    await closePanel();
    const rehearsal = await trial();
    assert.equal(wire.calls.length, 0, "the trial asks no server");

    // ---- 2. Signing in: an empty ledger of its own, and the trial record stays behind -----------------------------
    await signIn();
    await kept("ACCOUNT");
    await until("told that the trial stays", () => document.getElementById("follow-status").textContent.includes("체험한 기록은 옮기지 않고"));
    await photo("signed-in");
    await agree("로그인", { bag: {}, coins: 0, ledger: [], receipts: 0, sales: [], layouts: 0 });
    assert.equal(await trial(), rehearsal, "the trial record is neither moved nor touched");

    // ---- 3. Letting go gives nothing; a whole hold gives one ------------------------------------------------------
    await walkTo(...TUFTS[0], .32); await offered("섬유 채집");
    await hold(true); await holding(.15); await hold(false);
    await until("the hold is over", () => window.__INHAGAME_LIFE_LOOP__.status().holding === null);
    await page.waitForTimeout(2300);
    await agree("채집 취소", { bag: {}, receipts: 0 });
    for (const [i, place] of TUFTS.entries()) await tuft(place, i + 1, i === 0 ? "gather" : null);
    await agree("섬유 4", { bag: { [FIBER]: 4 }, receipts: 4, coins: 0 });

    // ---- 4. Two fabrics at the workbench --------------------------------------------------------------------------
    await walkTo(34.2, -79, .42); await look(0); await offered("작업대"); await press(); await panel("workbench"); await page.waitForTimeout(400);
    for (const n of [1, 2]) { await confirm(); await until("fabric " + n, ([item, n]) => window.__INHAGAME_LIFE_LOOP__.store.held(item) === n, [FABRIC, n]); }
    await photo("made"); await closePanel();
    await agree("직물 2", { bag: { [FABRIC]: 2 }, receipts: 6, coins: 0 });

    // ---- 5. Two quick presses sell once ---------------------------------------------------------------------------
    await stall();
    await screens("stall", ["#life-loop-panel .life-confirm", "#life-loop-panel .life-step", "#life-loop-panel .profile-close"], []);
    assert.deepEqual(await sellButton(), { text: "직물 1개 팔고 7코인 받기", disabled: false });
    if (mobile) { const button = page.locator("#life-loop-panel .life-confirm"), box = await button.boundingBox(), at = [box.x + box.width / 2, box.y + box.height / 2]; await page.touchscreen.tap(...at); await page.touchscreen.tap(...at); }
    else { await page.keyboard.press("f"); await page.keyboard.press("f"); }
    await until("sold", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 1, FABRIC);
    await page.waitForTimeout(700); await photo("sold");
    assert.match(await said(), /1개를 팔아 7코인을 받았어요\. 지갑에 7코인이 있어요/);
    await agree("판매 1", { bag: { [FABRIC]: 1 }, coins: 7, ledger: [7], sales: [[FABRIC, 1, FABRIC_PRICE]], receipts: 7 });
    await until("the World's own wallet shows it", () => document.getElementById("lobby-player-wallet").textContent === "🪙 7");

    // ---- 6. The answers to the second sale get lost, also those to the page's own tries; pressing again asks about the same sale
    wire.loseAnswerOf = "sell_my_world_life_rpg_item_v1";
    await confirm();
    await until("no answer", () => window.__INHAGAME_LIFE_LOOP__.store.kept === "OFFLINE");
    await page.waitForTimeout(500); await photo("answer-lost");
    assert.match(await said(), /같은 요청으로 확인해서 두 번 처리되지 않아요/);
    assert.deepEqual(wire.lost.map(({ ok, replayed }) => [ok, replayed === true]), [[true, false], [true, true], [true, true]], "sold at the first try, the page tried twice more by itself");
    wire.loseAnswerOf = null;
    await confirm(); await kept("ACCOUNT");
    await until("settled", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 0, FABRIC);
    await page.waitForTimeout(700); await photo("answer-found");
    const sells = wire.calls.filter(({ name }) => name.startsWith("sell_")).map(({ body }) => body.p_request_id);
    assert.deepEqual([sells.length, new Set(sells).size], [5, 2], "five calls, two sales");
    await agree("답을 잃은 판매", { bag: {}, coins: 14, ledger: [7, 7], sales: [[FABRIC, 1, 7], [FABRIC, 1, 7]], receipts: 8 });
    await closePanel();

    // ---- 7. Another device of the account goes on, and this one sees it -------------------------------------------
    const other = await member.device();
    await other.harvest("fiber_tuft_05");
    await openBag();
    await until("the other device's fibre is in the bag", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 1, FIBER);
    await page.waitForTimeout(400); await photo("other-device"); await closePanel();
    await agree("다른 기기의 채집", { bag: { [FIBER]: 1 }, receipts: 9 });
    // The stall is open here while the other device sells the only piece.
    await stall();
    assert.match((await sellButton()).text, /식물섬유 1개 팔고 4코인 받기/);
    assert.equal((await other.sell(FIBER, 1)).ok, true);
    await confirm();
    await until("nothing left to sell", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 0, FIBER);
    await page.waitForTimeout(500); await photo("sold-elsewhere");
    assert.match(await said(), /모자라요/);
    await agree("다른 기기의 판매", { bag: {}, coins: 18, ledger: [7, 7, 4], receipts: 10 });
    await closePanel();

    // ---- 8. The other device makes a cushion, this one puts it into the member's own room --------------------------
    for (const n of [1, 2, 3, 4]) await other.harvest(`fiber_tuft_0${n}`);
    for (const recipe of ["recipe.plant_fiber_fabric", "recipe.plant_fiber_fabric", "recipe.fabric_cushion"]) await other.craft(recipe);
    await openBag(); await until("the cushion is here", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 1, CUSHION); await closePanel();
    await followArrow("from the stall to the dorm");
    await walkTo(21.2065, -132.2601, 1.5); await offered("제1생활관"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(5.25, 4.9, .8); await offered("내 방 들어가기"); await press(); await arrive("ROOM_PERSONAL_BASIC");
    await offered("쿠션 놓기"); await press(); await walkTo(-1.5, 0, 1.6); await look(0); await offered("여기에 놓기"); await press();
    await until("the cushion lies there", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 1);
    await page.waitForTimeout(600); await photo("own-room");
    await agree("내 방 배치", { bag: {}, placed: 1, layouts: 0, coins: 18, receipts: 18 });

    // ---- 9. Selling as the goal: the frame is made here from what the other device has gathered --------------------
    const sellingIsTheGoal = async () => {
      await openBag(); await click('[data-focus="goal-SELL"]'); await page.waitForTimeout(500); await photo("goal"); await closePanel();
      await until("the goal is known to the server", () => window.__INHAGAME_LIFE_LOOP__.store.state.goal === "SELL");
    };
    // The card of one's own room stands where the button of the bag is. A keyboard has B for it, a phone waits until the campus.
    if (mobile) assert.equal(await page.locator("#life-loop-chip").isVisible(), false); else await sellingIsTheGoal();
    await other.harvest("practice_log_01"); await other.harvest("iron_ore_01");
    await walkTo(0, -3.6, .5); await offered("나가기"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(0, -4.9, .5); await offered("나가기"); await press(); await arrive("campus");
    if (mobile) await sellingIsTheGoal();
    await openBag(); await until("timber and iron are here", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 1, HARDWARE); await closePanel();
    await followArrow("from the dorm to the workbench"); await walkTo(34.2, -79, .42); await look(0); await offered("작업대"); await press(); await panel("workbench");
    await page.waitForTimeout(500); await photo("frame-to-sell");
    await confirm(); await until("the frame", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 1, FRAME); await panel(null);
    await until("the chip sends to the stall", () => /팔/.test(document.getElementById("life-loop-chip").textContent));
    await photo("way-to-the-stall");
    await walkTo(29.4, -81.5, .5); await stall();
    await confirm(); await until("the frame is sold", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 0, FRAME);
    await page.waitForTimeout(700); await photo("frame-sold"); await closePanel();
    await agree("목표로 만든 액자 판매", { bag: {}, placed: 1, coins: 25, ledger: [7, 7, 4, 7], receipts: 22 });

    // ---- 10. Coming back: the same member, the same ledger --------------------------------------------------------
    const now = () => page.evaluate(() => { const { rpg, placements, goal } = window.__INHAGAME_LIFE_LOOP__.store.state; return JSON.stringify({ rpg, placements, goal }); }), before = await now();
    await sharp(false); await reload(); await kept("ACCOUNT"); await page.waitForTimeout(800);
    assert.equal(await now(), before, "levels, errands, techniques, the room and the goal");
    await agree("재접속", { bag: {}, placed: 1, coins: 25, receipts: 22 });
    await until("the wallet after coming back", () => document.getElementById("lobby-player-wallet").textContent === "🪙 25");
    await openBag(); await photo("back-again"); await closePanel();

    // ---- 11. Signing out: the trial is where it was ----------------------------------------------------------------
    await page.evaluate(() => window.__INHAGAME_P0__.online.supabase.auth.signOut());
    await kept("DEVICE");
    assert.deepEqual((await info()).bag, { [FIBER]: 1 }, "the trial's own fibre");
    await photo("signed-out");
    result.calls = wire.calls.reduce((all, { name }) => ({ ...all, [name]: (all[name] ?? 0) + 1 }), {});
    result.sellRequests = { pressed: sells.length, distinct: new Set(sells).size };
    assert.equal(await coinsOnScreen(), "", "no coins of an account without one");
    result.lastStatus = await status();
  } finally { await member.remove(); }
}
