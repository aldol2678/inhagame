// The whole of life RPG 1–3 on the real campus. Run life-loop-rpg-smoke.mjs pc or phone.
import assert from "node:assert/strict";

const FRAME = "furniture.crafted_desk_frame", CUSHION = "furniture.crafted_fabric_cushion", FABRIC = "material.woven_fabric", FIBER = "material.plant_fiber";
const wood = { verb: "목재 벌목", item: "material.timber", x: 34.5, z: -83.5, name: "log", skill: "life.woodcutting", technique: "trial.woodcutting.clean_cut" };
const iron = { verb: "철물 채광", item: "material.iron_hardware", x: 26.5, z: -73.5, name: "ore", skill: "life.mining", technique: "trial.mining.strike" };
const TUFTS = [[30.6, -81.3], [30.3, -74.2], [36.2, -76.7], [41.9, -81.6]];

export async function playRpg(driver) {
  const { page, mobile, open, reload, result, info, until, photo, screens, walkTo, followArrow, press, hold, offered, look, arrive, openBag, closePanel, sharp, confirm, completeHarvest, gather } = driver;
  const click = async selector => { await page.locator(selector).first()[mobile ? "tap" : "click"](); await page.waitForTimeout(120); };
  const panel = name => until("panel " + name, name => window.__INHAGAME_LIFE_LOOP__.panel.view === name, name);
  const text = selector => page.locator(selector).first().textContent();
  const [first, second] = mobile ? [iron, wood] : [wood, iron], card = mobile ? "poi.main-hall" : "poi.inkyung-pond", daily = mobile ? "D3" : "D1";
  result.table = []; result.holds = []; result.regrow = [];

  /** The ledger in figures, to be read next to the balance sheet. No key and no time of a person is kept. */
  const ledger = () => page.evaluate(async () => {
    const { LIFE_SKILLS, skillPosition, freePoints, overallPosition } = await import("/src/life-loop/life-rpg-growth.js"), { questStatus } = await import("/src/life-loop/life-rpg-quests.js");
    const { state } = window.__INHAGAME_LIFE_LOOP__.store, { rpg } = state, frames = state.placements.filter(piece => piece.itemId === "furniture.crafted_desk_frame");
    return { xp: LIFE_SKILLS.map(({ skillId }) => rpg.xp[skillId]), levels: LIFE_SKILLS.map(({ skillId }) => skillPosition(skillId, rpg.xp[skillId]).level), points: LIFE_SKILLS.map(({ skillId }) => freePoints(rpg, skillId)),
      total: overallPosition(rpg.xp).xp, overall: overallPosition(rpg.xp).level, learned: [...rpg.learned], quests: [questStatus(state, "Q1"), questStatus(state, "Q2")], daily: rpg.daily.reportedAt ? "REPORTED" : rpg.daily.questId, tracking: rpg.tracking,
      framesHeld: state.bag["furniture.crafted_desk_frame"] ?? 0, framesPlaced: frames.map(piece => piece.id), cards: { ...state.postcardByPlacementId }, goal: state.goal, awaitingGoal: state.awaitingGoal };
  });
  async function row(title, xp) {
    const now = await ledger();
    result.table.push({ title, ...now });
    console.log("ledger", title, JSON.stringify([now.xp, now.total, now.overall, now.points]));
    if (xp) assert.deepEqual([now.xp, now.total], [xp, xp.reduce((sum, value) => sum + value, 0)], title);
    return now;
  }
  /**
   * How long each hold went on, in the time the World counts (at most a tenth of a second for a picture) and on the
   * wall. A slow software renderer stretches the second, never the first.
   */
  const watchHolds = () => page.evaluate(() => {
    const { app } = window.__INHAGAME_P0__, loop = window.__INHAGAME_LIFE_LOOP__, holds = window.__HOLDS__ = [];
    let now = null;
    app.on("update", dt => {
      const { holding } = loop.status();
      if (holding && !now) now = { node: holding.nodeId.split(".").at(-1), ruleMs: loop.store.nodeRule(holding.nodeId).holdMs, from: performance.now(), countedMs: 0, progress: 0 };
      if (holding) { now.countedMs += Math.min(dt * 1000, 100); now.progress = holding.progress; }
      else if (now) { const { from, ...rest } = now; holds.push({ ...rest, countedMs: Math.round(now.countedMs), wallMs: Math.round(performance.now() - from), progress: +now.progress.toFixed(2) }); now = null; }
    });
  });
  const collectHolds = async () => result.holds.push(...await page.evaluate(() => window.__HOLDS__));
  const settled = () => page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.store.state.receipts.length);

  // ---- places --------------------------------------------------------------------------------------------
  async function talk() { await offered("선배와 이야기"); await press(); await panel("senior"); await page.waitForTimeout(900); }
  async function bench() { await walkTo(34.2, -79, .42); await look(0); await offered("작업대"); await press(); await panel("workbench"); await page.waitForTimeout(400); }
  async function home() {
    await offered("제1생활관"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(5.25, 4.9, .8); await offered("내 방 "); await press(); await arrive("ROOM_PERSONAL_BASIC");
  }
  async function outside() {
    await walkTo(0, -3.6, .5); await offered("나가기"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(0, -4.9, .5); await offered("나가기"); await press(); await arrive("campus");
  }
  const atDesk = async () => { await walkTo(2.05, .8, .3); await look(-.15); await page.waitForTimeout(450); };
  async function resource(node, amount = 1) {
    if (Math.hypot((await info()).at[0] - node.x, (await info()).at[1] - node.z) > 1.1) await walkTo(node.x, node.z, 1);
    await until(node.name + " is ready", verb => { const button = document.getElementById("context-action"); return !button.hidden && !button.disabled && button.textContent.includes(verb); }, node.verb, 90_000);
    await page.evaluate(({ x, z }) => { const { player, orbit } = window.__INHAGAME_P0__, p = player.getLocalPosition(); orbit.yaw = -Math.atan2(x - p.x, z - p.z) + 1.15; orbit.pitch = .48; }, node);
    await page.waitForTimeout(250);
    const count = ((await info()).bag[node.item] ?? 0) + amount;
    await completeHarvest(node.item, count, node.name);
    result.regrow.push(await page.evaluate(name => {
      const { store } = window.__INHAGAME_LIFE_LOOP__, { receipt } = store.state.receipts.at(-1);
      return { name, regrowMs: store.nodeRegrowMs(receipt.nodeId), readyInMs: receipt.readyAt - Date.now() };
    }, node.name));
    await hold(true); await page.waitForTimeout(400); await hold(false);
    assert.equal((await info()).bag[node.item], count, "nothing more while it grows again");
  }
  async function fibres(from = 0, { shots = {} } = {}) {
    for (const [i, [x, z]] of TUFTS.entries()) {
      await walkTo(x, z, .32);
      await until("the tuft is ready", () => { const button = document.getElementById("context-action"); return !button.hidden && !button.disabled && button.textContent.includes("섬유 채집"); }, null, 90_000);
      await gather(from + i + 1, shots[i] ?? null);
    }
  }
  const make = async (item, wanted) => { await confirm(); await until("made " + item, ([item, wanted]) => window.__INHAGAME_LIFE_LOOP__.store.held(item) === wanted, [item, wanted]); };
  const tab = async id => { await click(`[data-focus="tab-${id}"]`); await page.waitForTimeout(250); };
  async function learn(skill, technique, title) {
    await openBag(); await tab("growth"); await click(`[data-skill="${skill}"]`);
    await photo(title + "-before");
    const before = await ledger();
    await click(`[data-focus="learn-${technique}"]`);
    await until("learned", id => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.learned.includes(id), technique);
    await page.waitForTimeout(700); await photo(title + "-after");
    const after = await ledger();
    assert.deepEqual([after.xp, after.points.reduce((a, b) => a + b)], [before.xp, before.points.reduce((a, b) => a + b) - 1], "a point is spent, no XP");
    await closePanel();
  }
  const PANEL = ["#life-loop-panel .life-confirm", "#life-loop-panel .profile-close"];

  // ---- 1. The errand is offered, put off, and accepted -----------------------------------------------------
  await watchHolds(); await photo("enter");
  if (mobile) { // whoever looks for it finds the way in the bag
    await openBag(); await tab("quests"); await photo("errands");
    await click('[data-focus="track-Q1"]'); await closePanel();
    await followArrow("from the gate to the senior");
  } else await walkTo(-10.75, -90.5, 1.5);
  await until("the senior is there", () => window.__INHAGAME_LIFE_LOOP__.status().senior.state === "READY");
  await photo("senior");
  assert.equal(await settled(), 0, "walking up to somebody begins nothing");
  await talk(); await photo("offer");
  await closePanel();
  assert.deepEqual([(await ledger()).quests, await settled()], [["OFFERED", "LOCKED"], 0], "put off: nothing accepted");
  await talk(); await screens("offer", [...PANEL, "#life-loop-panel .life-later"], []);
  await confirm();
  await until("accepted", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.quests.Q1.acceptedAt);
  await page.waitForTimeout(700); await photo("accepted");
  if (mobile) await closePanel(); else { await confirm(); await panel(null); }
  assert.equal((await ledger()).tracking, "Q1");
  await row("Q1 수락", [0, 0, 0, 0]);

  // ---- 2. First cushion ------------------------------------------------------------------------------------
  if (mobile) await walkTo(25, -88, 1); else await followArrow("from the senior to the first tuft");
  await fibres(0, { shots: { 3: "first-level" } });
  await row("섬유 4", [100, 0, 0, 0]);
  await bench();
  for (const n of [1, 2]) await make(FABRIC, n);
  await click('[data-focus="recipe.fabric_cushion"]'); await make(CUSHION, 1);
  await page.waitForTimeout(500); await photo("cushion");
  await row("직물 2 · 쿠션 1", [100, 0, 0, 100]);
  await followArrow("to the dorm"); await home();
  await offered("쿠션 놓기"); await press(); await walkTo(-1.5, 0, 1.6); await look(0); await offered("여기에 놓기"); await press();
  await until("the cushion lies there", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 1);
  await until("the errand asks for the player's own choice", () => /탁상 액자 만들기’ 고르기/.test(document.getElementById("life-loop-chip").textContent));
  await openBag(); await screens("bag", ["#life-loop-panel .profile-close", "#life-loop-panel .life-tab"], []);
  await click('[data-focus="goal-FRAME"]'); await closePanel();
  // Choosing a goal by hand leaves the errand as it is; following it again is a press of its own.
  if ((await ledger()).tracking !== "Q1") { await openBag(); await click('[data-focus="goal-Q1"]'); await closePanel(); }
  await outside();

  // ---- 3. First log and ore, a technique in between --------------------------------------------------------
  if (mobile) await walkTo(22.887, -107.345, .7); else await followArrow("to the log");
  await resource(first);
  await photo("first-tree-level");
  await learn(first.skill, first.technique, "learn");
  await resource(second);
  await row("목재 · 철물", [100, 100, 100, 100]);
  await bench(); await confirm(); await panel(null); await photo("frame-made");
  await row("첫 액자", [100, 100, 100, 180]);

  // ---- 4. The first picture stays at home ------------------------------------------------------------------
  await followArrow("the frame goes home"); await home(); await atDesk();
  await offered("탁상 액자 놓기"); await press();
  await offered("여기에 놓기"); await press(); await until("the frame stands there", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 2);
  const [frame] = (await ledger()).framesPlaced;
  result.firstFrame = { placement: await page.evaluate(id => window.__INHAGAME_LIFE_LOOP__.store.state.placements.find(piece => piece.id === id), frame), card };
  await offered("액자 · 엽서 보기"); await press(); await panel("room"); await click(`.life-room-list [data-placement="${frame}"]`);
  await click(`.life-gallery [data-postcard="${card}"]`);
  await until("the picture hangs", ([id, card]) => window.__INHAGAME_LIFE_LOOP__.store.state.postcardByPlacementId[id] === card, [frame, card]);
  assert.match(await text(".life-panel-status"), /첫 작품 완성/);
  await photo("exhibited");
  assert.deepEqual([(await ledger()).awaitingGoal, (await ledger()).tracking], [true, null], "the picture comes first, nothing pulls away from it");
  await click(".life-enjoy"); await page.locator(".life-exhibit canvas").waitFor(); await photo("enjoy");
  if (mobile) { // X does nothing here, the way back is the only button
    await click('[data-focus="back"]'); await closePanel();
    await openBag();
  } else { await page.keyboard.press("x"); assert.equal((await ledger()).framesPlaced.length, 1, "X takes nothing back while enjoying"); }
  await click('[data-focus="goal-Q1"]');
  if (mobile) await closePanel(); else await panel(null);
  assert.deepEqual([(await ledger()).tracking, (await ledger()).awaitingGoal], ["Q1", true]);
  await outside();
  await collectHolds(); await reload(); await watchHolds();
  const kept = await ledger();
  assert.deepEqual([kept.framesPlaced, kept.cards, kept.tracking, kept.quests[0]], [[frame], { [frame]: card }, "Q1", "READY"], "all of it after a reload");

  // ---- 5. Report the first errand, accept the second -------------------------------------------------------
  await followArrow("to the senior"); await talk(); await photo("report-first");
  await confirm(); await until("reported", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.quests.Q1.reportedAt);
  await page.waitForTimeout(700); await photo("first-stamp");
  await row("첫 보고", [100, 100, 100, 200]);
  assert.equal((await ledger()).quests[1], "OFFERED", "the next errand is a question of its own");
  await confirm(); await until("the second is accepted", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.quests.Q2.acceptedAt);
  await page.waitForTimeout(700); assert.match(await text(".life-confirm"), /액자 더 만들기/); await confirm(); await panel(null);
  assert.deepEqual([(await ledger()).goal, (await ledger()).tracking], ["FRAME", "Q2"]);

  // ---- 6. Second log with the technique, second frame ------------------------------------------------------
  await followArrow("back to the yard"); await resource(first); await photo("second-tree"); await resource(second);
  await bench(); await confirm(); await panel(null);
  await row("두 번째 벌목 · 채광 · 액자", [100, 120, 120, 280]);
  await until("the way leads to the gate", () => /정문 선배에게 액자 건네기/.test(document.getElementById("life-loop-chip").textContent));
  await followArrow("the frame to the senior"); await talk();
  await confirm(); await until("one more question", () => /1개를 건넬까요/.test(document.querySelector(".life-speech").textContent));
  await screens("handover", [...PANEL, "#life-loop-panel .life-later"], []);
  await photo("handover");
  await click('[data-focus="cancel"]');
  assert.deepEqual([(await ledger()).framesHeld, (await ledger()).xp[3]], [1, 280], "cancelled: nothing given");
  await confirm(); await page.waitForTimeout(150); await confirm();
  await until("handed over", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.quests.Q2.reportedAt);
  await page.waitForTimeout(700); await photo("neighbour-stamp");
  const given = await row("납품", [100, 120, 120, 300]);
  assert.deepEqual([given.framesHeld, given.framesPlaced, given.cards], [0, [frame], { [frame]: card }], "one frame given, the first work untouched");
  result.conserved = { held: given.framesHeld, inRoom: given.framesPlaced.length, given: 1, made: 2 };
  assert.equal(given.framesHeld + given.framesPlaced.length + 1, 2);
  // The same request once more, as a page that did not hear the answer would send it.
  result.retry = await page.evaluate(() => {
    const { store } = window.__INHAGAME_LIFE_LOOP__, before = JSON.stringify(store.state), { key } = store.state.receipts.at(-1), { acceptedAt } = store.state.rpg.quests.Q2;
    const again = store.reportQuest({ requestId: key.split(":").at(-1), questId: "Q2", acceptedAt }), anew = store.reportQuest({ requestId: crypto.randomUUID(), questId: "Q2", acceptedAt });
    return { again: [again.ok, again.replayed ?? null, again.code ?? null], anew: [anew.ok, anew.code ?? null], unchanged: JSON.stringify(store.state) === before };
  });
  assert.deepEqual([result.retry.unchanged, result.retry.anew], [true, [false, "ALREADY_REPORTED"]], JSON.stringify(result.retry));

  // ---- 7. Home once more: the first picture is where it was ------------------------------------------------
  await click(`[data-daily="${daily}"]`); await page.waitForTimeout(200); await screens("daily", [...PANEL, "#life-loop-panel .life-later"], []);
  await confirm(); await until("the request of the day", id => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.daily.questId === id, daily);
  await page.waitForTimeout(700); await photo("daily-accepted"); await confirm(); await panel(null);
  await fibresForToday();
  await followArrow("the request to the senior"); await talk(); await photo("daily-ready");
  await confirm(); await until("the request is reported", () => window.__INHAGAME_LIFE_LOOP__.store.state.rpg.daily.reportedAt);
  await page.waitForTimeout(700); await photo("daily-done");
  const done = await row("오늘의 부탁", mobile ? [200, 120, 120, 360] : [220, 120, 120, 300]);
  await closePanel();
  await openBag(); await tab("growth"); await screens("growth", ["#life-loop-panel .profile-close", "#life-loop-panel .life-tab"], []);
  await tab("quests"); await photo("errands-done"); await closePanel();
  await walkTo(3, -101, 1.4); await walkTo(24.5, -125.5, 1.5); await walkTo(21.2065, -132.2601, 1.5); await home(); await atDesk();
  await until("the first work stands there", ([id, card]) => { const entity = window.__INHAGAME_P0__.app.root.findByName("crafted_" + id); return entity?.enabled && entity.findByName("life-postcard")?.render.meshInstances[0].material.name === card; }, [frame, card]);
  await photo("first-work-stays");
  assert.deepEqual([done.framesPlaced, done.cards], [[frame], { [frame]: card }]);
  assert.deepEqual(await page.evaluate(id => window.__INHAGAME_LIFE_LOOP__.store.state.placements.find(piece => piece.id === id), frame), result.firstFrame.placement, "id, place and turn are the first ones");
  await collectHolds();
  for (const { node, ruleMs, countedMs } of result.holds.filter(({ progress }) => progress > .8)) assert.ok(Math.abs(countedMs - ruleMs) <= 200, `${node}: ${countedMs} of ${ruleMs}`);
  const ruleOf = name => result.holds.filter(({ node, progress }) => node.includes(name) && progress > .8).map(({ ruleMs }) => ruleMs);
  assert.deepEqual([ruleOf(mobile ? "ore" : "log"), ruleOf(mobile ? "log" : "ore")], [[1800, 1600], [1800, 1800]], "only the learned technique shortens a hold");

  async function fibresForToday() {
    await followArrow("to a tuft"); await fibres(0);
    if (!mobile) return;
    await bench(); await click('[data-focus="recipe.plant_fiber_fabric"]');
    for (const n of [1, 2]) await make(FABRIC, n);
    await closePanel();
  }
}
