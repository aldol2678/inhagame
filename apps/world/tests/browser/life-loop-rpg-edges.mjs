// What life RPG 1–3 must not let happen, in the real World. Run life-loop-rpg-smoke.mjs pc edges, or phone edges.
// Unlike the full round, saves are prepared here and the clock is moved; everything after that is done by hand:
// walking, talking, holding, pressing. LIFE_RPG_EDGES='^(old|gift)$' selects cases.
import assert from "node:assert/strict";
import { TIMEOUT_MS } from "./harness.mjs";

const KEY = "inhagame.world.life-loop.local.v1", FRAME = "furniture.crafted_desk_frame", CUSHION = "furniture.crafted_fabric_cushion", TIMBER = "material.timber";
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, DAY = 86_400_000;
const LOG = { x: 34.5, z: -83.5 };

export async function playRpg(driver) {
  const { page, mobile, context, origin, open, reload, result, until, photo, screens, walkTo, press, hold, holding, offered, openBag, closePanel, confirm, completeHarvest, info } = driver;
  const wanted = new RegExp(process.env.LIFE_RPG_EDGES || "."), only = mobile ? ["gift"] : ["old", "gift", "midnight", "skill", "refused"];
  const click = selector => page.locator(selector).first()[mobile ? "tap" : "click"](), text = selector => page.locator(selector).first().textContent();
  const state = () => page.evaluate(() => structuredClone(window.__INHAGAME_LIFE_LOOP__.store.state)), panel = name => until("panel " + name, name => window.__INHAGAME_LIFE_LOOP__.panel.view === name, name);
  result.prepared = "saves and the clock are prepared in these cases"; result.edges = {};
  await context.route(origin + "/__life_rpg_blank__", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>blank</title>" }));
  // The clock of the page, moved by a number that a case may change while the page is open.
  await context.addInitScript(() => { const real = Date.now.bind(Date); Date.now = () => real() + Number(window.__SHIFT__ ?? localStorage.getItem("test.shift") ?? 0); });

  /** Opens the World anew on a save of this device. `make` runs in the page and changes a fresh ledger. */
  async function start({ bag = {}, placements = [], cards = {}, milestones = {}, rpg = {}, goal = "BUILD", old = false, shift = 0 } = {}) {
    await page.goto(origin + "/__life_rpg_blank__");
    await page.evaluate(async ({ KEY, bag, placements, cards, milestones, rpg, goal, old, shift }) => {
      localStorage.clear(); localStorage.setItem("test.shift", String(shift));
      const { freshLifeState } = await import("/src/life-loop/life-loop-store.js"), fresh = freshLifeState(Date.now());
      const { rpg: growth, ...rest } = fresh, save = { ...rest, goal, bag, placements, postcardByPlacementId: cards, milestones: { ...fresh.milestones, ...milestones } };
      localStorage.setItem(KEY, JSON.stringify(old ? save : { ...save, rpg: { ...growth, ...rpg } }));
    }, { KEY, bag, placements, cards, milestones, rpg, goal, old, shift });
    await open(() => page.goto(`${origin}/campus/?life=loop&look=anime&envTime=day&envWeather=clear`, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }));
    if (!mobile) await page.mouse.click(640, 300);
  }
  const talk = async () => { await walkTo(-10.75, -90.5, 1.5); await offered("선배와 이야기"); await press(); await panel("senior"); await page.waitForTimeout(800); };
  const again = async () => { await offered("선배와 이야기"); await press(); await panel("senior"); await page.waitForTimeout(500); };

  const slots = async () => { const { frameSlots } = await import("../../src/life-loop/frame-slots.js"); const all = frameSlots(id(1), 180, () => true); return [all[0], all.at(-1)]; };
  const [slot] = await slots(), long = Date.now() - 5 * DAY;
  const room = [{ id: id(9), itemId: CUSHION, surface: "floor", x: -1.5, z: -.25, yaw: 0 }, { ...slot, id: id(1), itemId: FRAME }], cards = { [id(1)]: "poi.building-5" };
  const milestones = { startedAt: long, firstHarvestAt: long + 1, firstCushionAt: long + 2, firstPlacedAt: long + 3, firstFrameAt: long + 4, firstExhibitedAt: long + 5 };
  const Q1 = { acceptedAt: long + 6, reportedAt: long + 7 }, Q2 = { acceptedAt: long + 8, madeAt: long + 9, reportedAt: null };

  const cases = {
    /** R02: a save of #548 that already shows a picture. Nothing is counted again, nothing has to be made again. */
    async old() {
      await start({ old: true, bag: { [TIMBER]: 1 }, placements: room, cards, milestones, goal: "FRAME" });
      const before = await state();
      assert.deepEqual([before.placements, before.postcardByPlacementId, before.bag, before.goal, before.milestones.firstExhibitedAt], [room, cards, { [TIMBER]: 1 }, "FRAME", long + 5]);
      assert.deepEqual(Object.values(before.rpg.xp), [0, 0, 0, 0], "no XP for what was done before");
      assert.equal(await page.locator("#life-loop-panel").isVisible().catch(() => false), false, "no window opens by itself");
      await talk(); await photo("old-offer");
      await confirm(); await until("ready at once", () => /알리기/.test(document.querySelector(".life-confirm").textContent) && !document.querySelector(".life-confirm").disabled);
      await photo("old-ready"); await confirm();
      await until("reported", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.quests.Q1.reportedAt);
      const after = await state();
      assert.deepEqual([after.placements, after.postcardByPlacementId, after.bag, Object.values(after.rpg.xp)], [room, cards, { [TIMBER]: 1 }, [0, 0, 0, 20]]);
      return { keptPlacements: 2, keptCards: 1, xpBefore: [0, 0, 0, 0], xpAfter: [0, 0, 0, 20], madeAgain: 0 };
    },

    /** R09, R13: the question is asked, the window is turned, left and come back to, and then answered three times at once. */
    async gift() {
      await start({ bag: { [FRAME]: 1 }, placements: room, cards, milestones, rpg: { quests: { Q1, Q2 } } });
      await talk(); await confirm();
      const asked = () => until("one more question", () => /1개를 건넬까요/.test(document.querySelector(".life-speech").textContent));
      await asked();
      const at = (await info()).at;
      if (!mobile) { // no step, no shot and no jump behind the window
        await page.keyboard.down("w"); await page.waitForTimeout(700); await page.keyboard.up("w");
        await page.keyboard.press("Space"); await page.mouse.click(300, 250); await page.waitForTimeout(300);
      } else { const stick = await driver.middle("#joystick").catch(() => null); if (stick) { await driver.fingers("touchStart", { x: 195, y: 260 }); await driver.fingers("touchMove", { x: 195, y: 180 }); await page.waitForTimeout(600); await driver.fingers("touchEnd"); } }
      const still = await info();
      assert.deepEqual([still.at, still.panel, still.bag[FRAME]], [at, "senior", 1], "nothing moves behind the window");
      if (mobile) await screens("gift-question", ["#life-loop-panel .life-confirm", "#life-loop-panel .life-later", "#life-loop-panel .profile-close"], []);
      await asked(); // it stays the same question through every turn of the screen
      await page.evaluate(() => { window.dispatchEvent(new Event("blur")); });
      await until("back to the first question", () => /건네기/.test(document.querySelector(".life-confirm").textContent));
      assert.equal((await state()).bag[FRAME], 1, "another window: nothing given");
      await page.waitForTimeout(600); await confirm(); await asked(); await page.waitForTimeout(600);
      await page.evaluate(() => { const button = document.querySelector(".life-confirm"); button.click(); button.click(); document.querySelector(".life-confirm")?.click(); });
      await until("given", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.quests.Q2.reportedAt);
      await page.waitForTimeout(700); await photo("gift-given");
      const given = await state();
      assert.deepEqual([given.bag[FRAME] ?? 0, given.placements, given.postcardByPlacementId, Object.values(given.rpg.xp), given.rpg.daily.questId], [0, room, cards, [0, 0, 0, 20], null]);
      const heard = given.receipts.at(-1);
      await reload();
      const again = await page.evaluate(({ acceptedAt }) => {
        const { store } = window.__INHAGAME_LIFE_LOOP__, before = JSON.stringify(store.state), anew = store.reportQuest({ requestId: crypto.randomUUID(), questId: "Q2", acceptedAt });
        return { code: anew.code, same: JSON.stringify(store.state) === before };
      }, Q2);
      assert.deepEqual(again, { code: "ALREADY_REPORTED", same: true });
      return { framesGiven: 1, presses: 3, xp: 20, receiptsOfIt: given.receipts.filter(entry => entry.key === heard.key).length, afterReload: again, movedBehindWindow: 0 };
    },

    /** R10: the day ends in Korea while the window is open; the time zone of the browser is another one. */
    async midnight() {
      const korea = 9 * 3_600_000, next = Math.ceil((Date.now() + korea) / DAY) * DAY - korea, lead = 75_000, shift = next - lead - Date.now(); // 75 seconds before midnight, in which the World opens
      const day = new Date(next - 1 + korea).toISOString().slice(0, 10), rpg = { quests: { Q1, Q2: { ...Q2, reportedAt: long + 10 } }, daily: { questId: "D1", day, acceptedAt: next - 3_600_000, done: { fiber: 4 }, reportedAt: null, expired: null } };
      await start({ placements: room, cards, milestones, rpg, shift });
      await talk();
      const before = await page.evaluate(() => ({ now: Date.now(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone, button: document.querySelector(".life-confirm").textContent, daily: window.__INHAGAME_LIFE_LOOP__.store.state.rpg.daily }));
      assert.ok(before.now < next, "the window was opened before midnight"); assert.notEqual(before.zone, "Asia/Seoul");
      assert.match(before.button, /알리기|보고/, JSON.stringify(before)); await photo("before-midnight");
      const old = await page.evaluateHandle(() => document.querySelector(".life-confirm"));
      await until("midnight in Korea", next => Date.now() > next, next, 120_000);
      await old.evaluate(button => button.click()); await page.waitForTimeout(1300);
      const after = await state();
      assert.deepEqual([Object.values(after.rpg.xp), after.rpg.daily.questId, after.rpg.daily.reportedAt], [[0, 0, 0, 0], null, null], "yesterday pays nothing");
      assert.match(await text(".life-panel-body, #life-loop-panel"), /자정이 지나 끝났어요/); await photo("after-midnight");
      await click('[data-daily="D2"]'); await page.waitForTimeout(600); await confirm();
      await until("a request of the new day", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.daily.questId === "D2");
      // The clock goes back a day: neither the old request nor another one can be had.
      await page.evaluate(ms => { window.__SHIFT__ = ms; }, shift - DAY); await page.waitForTimeout(1500);
      const back = await page.evaluate(day => { const { store } = window.__INHAGAME_LIFE_LOOP__, id = () => crypto.randomUUID(); return [store.reportDaily({ requestId: id(), questId: "D1", day }), store.acceptDaily({ requestId: id(), questId: "D1", day })].map(({ ok, code }) => [ok, code]); }, day);
      assert.ok(back.every(([ok]) => ok === false), JSON.stringify(back)); await photo("clock-back");
      assert.deepEqual(Object.values((await state()).rpg.xp), [0, 0, 0, 0]);
      return { browserZone: before.zone, before: before.button, afterMidnightXp: 0, clockBack: back };
    },

    /** R04, R07: a learned technique in a real hold, in what grows again and in the third harvest, also after a reload. */
    async skill() {
      const [clean, stump, split] = ["clean_cut", "stump", "split"].map(name => "trial.woodcutting." + name);
      const rpg = { xp: { "life.gathering": 0, "life.woodcutting": 600, "life.mining": 0, "life.crafting": 0 }, firsts: { "life.woodcutting": true }, learned: [clean, stump, split], counts: { [split]: 2 } };
      // A busy computer can deliver the release after the whole 1.6 seconds, and then the harvest is right to be there.
      // So the page notes when it got both keys: let go in time, nothing may be gained; too late, the case starts anew.
      const letGo = [];
      for (;;) {
        await start({ milestones, rpg }); await walkTo(3, -96, 1.5); await walkTo(LOG.x, LOG.z, 1);
        await offered("목재 벌목"); if (!letGo.length) await photo("bonus-due");
        await page.evaluate(() => {
          const seen = window.__HELD__ = { down: 0, up: 0 };
          addEventListener("keydown", event => { if (event.code === "KeyF" && !event.repeat) seen.down = performance.now(); }, true);
          addEventListener("keyup", event => { if (event.code === "KeyF") seen.up = performance.now(); }, true);
        });
        const before = await state();
        await hold(true); await holding(.05); await hold(false); await page.waitForTimeout(400);
        const broken = await state(), heldMs = await page.evaluate(() => Math.round(window.__HELD__.up - window.__HELD__.down));
        assert.ok(heldMs > 0, "both keys reached the page"); letGo.push(heldMs); console.log("let go after", heldMs, "ms");
        if (heldMs < 1600) { assert.deepEqual([broken.bag, broken.rpg, broken.readyAt], [before.bag, before.rpg, before.readyAt], `let go after ${heldMs} ms gives nothing and keeps the turn`); break; }
        assert.ok(letGo.length < 4, "never let go in time: " + letGo);
      }
      await completeHarvest(TIMBER, 2, "log");
      const node = "gathering.practice_yard.practice_log_01", done = await state(), rule = await page.evaluate(() => { const { store } = window.__INHAGAME_LIFE_LOOP__, nodeId = store.state.receipts.at(-1).receipt.nodeId; return { nodeId, hold: store.nodeRule(nodeId).holdMs, left: store.nodeReadyAt(nodeId) - Date.now() }; });
      assert.ok(rule.left <= 50_000 && rule.left > 40_000, `ready again in ${rule.left}`); assert.equal(rule.hold, 1600);
      await reload();
      const after = await page.evaluate(nodeId => { const { store } = window.__INHAGAME_LIFE_LOOP__; return { readyAt: store.nodeReadyAt(nodeId), regrow: store.nodeRegrowMs(nodeId), counts: store.state.rpg.counts, learned: store.state.rpg.learned }; }, rule.nodeId);
      assert.deepEqual([after.readyAt, after.regrow, after.learned], [done.readyAt[rule.nodeId], 50_000, [clean, stump, split]], "the same moment after a reload");
      await walkTo(3, -96, 1.5); await walkTo(LOG.x, LOG.z, 1);
      const ready = await page.evaluate(nodeId => window.__INHAGAME_LIFE_LOOP__.store.nodeReadyAt(nodeId), rule.nodeId);
      await until("the log can be cut again", () => { const button = document.getElementById("context-action"); return !button.disabled && button.textContent.includes("목재 벌목"); }, null, 60_000);
      const late = await page.evaluate(ready => Date.now() - ready, ready);
      assert.ok(late >= 0, "not before its time");
      return { node, holdMs: rule.hold, regrowMs: 50_000, gainedWithBonus: 2, offeredAfterReadyMs: late, brokenOff: "nothing" };
    },

    /** R11, R12: a browser that keeps nothing says so, and a second tab has neither the ledger nor the senior. */
    async refused() {
      await start({ placements: room, cards, milestones });
      const other = await context.newPage();
      await other.goto(`${origin}/campus/?life=loop`, { waitUntil: "domcontentloaded" });
      await other.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true, null, { timeout: TIMEOUT_MS });
      await other.waitForTimeout(1500);
      const second = await other.evaluate(() => ({ writes: Boolean(window.__INHAGAME_LIFE_LOOP__?.store), senior: Boolean(window.__INHAGAME_P0__.app.root.findByName("Life_Senior")), chip: Boolean(document.querySelector("#life-loop-chip:not([hidden])")) }));
      assert.deepEqual([second.writes, second.senior], [false, false], JSON.stringify(second));
      await other.close(); await page.bringToFront();
      await page.evaluate(KEY => { const { setItem } = Storage.prototype; Storage.prototype.setItem = function (key, value) { if (key === KEY) throw new DOMException("full", "QuotaExceededError"); return setItem.call(this, key, value); }; }, KEY);
      await talk(); await confirm(); await page.waitForTimeout(700);
      assert.match(await text("#life-loop-panel"), /저장할 수 없어서 새로고침하면 사라져요/); await photo("not-kept"); await closePanel();
      assert.match((await info()).chip, /저장 불가/);
      const kept = await page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).rpg.quests.Q1.acceptedAt, KEY);
      assert.equal(kept, null);
      return { secondTab: second, notice: true, keptOnDisk: false };
    }
  };
  for (const [name, run] of Object.entries(cases)) if (only.includes(name) && wanted.test(name)) {
    const at = Date.now();
    result.edges[name] = { ...await run(), seconds: 0 }; result.edges[name].seconds = Math.round((Date.now() - at) / 1000);
    console.log("edge", name, JSON.stringify(result.edges[name]));
  }
}
