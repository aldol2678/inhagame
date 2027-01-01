// Life loop (?life=loop): real harvests, F held down until the plant gives, with two windows of the World open.
//
//   node apps/world/tests/browser/life-loop-two-tabs-harvest-smoke.mjs
//   LIFE_LOOP_RESTORE=1 also goes back with the full Chromium browser after the interrupted harvest.
//
// life-loop-windows-smoke.mjs writes its harvests straight into the ledger, to hit the exact moment of a conflict.
// Here every harvest is the player's: the key goes down, the hold runs its full time and only then the ledger counts.
// The player is put next to the plant, and the World runs on its own lowest graphics setting: a hold ends by itself
// when two frames lie more than 1.5 seconds apart (harvest-attempt.js), which software drawing at full size can reach.
// Offline as in every smoke (harness.mjs). result.json goes to test-results/life-loop/two-tabs/.
import { chromiumArgs, paceSoftwareRenderer } from "./life-loop-software.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { startSmoke, TIMEOUT_MS } from "./harness.mjs";

process.env.WORLD_SMOKE_DISABLE_WEBGPU ??= "1"; process.env.WORLD_SMOKE_BROWSER ??= "chromium";
const KEY = "inhagame.world.life-loop.local.v1", FIBRE = "material.plant_fiber";
const out = fileURLToPath(new URL("../../test-results/life-loop/two-tabs/", import.meta.url));
await mkdir(out, { recursive: true });
const restore = process.env.LIFE_LOOP_RESTORE === "1";
const smoke = await startSmoke({ chromiumArgs, viewport: { width: 640, height: 400 },
  ...(restore ? { ignoreDefaultArgs: ["--disable-back-forward-cache"] } : {}) });
await paceSoftwareRenderer(smoke.context, smoke.origin);
const result = { steps: [] }, note = (what, details = {}) => { result.steps.push({ what, ...details }); console.log(what, JSON.stringify(details)); };

async function ready(page) {
  await page.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true, null, { timeout: TIMEOUT_MS });
  await page.waitForFunction(() => window.__INHAGAME_LIFE_LOOP__ || document.getElementById("life-loop-session-notice"), null, { timeout: TIMEOUT_MS });
  await page.evaluate(async () => {
    window.__LIFE_IDLE__ = window.__LIFE_LOW__;
    const world = window.__INHAGAME_P0__; world.graphics.setPreference("very_low");
    window.__PLANTS__ = (await import("/src/life-loop/life-loop-places.js")).LIFE_NODES.filter(node => node.enabled && node.itemId === "material.plant_fiber");
    window.__GAPS__ = []; let last = null; world.app.on("frameend", () => { const now = performance.now(); if (last !== null) window.__GAPS__.push(now - last); last = now; });
  });
  return page.evaluate(() => Boolean(window.__INHAGAME_LIFE_LOOP__));
}
async function tab() { const page = await smoke.context.newPage(); smoke.watch(page); await page.goto(`${smoke.origin}/campus/?life=loop`, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }); return { page, writer: await ready(page) }; }
const ledger = page => page.evaluate(key => { const value = JSON.parse(localStorage.getItem(key) ?? "null"); return { bag: value?.bag ?? {}, receipts: value?.receipts.length ?? 0 }; }, KEY);
/** Puts the player within reach of the plant, standing still, in the window in front. */
async function standAt(page, plant) {
  await page.bringToFront();
  await page.evaluate(plant => { const { player } = window.__INHAGAME_P0__, p = player.getLocalPosition(), { position } = window.__PLANTS__[plant]; player.setLocalPosition(position.x + .7, p.y, position.z); }, plant);
  await page.waitForTimeout(1200); await page.locator("#application").focus();
}
const offered = page => page.waitForFunction(() => { const button = document.getElementById("context-action"); return !button.hidden && button.textContent.includes("섬유 채집"); }, null, { timeout: 30_000 });
const holding = page => page.waitForFunction(() => window.__INHAGAME_LIFE_LOOP__.status().holding?.progress > .1, null, { timeout: 15_000 });
/** The whole harvest: hold F until the ledger counts it. Ends on the very moment it does, with the key still down. */
async function harvest(page, plant) {
  await standAt(page, plant); await offered(page);
  const before = await ledger(page); await page.evaluate(() => { window.__GAPS__.length = 0; });
  await page.keyboard.down("f"); await holding(page);
  assert.deepEqual(await ledger(page), before, "nothing is given while it is held");
  await page.waitForFunction(([key, count]) => JSON.parse(localStorage.getItem(key) ?? "null")?.receipts.length === count, [KEY, before.receipts + 1], { timeout: 30_000, polling: 20 });
  return { before, after: await ledger(page), slowestFrameMs: await page.evaluate(() => Math.round(Math.max(...window.__GAPS__))) };
}

try {
  const first = await tab(), second = await tab();
  note("two windows", { first: first.writer, second: second.writer });
  assert.deepEqual([first.writer, second.writer], [true, false]);

  await standAt(second.page, 1);
  await second.page.keyboard.down("f"); await second.page.waitForTimeout(3500); await second.page.keyboard.up("f");
  assert.equal((await ledger(second.page)).receipts, 0, "the second window harvests nothing, however long F is held");
  note("F held in the second window gives nothing");

  const one = await harvest(first.page, 0);
  await first.page.close(); // at once, with the key still down
  note("harvested in the first window, which closed at once", one);
  assert.equal(one.after.receipts, 1); assert.ok(one.after.bag[FIBRE] > 0);
  assert.deepEqual(await ledger(second.page), one.after, "the second window finds it");

  await second.page.reload({ waitUntil: "domcontentloaded", timeout: TIMEOUT_MS });
  assert.equal(await ready(second.page), true, "after a reload the second window is the writer");
  const two = await harvest(second.page, 1); await second.page.keyboard.up("f");
  note("harvested in the second window after its reload", two);
  assert.deepEqual(two.after, { bag: { [FIBRE]: 2 * one.after.bag[FIBRE] }, receipts: 2 }, "both harvests are there");

  // Closed in the middle of a hold: that harvest never happened, and the two others stay.
  await standAt(second.page, 2); await offered(second.page);
  await second.page.keyboard.down("f"); await holding(second.page); await second.page.close();
  const third = await tab();
  note("closed in the middle of a hold", { writer: third.writer, ...await ledger(third.page) });
  assert.equal(third.writer, true); assert.deepEqual(await ledger(third.page), two.after, "neither lost nor given early");
  if (restore) {
    const page = third.page;
    await page.evaluate(() => addEventListener("pageshow", event => { window.__RESTORED__ = event.persisted; }, { once: true }));
    const cdp = await smoke.context.newCDPSession(page), refused = [];
    await cdp.send("Page.enable");
    cdp.on("Page.backForwardCacheNotUsed", event => refused.push(...event.notRestoredExplanations.map(e => e.reason)));
    await page.goto(smoke.origin + "/privacy.html", { timeout: TIMEOUT_MS });
    await page.evaluate(() => history.back());
    await page.waitForFunction(() => location.pathname === "/campus/" &&
      (window.__INHAGAME_LIFE_LOOP__ || document.getElementById("life-loop-session-notice")), null, { timeout: TIMEOUT_MS });
    const back = await page.evaluate(() => ({
      restored: window.__RESTORED__ === true, writer: !!window.__INHAGAME_LIFE_LOOP__,
      notice: document.getElementById("life-loop-session-notice")?.textContent ?? null
    }));
    note("back after the interrupted harvest", { ...back, refused: [...new Set(refused)] });
    assert.equal(back.writer, !back.restored);
    if (back.restored) assert.match(back.notice, /새로고침해 주세요/);
    assert.deepEqual(await ledger(page), two.after, "returning from history never adds a harvest");
  }
  assert.deepEqual(smoke.problems, []);
  result.status = "PASS"; console.log("life loop two tabs, real harvests: PASS");
} catch (error) { result.status = "FAIL"; result.error = String(error.stack ?? error); throw error; } finally {
  await writeFile(`${out}result.json`, `${JSON.stringify(result, null, 2)}\n`);
  await smoke.close();
}
