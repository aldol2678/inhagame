// Life loop, stage A (?life=loop): the first round in a real browser, with the keys and fingers people use.
//
//   node apps/world/tests/browser/life-loop-smoke.mjs phone     390x844 by touch: the round, broken off holds, other screens
//   node apps/world/tests/browser/life-loop-smoke.mjs pc        1280x720 by keyboard: the round, a smaller window
//   node apps/world/tests/browser/life-loop-smoke.mjs account   a synthetic account: the room's own door, and who asks the server
//
// The World is offline as in every smoke (harness.mjs) and shows its new graphics (?look=anime). Nobody is put
// anywhere: every way is walked. The test only turns the camera, as a hand on the mouse would: towards the next
// goal, or on the long ways between the yard and the dorm only to where the arrow of the chip points.
// LIFE_LOOP_UI=phone or hud does the same round in the new campus UI, which the public build shows (?campusUi=, ?campusWalk=1).
// Pictures and result.json go to test-results/life-loop/<name>/. LIFE_LOOP_SCALE=2 takes them at double density.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { startSmoke, TIMEOUT_MS } from "./harness.mjs";
import { installSyntheticHousingAuthority } from "./housing-synthetic-authority.mjs";

const name = process.argv[2] ?? "phone", mobile = name === "phone", signedIn = name === "account";
assert.ok(["phone", "pc", "account"].includes(name), "phone, pc or account");
const ui = process.env.LIFE_LOOP_UI ?? "";
assert.ok(["", "phone", "hud"].includes(ui), "LIFE_LOOP_UI is phone or hud");
const STEP_MS = 60_000; // software rendering draws a few pictures a second
const viewport = { phone: { width: 390, height: 844 }, pc: { width: 1280, height: 720 }, account: { width: 960, height: 600 } }[name];
const world = new URL("../../", import.meta.url), out = fileURLToPath(new URL(`../../test-results/life-loop/${name}${ui && `-${ui}`}/`, world));
await mkdir(out, { recursive: true });

const smoke = await startSmoke({ viewport, contextOptions: { deviceScaleFactor: Number(process.env.LIFE_LOOP_SCALE ?? 1), ...(mobile ? { hasTouch: true, isMobile: true } : {}) } });
const result = { name, viewport, steps: [] }, started = Date.now();
try {
  // The checkout holds a stand-in for the character. The public build replaces it with this file; so does this page.
  const duck = Buffer.from(await readFile(new URL("private-qa/induck-legacy-production-202610.glb.base64", world), "utf8"), "base64");
  await smoke.context.route("**/assets/induck-v3.glb*", route => route.fulfill({ status: 200, contentType: "model/gltf-binary", body: duck }));
  if (signedIn) await installSyntheticHousingAuthority(smoke.context);
  const page = await smoke.context.newPage(), fatal = smoke.watch(page), requests = [];
  page.on("request", request => requests.push(new URL(request.url())));
  const touch = mobile ? await smoke.context.newCDPSession(page) : null;
  const until = (what, test, arg, timeout = STEP_MS) => Promise.race([fatal, page.waitForFunction(test, arg, { timeout, polling: 50 }).catch(async error => { throw new Error(`${what}: ${error.message}\n${JSON.stringify(await info())}`); })]);

  // ---- the page ------------------------------------------------------------------------------------------
  async function open(how) {
    await how();
    await until("the World opens", () => window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true && window.__INHAGAME_LIFE_LOOP__, null, TIMEOUT_MS);
    await until("the new graphics", () => { const look = window.__INHAGAME_ANIME_CANAL__?.status(); if (/failed|not started|not prepared/.test(look?.stage)) throw new Error(look.stage); return look?.running === true; }, null, 180_000);
    await page.evaluate(() => {
      const { app, player, orbit } = window.__INHAGAME_P0__, walk = window.__WALK__ = { goal: null, arrow: false, distance: 0, frames: 0 }, arrow = document.querySelector(".life-chip-arrow");
      app.on("update", () => { walk.frames++; if (walk.arrow && !arrow.hidden) orbit.yaw -= Number(/-?[\d.]+/.exec(arrow.style.transform)[0]) * Math.PI / 180; if (!walk.goal) return; const p = player.getLocalPosition(), dx = walk.goal.x - p.x, dz = walk.goal.z - p.z; walk.distance = Math.hypot(dx, dz); orbit.yaw = -Math.atan2(dx, dz); });
    });
  }
  const info = () => page.evaluate(() => {
    const world = window.__INHAGAME_P0__, loop = window.__INHAGAME_LIFE_LOOP__; if (!loop) return null;
    const p = world.player.getLocalPosition(), text = id => { const node = document.getElementById(id); return node && !node.hidden ? node.textContent : null; };
    return { space: world.rooms.currentSpace, at: [p.x, p.z].map(value => +value.toFixed(1)), step: loop.status().step.id, bag: { ...loop.store.state.bag }, placed: loop.store.state.placements.length, receipts: loop.store.state.receipts.length, f: text("context-action"), chip: text("life-loop-chip"), panel: loop.panel.view };
  });
  const fibres = async () => (await info()).bag["material.plant_fiber"] ?? 0;
  /** Walking needs no sharp picture; every photograph is taken at full size. */
  const sharp = on => page.evaluate(async on => { if (window.__SHARP__ === on) return; window.__SHARP__ = on; const { app } = window.__INHAGAME_P0__, device = app.graphicsDevice, { frames } = window.__WALK__; window.__RATIO__ ??= device.maxPixelRatio; device.maxPixelRatio = on ? window.__RATIO__ : .3; app.resizeCanvas(); while (window.__WALK__.frames < frames + 3) await new Promise(done => setTimeout(done, 30)); }, on);
  async function photo(title) {
    await sharp(true);
    const file = `${String(result.steps.length + 1).padStart(2, "0")}-${title}.png`;
    await page.screenshot({ path: out + file });
    result.steps.push({ file, seconds: Math.round((Date.now() - started) / 1000), ...await info() });
    console.log(name, file, JSON.stringify(result.steps.at(-1)));
  }

  // ---- hands and feet ------------------------------------------------------------------------------------
  const middle = async selector => { const box = await page.locator(selector).first().boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height }; };
  let down = false;
  const fingers = async (type, ...points) => {
    if (type === "touchEnd" && !down) return; // no finger to lift
    down = type !== "touchEnd";
    await touch.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });
  };
  async function walking(on) {
    if (!mobile) return page.keyboard[on ? "down" : "up"]("w");
    if (!on) return fingers("touchEnd");
    const stick = await middle("#joystick");
    await fingers("touchStart", stick); await fingers("touchMove", { x: stick.x, y: stick.y - stick.height * .45 });
  }
  async function walkTo(x, z, near) {
    await sharp(false);
    await page.evaluate(goal => Object.assign(window.__WALK__, { goal, distance: Infinity }), { x, z });
    await walking(true);
    try { await until(`the way to ${x}, ${z}`, near => window.__WALK__.distance < near, near); } finally { await walking(false); await page.evaluate(() => { window.__WALK__.goal = null; }); }
    await page.waitForTimeout(300);
  }
  /** Walks with nothing but the arrow on the screen, until it goes out because the place itself is near and carries its name. */
  async function followArrow(what) {
    const from = await info(), at = Date.now();
    await sharp(false); await page.evaluate(() => { window.__WALK__.arrow = true; }); await page.waitForTimeout(400);
    await walking(true);
    try { await until(`the arrow leads ${what}`, () => document.querySelector(".life-chip-arrow").hidden, null, 120_000); } finally { await walking(false); await page.evaluate(() => { window.__WALK__.arrow = false; }); }
    const { at: to } = await info();
    (result.arrow ??= []).push({ what, from: from.at, to, straight: Math.round(Math.hypot(to[0] - from.at[0], to[1] - from.at[1])), seconds: Math.round((Date.now() - at) / 1000) });
    console.log(name, "arrow", JSON.stringify(result.arrow.at(-1)));
  }
  const openBag = async () => { await (mobile ? page.locator("#life-loop-chip").tap() : page.keyboard.press("b")); await until("the bag opens", () => window.__INHAGAME_LIFE_LOOP__.panel.view === "bag"); await page.waitForTimeout(500); };
  const closePanel = async () => { await (mobile ? page.locator("#life-loop-panel .profile-close").tap() : page.keyboard.press("Escape")); await page.waitForTimeout(300); };
  const press = () => mobile ? page.locator("#context-action").tap() : page.keyboard.press("f");
  const hold = async on => mobile ? fingers(on ? "touchStart" : "touchEnd", ...on ? [await middle("#context-action")] : []) : page.keyboard[on ? "down" : "up"]("f");
  const offered = text => until(`F offers ${text}`, text => { const button = document.getElementById("context-action"); return !button.hidden && button.textContent.includes(text); }, text);
  const holding = (share = 0) => until("the hold goes on", share => window.__INHAGAME_LIFE_LOOP__.status().holding?.progress > share, share);
  const look = yaw => page.evaluate(yaw => { window.__INHAGAME_P0__.orbit.yaw = yaw; }, yaw);
  const arrive = async space => { await until(`arriving in ${space}`, space => { const { rooms } = window.__INHAGAME_P0__; return rooms.currentSpace === space && !rooms.status().busy; }, space); await page.waitForTimeout(1100); };
  async function confirm() {
    await until("the main button is ready", () => { const button = document.querySelector("#life-loop-panel .life-confirm"); return button && !button.disabled; });
    await (mobile ? page.locator("#life-loop-panel .life-confirm").tap() : page.keyboard.press("f"));
  }
  async function gather(wanted, title = null) {
    await offered("섬유 채집");
    if (title) await photo(`${title}-near`); // sharp from here on, so that the next one is taken while holding
    await hold(true); await holding(.1);
    if (title) await photo(`${title}-hold`); // at once: a picture takes most of the time that is left
    // No finger lies quite still: it slides a little while it holds, further than what a browser takes for a scroll.
    if (mobile) { const { x, y } = await middle("#context-action"); for (const slid of [8, 16, 24]) await fingers("touchMove", { x: x + slid / 2, y: y - slid }); }
    await until("one more fibre", wanted => window.__INHAGAME_LIFE_LOOP__.store.state.bag["material.plant_fiber"] === wanted, wanted);
    if (title) await photo(`${title}-gain`);
    await page.waitForTimeout(400); await hold(false);
    assert.equal(await fibres(), wanted, "holding on gives nothing more");
  }

  // ---- other screens -------------------------------------------------------------------------------------
  const SCREENS = mobile ? [[320, 640], [390, 844], [844, 390], [768, 1024]] : [[1280, 720], [900, 480]];
  /** Every control can be touched in its middle, lies on the screen, and ours lie on nobody else's. */
  async function screens(state, ours, others) {
    for (const [width, height] of SCREENS) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(700);
      const found = await page.evaluate(([ours, others]) => {
        const box = selector => [...document.querySelectorAll(selector)].filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== "hidden").map(node => { const { left, top, right, bottom } = node.getBoundingClientRect(), at = document.elementFromPoint((left + right) / 2, (top + bottom) / 2); return { selector, left, top, right, bottom, reached: node.contains(at) || at?.contains(node), by: at?.id || at?.className || at?.tagName }; });
        return { ours: ours.flatMap(box), others: others.flatMap(box) };
      }, [ours, others]);
      const where = `${state} at ${width}x${height}`;
      for (const selector of ours) assert.ok(found.ours.some(box => box.selector === selector), `${where}: ${selector} is shown`);
      for (const one of found.ours) {
        assert.ok(one.left >= 0 && one.top >= 0 && one.right <= width && one.bottom <= height, `${where}: ${one.selector} is on the screen ${JSON.stringify(one)}`);
        if (!/note|chip/.test(one.selector)) assert.ok(one.reached, `${where}: ${one.selector} can be touched, not ${one.by}`);
        for (const other of [...found.others, ...found.ours.filter(entry => entry !== one)]) assert.ok(one.left >= other.right || one.right <= other.left || one.top >= other.bottom || one.bottom <= other.top, `${where}: ${one.selector} lies on ${other.selector} ${JSON.stringify([one, other])}`);
      }
      await photo(`${state}-${width}x${height}`);
    }
    await page.setViewportSize(viewport); await page.waitForTimeout(700);
  }
  const HUD = ["#joystick", "#run", "#jump", "#transport-action", "#minimap", ".location-chip", "#phone-toggle", "#hud-menu-toggle", ".social-cluster",
    "#nav-guidance", "#auto-move-hud", "#campus-exit", "#campus-cycle", "#campus-arrival", "#jeongseok-gate"];

  // Where a piece is put in the room. It lies ahead of whoever carries it, and before the door it may not lie. So
  // these walks end well before their goal: whoever passes it turns round and looks anywhere.
  const PLACE = [-1.5, 0, 1.6], OTHER_PLACE = [2.4, -1, 1.6];

  // ---- the round -----------------------------------------------------------------------------------------
  async function round() {
    await photo("enter");
    // The way to a place on the map has a bar of its own; the goal keeps clear of it.
    await page.evaluate(() => window.__INHAGAME_P0__.navigation.setDestination({ x: 0, z: 0 }));
    await until("the way is shown", () => !document.getElementById("nav-guidance").hidden);
    await screens("guided", ["#life-loop-chip"], HUD);
    if (ui) { // the library's card fills the rest of the slot: the goal waits until it is gone
      const card = shown => page.evaluate(shown => { document.getElementById("jeongseok-gate").hidden = !shown; return document.getElementById("life-loop-chip").getClientRects().length > 0; }, shown);
      assert.equal(await card(true), false, "the goal makes room for the library's card"); await photo("library");
      assert.equal(await card(false), true, "the goal is back");
    }
    await page.evaluate(() => window.__INHAGAME_P0__.navigation.clearDestination());
    await until("the way is gone", () => document.getElementById("nav-guidance").hidden);
    await walkTo(30.6, -81.3, .3); await gather(1, "gather");
    await walkTo(30.3, -74.2, .3); await gather(2);
    await walkTo(36.2, -76.7, .3);
    if (mobile) await brokenOff();
    await gather(3);
    await walkTo(41.9, -81.6, .3); await gather(4); await walkTo(46.7, -80.7, .3); await gather(5);
    // Around the notice board and back to the first plant, which has grown again by now or does so in front of us.
    await walkTo(38.5, -80.5, .6); await walkTo(31.2, -81.7, .3); await gather(6);
    await walkTo(34.2, -79, .5); await look(0);
    await offered("작업대"); await photo("workbench");
    await press(); await until("the workbench opens", () => window.__INHAGAME_LIFE_LOOP__.panel.view === "workbench");
    await until("the turning picture is there", () => document.querySelector(".life-preview").dataset.state === "model"); await page.waitForTimeout(1200); await photo("weave");
    // Its little app must leave the engine to the World: what arrives between two frames is built in the current app.
    assert.ok(await page.evaluate(async () => { const pc = await import("playcanvas"); await new Promise(done => setTimeout(done, 60)); return pc.Application.getApplication() === window.__INHAGAME_P0__.app; }), "the World stays the engine's current app");
    await screens("workbench", ["#life-loop-panel .life-confirm", "#life-loop-panel .profile-close"], []);
    for (const fabric of [1, 2, 3]) { await confirm(); await until(`fabric ${fabric}`, fabric => window.__INHAGAME_LIFE_LOOP__.store.state.bag["material.woven_fabric"] === fabric, fabric); }
    await page.locator(".life-recipe").nth(2)[mobile ? "tap" : "click"](); await page.waitForTimeout(700); await photo("cushion");
    await confirm(); await until("the cushion", () => window.__INHAGAME_LIFE_LOOP__.store.state.bag["furniture.crafted_fabric_cushion"] === 1); await page.waitForTimeout(500); await photo("made");

    // The third fabric goes to the community build, a rehearsal: one piece, chosen by hand, and the bar moves.
    await walkTo(35.2, -84, .6); await walkTo(38.5, -84.1, .4); await look(0); await offered("건설 게시판"); await press();
    await until("the notice board opens", () => window.__INHAGAME_LIFE_LOOP__.panel.view === "project"); await page.waitForTimeout(1200); await photo("board");
    await screens("board", ["#life-loop-panel .life-confirm", "#life-loop-panel .life-step", "#life-loop-panel .profile-close"], []);
    await confirm(); await until("the build has it", () => window.__INHAGAME_LIFE_LOOP__.store.state.project.received["material.woven_fabric"] === 9); await page.waitForTimeout(500); await photo("given");
    assert.deepEqual((await info()).bag, { "furniture.crafted_fabric_cushion": 1 }, "the cushion alone is left");
    await closePanel(); await openBag(); await photo("bag");
    if (mobile) {
      // The game's own guide walks to the dorm and ends where one comes out of it; the chip points the last metres.
      await confirm(); await page.waitForTimeout(2000); await photo("guide"); await sharp(false);
      await until("the guide arrives", () => { const p = window.__INHAGAME_P0__.player.getLocalPosition(); return Math.hypot(p.x - 24.5, p.z + 125.5) < 1.2; }, null, 180_000);
      await page.waitForTimeout(900);
    } else {
      // Or one goes by oneself. A house stands in between, and the arrow leads past its corner.
      await closePanel(); await photo("arrow"); await followArrow("from the board to the dorm");
    }
    await walkTo(21.2065, -132.2601, 1.5); await offered("제1생활관"); await photo("dorm");
    await press(); await arrive("ROOM_DORM1_LOBBY"); await photo("lobby");
    await walkTo(5.25, 4.9, .8); await offered("내 방 "); await press(); await arrive("ROOM_PERSONAL_BASIC"); await photo("room");
    await offered("쿠션 놓기"); await press(); await walkTo(...PLACE); await look(0);
    await screens("placing", ["#context-action", ".life-place-buttons button:not([hidden])", ".life-place-note"], HUD);
    await (mobile ? page.locator(".life-place-buttons button").first().tap() : page.keyboard.press("r"));
    await offered("여기에 놓기"); await photo("place");
    await press(); await until("the cushion lies there", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 1); await page.waitForTimeout(500); await photo("placed");
    const placed = await page.evaluate(() => ({ piece: window.__INHAGAME_LIFE_LOOP__.store.state.placements[0], layer: window.__INHAGAME_LIFE_LOOP__.layer.status() }));
    assert.deepEqual([placed.piece.yaw, placed.layer], [45, { visible: true, pieces: 1, boxes: 1, ghost: false }]);
    await walkTo(0, -3.6, .5); await offered("나가기"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(0, -4.9, .5); await offered("나가기"); await press(); await arrive("campus"); await photo("back");
    const { milestones } = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.store.state), since = at => Math.round((at - milestones.startedAt) / 1000);
    result.secondsTo = { firstHarvest: since(milestones.firstHarvestAt), firstCushion: since(milestones.firstCushionAt), firstPlaced: since(milestones.firstPlacedAt) };
    assert.ok(result.secondsTo.firstPlaced < 15 * 60, "the first piece stands in the room within fifteen minutes");

    // The bag is empty now: what comes next is a plant, not the board, and the arrow leads back there past the same house.
    assert.match((await info()).chip, /섬유풀 \d+m모의 건설용 섬유 채집0\/4/);
    await followArrow("from the dorm to a plant");
    const plant = await page.evaluate(async () => { const { LIFE_NODES } = await import("/src/life-loop/life-loop-places.js"), { store } = window.__INHAGAME_LIFE_LOOP__, p = window.__INHAGAME_P0__.player.getLocalPosition(), far = node => Math.hypot(node.position.x - p.x, node.position.z - p.z); return LIFE_NODES.filter(node => node.kind === "FIBER_TUFT" && store.nodeReady(node.nodeId)).sort((a, b) => far(a) - far(b))[0].position; });
    await walkTo(plant.x, plant.z, .8); await gather(1);
    assert.match((await info()).chip, /모의 건설용 섬유 채집1\/4/);
    await openBag();
    await screens("goals", ["#life-loop-panel .life-confirm", "#life-loop-panel .profile-close"], []);
    await page.locator(".life-goals .life-recipe").nth(1)[mobile ? "tap" : "click"](); await page.waitForTimeout(500); await photo("goal-chosen"); await closePanel();
    assert.match((await info()).chip, /쿠션용 섬유 채집1\/4/);
    if (!mobile) await otherWindow();
    if (mobile) await open(() => page.reload({ waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }));
    if (mobile) assert.deepEqual(await page.evaluate(() => { const { state } = window.__INHAGAME_LIFE_LOOP__.store; return [state.placements.length, state.project.received["material.woven_fabric"], state.project.contributed, state.goal]; }), [1, 9, 1, "CUSHION"], "still there after a reload");
  }

  /** The active World owns the origin's rehearsal lock. Use a light page of the same origin
   * so that a second viewport's GPU work is not mistaken for save-race timing. */
  async function otherWindow() {
    const other = await smoke.context.newPage();
    await other.goto(`${smoke.origin}/src/life-loop/life-loop.css`);
    const readLedger = () => page.evaluate(async () => {
      const { LIFE_LOOP_STORAGE_KEY } = await import("/src/life-loop/life-loop-store.js");
      return localStorage.getItem(LIFE_LOOP_STORAGE_KEY);
    });
    const before = await readLedger();
    const denied = await other.evaluate(async () => {
      const { claimLifeLoopSession } = await import("/src/life-loop/life-loop-session.js"), session = await claimLifeLoopSession();
      if (session.ok) { session.release(); return { ok: true }; }
      return session;
    });
    assert.deepEqual(denied, { ok: false, code: "BUSY" }, "a second same-origin rehearsal cannot become a writer");
    await other.close(); // no storage event needed in the losing page
    assert.equal(await readLedger(), before, "the refused window wrote nothing, even if it closes");
    // The original world remains playable while the losing window leaves, and its next write persists.
    const changed = await page.evaluate(async () => {
      const { LIFE_NODES } = await import("/src/life-loop/life-loop-places.js"), { store } = window.__INHAGAME_LIFE_LOOP__;
      const node = LIFE_NODES.find(node => store.nodeReady(node.nodeId));
      if (!node) throw Error("need an available resource");
      return store.settleHarvest({ attemptId: crypto.randomUUID(), nodeId: node.nodeId });
    });
    assert.equal(changed.ok, true);
    const saved = await readLedger();
    await photo("other-window-denied");
    // Only after teardown of the first runtime may another page acquire and use the shared save.
    await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.stop());
    await page.waitForFunction(async () => {
      const { LIFE_LOOP_SESSION_LOCK } = await import("/src/life-loop/life-loop-session.js");
      return !(await navigator.locks.query()).held.some(lock => lock.name === LIFE_LOOP_SESSION_LOCK);
    });
    const next = await smoke.context.newPage();
    await next.goto(`${smoke.origin}/src/life-loop/life-loop.css`);
    try {
      const resumed = await next.evaluate(async key => {
        const { claimLifeLoopSession } = await import("/src/life-loop/life-loop-session.js");
        const { createLifeLoopStore, LIFE_LOOP_STORAGE_KEY } = await import("/src/life-loop/life-loop-store.js");
        const session = await claimLifeLoopSession();
        if (!session.ok) return session;
        const store = createLifeLoopStore({ storage: localStorage });
        try { return { ok: true, found: store.state.receipts.some(entry => entry.key === key), raw: localStorage.getItem(LIFE_LOOP_STORAGE_KEY) }; }
        finally { store.dispose(); session.release(); }
      }, changed.receipt.key);
      assert.deepEqual(resumed, { ok: true, found: true, raw: saved }, "new owner resumes exact prior save");
    } finally { await next.close(); }
  }

  /** Whatever ends a hold early gives nothing and leaves the plant; one whole hold then gives one. */
  async function brokenOff() {
    await offered("섬유 채집"); await sharp(false);
    const before = await info(), plant = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.gathering.near.node.nodeId), tried = {};
    const ways = {
      "letting go": () => hold(false),
      "the window loses the focus": () => page.evaluate(() => window.dispatchEvent(new Event("blur"))),
      "the page is hidden": () => page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; }),
      "the phone is turned": () => page.evaluate(() => window.dispatchEvent(new Event("orientationchange"))),
      "a second finger jumps": async () => fingers("touchStart", await middle("#context-action"), await middle("#jump")),
      "the view changes": () => page.evaluate(() => { const { orbit } = window.__INHAGAME_P0__; orbit.togglePerspective(); setTimeout(() => orbit.togglePerspective(), 900); }),
      "a window takes the input": () => page.evaluate(() => { window.__INHAGAME_LIFE_LOOP__.panel.open("bag"); })
    };
    for (const [way, happen] of Object.entries(ways)) {
      await offered("섬유 채집"); await hold(true); await holding(.15); await happen();
      await until(`${way} ends the hold`, () => window.__INHAGAME_LIFE_LOOP__.status().holding === null);
      // Longer than a whole hold with the finger still down, and as long again after it is lifted.
      await page.waitForTimeout(2300); await fingers("touchEnd"); await page.waitForTimeout(2300);
      await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.panel.close());
      const after = await info();
      assert.deepEqual([after.bag, after.receipts], [before.bag, before.receipts], way);
      assert.equal(await page.evaluate(id => window.__INHAGAME_LIFE_LOOP__.store.nodeReady(id), plant), true, `${way}: the plant is still there`);
      tried[way] = "nothing gained";
    }
    result.brokenOff = tried; console.log(name, "broken off", JSON.stringify(tried));
    await screens("yard", ["#context-action", "#life-loop-chip"], HUD);
  }

  /** It lies ahead of where somebody stood, so the way back to it is asked from the ledger. */
  async function toCushion() {
    const { x, z } = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.store.state.placements[0]);
    await walkTo(x, z, .85); await offered("쿠션 옮기기");
  }

  /** The same twenty seconds in the room twice: idle, then placing, moving and taking back. */
  async function account() {
    await page.evaluate(() => {
      const calls = window.__CALLS__ = [], note = (way, target) => calls.push({ at: performance.now(), call: `${way} ${String(target).replace(/^https?:\/\/[^/]+/, "").split("?")[0]}`, ours: /\/life-loop\//.test(new Error().stack) });
      const client = window.supabase.createClient(), rpc = client.rpc.bind(client), { fetch } = window, { open } = XMLHttpRequest.prototype, { sendBeacon } = Navigator.prototype;
      client.rpc = (name, args) => { note("rpc", name); return rpc(name, args); };
      window.fetch = (...args) => { note("fetch", args[0]?.url ?? args[0]); return fetch(...args); };
      XMLHttpRequest.prototype.open = function (...args) { note("xhr", args[1]); return open.apply(this, args); };
      Navigator.prototype.sendBeacon = function (...args) { note("beacon", args[0]); return sendBeacon.apply(this, args); };
      const housing = window.__HOUSING_SYNTHETIC__; housing.switchAccount(housing.owner);
    });
    await until("the account is known", () => window.__INHAGAME_P0__.personalRoom.available === true);
    // The ledger is filled as five harvests would; the harvests themselves are the business of the other two runs.
    await page.evaluate(() => { const { store } = window.__INHAGAME_LIFE_LOOP__, id = () => crypto.randomUUID(); for (let k = 1; k <= 4; k++) store.settleHarvest({ attemptId: id(), nodeId: `gathering.practice_yard.fiber_tuft_0${k}` }); for (const recipe of ["plant_fiber_fabric", "plant_fiber_fabric", "fabric_cushion"]) store.craft({ requestId: id(), recipeId: `recipe.${recipe}` }); });
    await walkTo(24.5, -125.5, 1.5); await walkTo(21.2065, -132.2601, 1.5); await offered("제1생활관"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(5.25, 4.9, .8); await offered("내 방 들어가기");
    assert.ok(!(await info()).f.includes("시험"), "somebody with a room uses their own door");
    await press(); await arrive("ROOM_PERSONAL_BASIC");
    assert.equal(await page.evaluate(() => window.__INHAGAME_P0__.rooms.status().metadata.visitRole), "owner");
    await walkTo(...PLACE); await look(0); await photo("own-room");
    const SPAN = 20_000, now = () => page.evaluate(() => performance.now()), idleFrom = await now();
    await page.waitForTimeout(SPAN); const busyFrom = await now();
    await offered("쿠션 놓기"); await press(); await offered("여기에 놓기"); await press(); await until("placed", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 1); await photo("own-placed");
    await toCushion(); await press(); await walkTo(...OTHER_PLACE); await offered("여기에 놓기"); await press(); await until("moved", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements[0].x > 0);
    await toCushion(); await press(); await page.waitForTimeout(300); await page.keyboard.press("x"); await until("taken back", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 0);
    await page.waitForTimeout(Math.max(0, SPAN - (await now() - busyFrom)));
    const calls = await page.evaluate(() => window.__CALLS__), end = await now(), count = (from, to) => { const all = {}; for (const { at, call } of calls) if (at >= from && at < to) all[call] = (all[call] ?? 0) + 1; return all; };
    result.calls = { idle: { ms: Math.round(busyFrom - idleFrom), ...count(idleFrom, busyFrom) }, busy: { ms: Math.round(end - busyFrom), ...count(busyFrom, end) }, fromLifeLoop: calls.filter(({ ours }) => ours) };
    console.log(name, JSON.stringify(result.calls));
    assert.deepEqual(result.calls.fromLifeLoop, [], "nothing of the trial asks anybody anything");
    // Two things differ anyway: sounds are fetched when they are first heard, and the World asks for the member
    // activity again with every picture it draws while it is refused, as the synthetic account refuses it.
    const { ms: _, ...busy } = result.calls.busy, more = Object.entries(busy).filter(([call, times]) => !/^fetch \/assets\/audio\/|touch_inhagame_member_activity_v1$/.test(call) && times > (result.calls.idle[call] ?? 0) + 1);
    assert.deepEqual(more, [], "an idle room asks the server just as often");
    // The World reads the room again every fifteen seconds of its own, slower clock: not always within these twenty.
    const before = count(0, busyFrom);
    assert.deepEqual(Object.keys(busy).filter(call => !(call in before) && !/^fetch \/assets\/audio\//.test(call)), [], "and for nothing it had not asked for before");
  }

  await open(() => page.goto(`${smoke.origin}/campus/?life=loop&look=anime&envTime=day&envWeather=clear${ui && `&campusUi=${ui}&campusWalk=1`}`, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }));
  if (!mobile) await page.mouse.click(viewport.width / 2, viewport.height * .42);
  const opened = requests.length;
  await (signedIn ? account() : round());
  result.writes = requests.slice(opened).filter(url => url.pathname.startsWith("/api/")).map(url => url.pathname);
  assert.deepEqual([...new Set(result.writes)].filter(path => /loadout|furniture|room|shop|inventory|wallet|fish|cook|guestbook/.test(path)), [], "no request to an interface that holds something of an account");
  assert.deepEqual(smoke.problems, [], "no error in the console, no request that failed");
  result.minutes = +((Date.now() - started) / 60_000).toFixed(1);
  console.log(`life loop smoke (${name}): PASS in ${result.minutes} min`, JSON.stringify(result.secondsTo ?? {}));
} finally {
  await writeFile(`${out}result.json`, JSON.stringify({ ...result, problems: smoke.problems }, null, 2));
  await smoke.close();
}
