// Life loop (?life=loop): two real windows of the World at once, closing them at once, and coming back with Back.
//
//   node apps/world/tests/browser/life-loop-windows-smoke.mjs
//
// Every window here is the whole World in a tab and a process of its own; life-loop-smoke.mjs asks with a light page.
// The first part is the loss that was found in stage A: a window that was busy while another one harvested and closed
// wrote its older ledger over the new one, and the harvest of the closed window was gone. With one writer per browser
// it cannot happen. Playwright switches the back/forward cache off; here it is on, as it is for people.
// Offline as in every smoke (harness.mjs). result.json goes to test-results/life-loop/windows/.
import { chromiumArgs, paceSoftwareRenderer } from "./life-loop-software.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { startSmoke, TIMEOUT_MS } from "./harness.mjs";

process.env.WORLD_SMOKE_DISABLE_WEBGPU ??= "1"; process.env.WORLD_SMOKE_BROWSER ??= "chromium";
const KEY = "inhagame.world.life-loop.local.v1", FIBRE = "material.plant_fiber";
const out = fileURLToPath(new URL("../../test-results/life-loop/windows/", import.meta.url));
await mkdir(out, { recursive: true });
const smoke = await startSmoke({ chromiumArgs, viewport: { width: 480, height: 320 }, ignoreDefaultArgs: ["--disable-back-forward-cache"] });
await paceSoftwareRenderer(smoke.context, smoke.origin);
const result = { steps: [] }, note = (what, details = {}) => { result.steps.push({ what, ...details }); console.log(what, JSON.stringify(details)); };
const url = `${smoke.origin}/campus/?life=loop`;

async function tab() { const page = await smoke.context.newPage(); smoke.watch(page); await page.addInitScript(() => { window.__SHOWS__ = []; addEventListener("pageshow", event => window.__SHOWS__.push(event.persisted)); }); return page; }
const finished = async page => {
  await page.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true, null, { timeout: TIMEOUT_MS });
  if (process.env.LIFE_LOOP_LOW) await page.evaluate(() => { window.__LIFE_IDLE__ = true; });
};
/** What the window has become: the writer, or a World that says why it is not. */
const role = async page => {
  await page.waitForFunction(() => window.__INHAGAME_LIFE_LOOP__ || document.getElementById("life-loop-session-notice"), null, { timeout: TIMEOUT_MS });
  return page.evaluate(() => ({ writer: Boolean(window.__INHAGAME_LIFE_LOOP__), notice: document.getElementById("life-loop-session-notice")?.textContent ?? null }));
};
const world = async page => { await page.goto(url, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }); await finished(page); return role(page); };
const ledger = page => page.evaluate(key => { const value = JSON.parse(localStorage.getItem(key) ?? "null"); return value && { bag: value.bag, receipts: value.receipts.length }; }, KEY);
/** Harvests one plant that is ready, after the window has been busy for a while with the ledger it knew before. */
const harvest = (page, busyMs = 0) => page.evaluate(busyMs => {
  const loop = window.__INHAGAME_LIFE_LOOP__; if (!loop) return "no writer";
  const nodes = window.__NODES__, before = loop.store.state.receipts.length;
  for (const end = performance.now() + busyMs; performance.now() < end;);
  const node = nodes.find(nodeId => loop.store.nodeReady(nodeId) && !(window.__OTHER__ ?? []).includes(nodeId)), done = loop.store.settleHarvest({ attemptId: crypto.randomUUID(), nodeId: node });
  return { node, ok: done.ok, code: done.code ?? null, before };
}, busyMs);
const plants = page => page.evaluate(async () => { const { LIFE_NODES } = await import("/src/life-loop/life-loop-places.js"); window.__NODES__ = LIFE_NODES.filter(node => node.enabled && node.itemId === "material.plant_fiber").map(node => node.nodeId); return window.__NODES__; });

try {
  // ---- one harvests and closes while the other is busy ----------------------------------------------------
  const first = await tab(), second = await tab();
  const roles = [await world(first), await world(second)];
  note("two windows", { first: roles[0], second: roles[1] });
  const nodes = await plants(first); await plants(second);
  await second.evaluate(node => { window.__OTHER__ = [node]; }, nodes[0]);
  const late = harvest(second, 2500); // reads the ledger, is busy, and only then writes
  await new Promise(done => setTimeout(done, 700));
  const early = await harvest(first);
  await first.close();
  note("harvests", { closedWindow: early, busyWindow: await late });
  await second.waitForTimeout(600);
  const kept = await ledger(second), harvested = [early, await late].filter(one => one.ok).length;
  note("the ledger afterwards", { ...kept, harvested });
  result.lost = harvested * 1 - kept.receipts;
  assert.equal(kept.receipts, harvested, "a harvest of the closed window is lost");
  assert.deepEqual(roles.map(one => one.writer), [true, false], "one writer");
  assert.match(roles[1].notice, /다른 탭에서/);

  // ---- the one that stays: a whole World without the rehearsal, and it does not take over by itself --------
  await second.waitForTimeout(1500);
  assert.equal(await second.evaluate(() => Boolean(window.__INHAGAME_LIFE_LOOP__)), false, "nobody takes over unasked");
  const start = second.locator("#main-gate-start"); if (await start.isVisible()) await start.click();
  await second.waitForFunction(() => window.__INHAGAME_P0__.controller.inputEnabled, null, { timeout: TIMEOUT_MS });
  note("the campus of the other window can be played");
  await second.reload({ waitUntil: "domcontentloaded" }); await finished(second);
  assert.deepEqual(await role(second), { writer: true, notice: null }, "after a reload it is the writer");
  assert.equal((await ledger(second)).receipts, 1);
  await plants(second);
  assert.equal((await harvest(second)).ok, true);
  assert.deepEqual(await ledger(second), { bag: { [FIBRE]: 2 * kept.bag[FIBRE] }, receipts: 2 }, "both harvests are there");
  note("taken over by a reload", await ledger(second));

  // ---- away and back ----------------------------------------------------------------------------------------
  const cdp = await smoke.context.newCDPSession(second), refused = [];
  await cdp.send("Page.enable"); cdp.on("Page.backForwardCacheNotUsed", event => refused.push(...event.notRestoredExplanations.map(one => one.reason)));
  const history = async () => { const { entries, currentIndex } = await cdp.send("Page.getNavigationHistory"); return entries[currentIndex]; };
  // While documents change places the session answers nobody for a moment, so every question is asked again.
  const ask = async expression => { const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (exceptionDetails) throw new Error(exceptionDetails.text); return result.value; };
  const go = async (method, params, there) => { await cdp.send(method, params); for (let i = 0; !await ask(`location.href.includes(${JSON.stringify(there)}) && document.readyState === "complete"`).catch(() => false); i++) { assert.ok(i < 600, there); await new Promise(done => setTimeout(done, 100)); } };
  const settled = async () => { for (let i = 0; i < 900; i++) { const now = await ask(`({ writer: Boolean(window.__INHAGAME_LIFE_LOOP__), notice: document.getElementById("life-loop-session-notice")?.textContent ?? null, shows: window.__SHOWS__, finished: window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true })`).catch(() => null); if (now?.finished && (now.writer || now.notice)) return now; await new Promise(done => setTimeout(done, 100)); } throw new Error("the World did not come back"); };
  for (const otherMeanwhile of [false, true]) {
    const entry = await history();
    await go("Page.navigate", { url: `${smoke.origin}/privacy.html` }, "/privacy.html");
    let other = null;
    if (otherMeanwhile) { other = await tab(); assert.equal((await world(other)).writer, true, "the window that is away holds nothing"); await plants(other); assert.equal((await harvest(other)).ok, true); }
    const before = JSON.parse(await ask(`localStorage.getItem(${JSON.stringify(KEY)})`)).receipts.length;
    await go("Page.navigateToHistoryEntry", { entryId: entry.id }, "life=loop");
    const back = await settled(), persisted = back.shows.at(-1) === true;
    note("back again", { otherMeanwhile, persisted, writer: back.writer, notice: back.notice, refused: [...new Set(refused.splice(0))] });
    if (otherMeanwhile || persisted) { assert.equal(back.writer, false, "never a second writer, and none that was revived"); assert.match(back.notice, persisted ? /새로고침해 주세요/ : /다른 탭에서/); }
    else assert.equal(back.writer, true, "a new visit is a new writer");
    assert.equal(JSON.parse(await ask(`localStorage.getItem(${JSON.stringify(KEY)})`)).receipts.length, before, "coming back changes nothing");
    if (other) { assert.equal((await role(other)).writer, true); await other.close(); }
    if (!back.writer) { await cdp.send("Page.reload"); await new Promise(done => setTimeout(done, 1500)); assert.equal((await settled()).writer, true, "a reload makes it the writer again"); }
  }
  await second.close();

  // ---- closed before it is ready, and two that open in the same moment -------------------------------------
  for (const wait of [0, 400, 2500]) { const hasty = await tab(); await hasty.goto(url, { waitUntil: "commit" }); await hasty.waitForTimeout(wait); await hasty.close(); }
  const pair = [await tab(), await tab()], both = await Promise.all(pair.map(world));
  note("two at the same moment, after three that were closed while loading", { both });
  assert.equal(both.filter(one => one.writer).length, 1, "exactly one of the two");
  assert.equal((await ledger(pair[0])).receipts, 3, "nothing of what was gathered is lost");
  assert.deepEqual(smoke.problems, []);
  result.status = "PASS";
  console.log("life loop windows: PASS");
} catch (error) { result.status = "FAIL"; result.error = String(error.stack ?? error); throw error; } finally {
  await writeFile(`${out}result.json`, `${JSON.stringify(result, null, 2)}\n`);
  await smoke.close();
}
