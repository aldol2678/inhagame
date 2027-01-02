// Life loop, stage A (?life=loop): the first round in a real browser, with the keys and fingers people use.
//
//   node apps/world/tests/browser/life-loop-smoke.mjs pc frame      full life C round (optionally LIFE_LOOP_REPEAT=1)
//   node apps/world/tests/browser/life-loop-smoke.mjs phone frame   full life C round with the ore first
//   node apps/world/tests/browser/life-loop-smoke.mjs pc frame classic  both resources, original look
//   LIFE_LOOP_BEFORE=/path/to/old/apps/world node apps/world/tests/browser/life-loop-smoke.mjs pc frame
//   node apps/world/tests/browser/life-loop-smoke.mjs phone     390x844 by touch: the round, broken off holds, other screens
//   node apps/world/tests/browser/life-loop-smoke.mjs pc        1280x720 by keyboard: the round, a smaller window and the full mock build
//   LIFE_LOOP_BUILD=1 node apps/world/tests/browser/life-loop-smoke.mjs phone   finish the mock build also on touch
//   node apps/world/tests/browser/life-loop-smoke.mjs account   a synthetic account: the room's own door, and who asks the server
//
// The World is offline as in every smoke (harness.mjs) and shows its new graphics (?look=anime). Nobody is put
// anywhere: every way is walked. The test only turns the camera, as a hand on the mouse would: towards the next
// goal, or on the long ways between the yard and the dorm only to where the arrow of the chip points.
// LIFE_LOOP_UI=phone or hud does the same round in the new campus UI, which the public build shows (?campusUi=, ?campusWalk=1).
// Pictures and result.json go to test-results/life-loop/<name>/. LIFE_LOOP_SCALE=2 takes them at double density.
import { chromiumArgs, paceSoftwareRenderer } from "./life-loop-software.mjs";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { startSmoke, TIMEOUT_MS } from "./harness.mjs";
import { installSyntheticHousingAuthority } from "./housing-synthetic-authority.mjs";

const name = process.argv[2] ?? "phone", mobile = name === "phone", signedIn = name === "account";
assert.ok(["phone", "pc", "account"].includes(name), "phone, pc or account");
// The optional "frame" round shares the same controls, camera steering and offline World.
const rpg = process.argv[3]?.startsWith("rpg") ? process.argv[3] : null; // the rounds of life-loop-rpg-smoke.mjs
const frame = process.argv[3] === "frame", classic = frame && process.argv[4] === "classic";
const beforeWorld = frame && !classic ? process.env.LIFE_LOOP_BEFORE : undefined;
const ui = process.env.LIFE_LOOP_UI ?? "";
assert.ok(["", "phone", "hud"].includes(ui), "LIFE_LOOP_UI is phone or hud");
const STEP_MS = 60_000; // software rendering draws a few pictures a second
const viewport = { phone: { width: 390, height: 844 }, pc: { width: 1280, height: 720 }, account: { width: 960, height: 600 } }[name];
const world = new URL("../../", import.meta.url), out = fileURLToPath(new URL(`../../test-results/life-loop/${name}${beforeWorld ? "-before" : classic ? "-classic" : frame ? "-frame" : rpg ? `-${rpg}` : ""}${ui && `-${ui}`}/`, world));
await mkdir(out, { recursive: true });

const smoke = await startSmoke({ worldRoot: beforeWorld, chromiumArgs, viewport, contextOptions: { deviceScaleFactor: Number(process.env.LIFE_LOOP_SCALE ?? 1), ...(mobile ? { hasTouch: true, isMobile: true } : {}) } });
await paceSoftwareRenderer(smoke.context, smoke.origin);
const result = { name, viewport, steps: [] }, started = Date.now();
try {
  // The checkout holds a stand-in for the character. The public build replaces it with this file; so does this page.
  const duck = Buffer.from(await readFile(new URL("private-qa/induck-legacy-production-202610.glb.base64", world), "utf8"), "base64");
  await smoke.context.route("**/assets/induck-v3.glb*", route => route.fulfill({ status: 200, contentType: "model/gltf-binary", body: duck }));
  if (signedIn) await installSyntheticHousingAuthority(smoke.context);
  if (rpg === "rpg-account") await (await import("./life-loop-account-round.mjs")).connect(smoke.context);
  const page = await smoke.context.newPage(), fatal = smoke.watch(page), requests = [];
  page.on("request", request => requests.push(new URL(request.url())));
  const touch = mobile ? await smoke.context.newCDPSession(page) : null;
  const until = (what, test, arg, timeout = STEP_MS) => Promise.race([fatal, page.waitForFunction(test, arg, { timeout, polling: 50 }).catch(async error => { throw new Error(`${what}: ${error.message}\n${JSON.stringify(await info())}`); })]);

  // ---- the page ------------------------------------------------------------------------------------------
  async function open(how) {
    console.log(name, "Opening campus", new Date().toISOString());
    if (process.env.LIFE_LOOP_LOW && result.steps.length)
      (result.clocks ??= []).push(await page.evaluate(() => window.__WORLD_TIME_REQUEST_EVIDENCE__.snapshot()));
    await how();
    await until("the World opens", () => window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true && window.__INHAGAME_LIFE_LOOP__, null, TIMEOUT_MS);
    if (!classic) await until("the new graphics", () => { const look = window.__INHAGAME_ANIME_CANAL__?.status(); if (/failed|not started|not prepared/.test(look?.stage)) throw new Error(look.stage); return look?.running === true; }, null, Math.max(TIMEOUT_MS, 180_000));
    console.log(name, "Campus ready", new Date().toISOString());
    await page.evaluate(() => {
      const { app, player, orbit } = window.__INHAGAME_P0__, walk = window.__WALK__ = { goal: null, arrow: false, distance: 0, frames: 0 }, arrow = document.querySelector(".life-chip-arrow");
      walk.gaps = 0;
      new MutationObserver(() => {
        if (document.getElementById("follow-status").textContent.includes("화면이 잠시 멈춰서")) walk.gaps++;
      }).observe(document.getElementById("follow-status"), { childList: true });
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
  const sharp = on => page.evaluate(async on => { if (window.__SHARP__ === on || window.__LIFE_LOW__) return; window.__SHARP__ = on; const { app } = window.__INHAGAME_P0__, device = app.graphicsDevice, { frames } = window.__WALK__; window.__RATIO__ ??= device.maxPixelRatio; device.maxPixelRatio = on ? window.__RATIO__ : .3; app.resizeCanvas(); while (window.__WALK__.frames < frames + 3) await new Promise(done => setTimeout(done, 30)); }, on);
  // On slow runners select the frames to save. All gameplay and assertions still
  // run. Steps without a picture have a null file and cannot count as captures.
  const shots = process.env.LIFE_LOOP_SHOTS && new RegExp(process.env.LIFE_LOOP_SHOTS);
  async function photo(title) {
    if ((frame || rpg) && !beforeWorld && !mobile && title !== "failure") {
      const clear = await page.evaluate(() => {
        const hint = document.getElementById("pointer-lock-hint").getClientRects()[0];
        const action = document.getElementById("context-action").getClientRects()[0];
        if (!hint || !action) return null;
        return hint.left >= action.right || hint.right <= action.left || hint.top >= action.bottom || hint.bottom <= action.top;
      });
      if (clear !== null) {
        assert.ok(clear, title + ": mouse hint overlaps the interaction");
        (result.hintChecks ??= []).push(title);
      }
    }
    if (shots && !shots.test(title) && title !== "failure") {
      result.steps.push({ file: null, title, seconds: Math.round((Date.now() - started) / 1000), ...await info() });
      console.log(name, title, JSON.stringify(result.steps.at(-1)));
      return;
    }
    await sharp(true);
    if (process.env.LIFE_LOOP_LOW) await page.evaluate(() => new Promise(resolve => {
      const { app } = window.__INHAGAME_P0__;
      window.__LIFE_PHOTO__ = true;
      app.once("postrender", () => { window.__LIFE_PHOTO__ = false; requestAnimationFrame(() => resolve()); });
    }));
    const file = `${String(result.steps.length + 1).padStart(2, "0")}-${title}.png`;
    await page.screenshot({ path: out + file, timeout: TIMEOUT_MS });
    result.steps.push({ file, seconds: Math.round((Date.now() - started) / 1000), ...await info() });
    console.log(name, file, JSON.stringify(result.steps.at(-1)));
  }

  // ---- hands and feet ------------------------------------------------------------------------------------
  const middle = async selector => { const box = await page.locator(selector).first().boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height }; };
  let down = false;
  const fingers = async (type, ...points) => {
    if (type === "touchEnd" && !down) return; // no finger to lift
    down = type !== "touchEnd" && type !== "touchCancel";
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
    try { await until(`the way to ${x}, ${z}`, near => window.__WALK__.distance < near, near, Math.max(TIMEOUT_MS, STEP_MS)); } finally { await walking(false); await page.evaluate(() => { window.__WALK__.goal = null; }); }
    await page.waitForTimeout(300);
  }
  /** Walks with nothing but the arrow on the screen, until it goes out because the place itself is near and carries its name. */
  async function followArrow(what) {
    const from = await info(), at = Date.now();
    await sharp(false); await page.evaluate(() => { window.__WALK__.arrow = true; }); await page.waitForTimeout(400);
    // The browser may dispatch the stick release a frame past the edge of
    // the target. Check the arrow after release, before any interaction tap.
    const arrived = () => document.querySelector(".life-chip-arrow").hidden;
    let corrections = 0;
    try {
      for (;;) {
        await walking(true);
        try { await until(`the arrow leads ${what}`, arrived, null, Math.max(TIMEOUT_MS, 120_000)); }
        finally { await walking(false); }
        if (!mobile) break;
        await page.waitForTimeout(100);
        if (await page.evaluate(arrived)) break;
        assert.ok(++corrections <= 2, `could not stop at ${what}`);
      }
    } finally { await page.evaluate(() => { window.__WALK__.arrow = false; }); }
    const { at: to } = await info();
    (result.arrow ??= []).push({ what, from: from.at, to, corrections, straight: Math.round(Math.hypot(to[0] - from.at[0], to[1] - from.at[1])), seconds: Math.round((Date.now() - at) / 1000) });
    console.log(name, "arrow", JSON.stringify(result.arrow.at(-1)));
  }
  const openBag = async () => { await (mobile ? page.locator("#life-loop-chip").tap() : page.keyboard.press("b")); await until("the bag opens", () => window.__INHAGAME_LIFE_LOOP__.panel.view === "bag"); await page.waitForTimeout(500); };
  const closePanel = async () => { await (mobile ? page.locator("#life-loop-panel .profile-close").tap() : page.keyboard.press("Escape")); await page.waitForTimeout(300); };
  const press = () => mobile ? page.locator("#context-action").tap() : page.keyboard.press("f");
  const hold = async on => mobile ? fingers(on ? "touchStart" : "touchEnd", ...on ? [await middle("#context-action")] : []) : page.keyboard[on ? "down" : "up"]("f");
  const offered = text => until(`F offers ${text}`, text => { const button = document.getElementById("context-action"); return !button.hidden && button.textContent.includes(text); }, text);
  const holding = (share = 0) => until("the hold goes on", share => window.__INHAGAME_LIFE_LOOP__.status().holding?.progress > share, share);
  const look = yaw => page.evaluate(yaw => {
    const { orbit } = window.__INHAGAME_P0__;
    orbit.yaw = yaw;
    if (!orbit.firstPerson) orbit.pitch = .42;
  }, yaw);
  const arrive = async space => { await until(`arriving in ${space}`, space => { const { rooms } = window.__INHAGAME_P0__; return rooms.currentSpace === space && !rooms.status().busy; }, space); await page.waitForTimeout(1100); };
  async function confirm() {
    await until("the main button is ready", () => { const button = document.querySelector("#life-loop-panel .life-confirm"); return button && !button.disabled; });
    await (mobile ? page.locator("#life-loop-panel .life-confirm").tap() : page.keyboard.press("f"));
  }
  // A software render can take longer than the game's 1500ms timeout. Never
  // advance the clock or settle the attempt in the test. Only the explicit
  // frame-gap notification permits a second press, after checking the ledger.
  async function completeHarvest(item, wanted, title, slide = false) {
    const before = await info();
    const tool = { log: "Life_Logging_Axe", ore: "Life_Mining_Pickaxe" }[title];
    let photographed = false;
    for (let n = 0; ; n++) {
      const gaps = await page.evaluate(() => window.__WALK__.gaps);
      await hold(true);
      const started = await until("hold started", ([gaps, tool]) => {
        if (window.__WALK__.gaps !== gaps) return "interrupted";
        if (!(window.__INHAGAME_LIFE_LOOP__.status().holding?.progress > .1)) return false;
        if (!tool) return "started";
        const model = window.__INHAGAME_P0__.app.root.findByName(tool);
        return model?.enabled && model.render?.meshInstances.length ? tool : "no tool";
      }, [gaps, tool]);
      const model = await started.jsonValue();
      if (model !== "interrupted" && title && !photographed) {
        if (tool) { assert.equal(model, tool); (result.tools ??= []).push(tool); }
        await photo(title + "-hold");
        photographed = true;
      }
      if (slide && mobile) {
        const { x, y } = await middle("#context-action");
        for (const slid of [8, 16, 24]) await fingers("touchMove", { x: x + slid / 2, y: y - slid });
      }
      await until("one more " + item, ([item, wanted, gaps]) => window.__INHAGAME_LIFE_LOOP__.store.held(item) === wanted || window.__WALK__.gaps !== gaps, [item, wanted, gaps]);
      if (await page.evaluate(() => window.__WALK__.gaps) === gaps) break;
      await hold(false);
      const after = await info();
      assert.deepEqual(after.bag, before.bag);
      assert.equal(after.receipts, before.receipts);
      assert.ok(process.env.LIFE_LOOP_LOW && n < 2, "interrupted by a long frame");
      (result.frameGapRetries ??= []).push({ item, receipts: after.receipts });
      console.log("Long frame, releasing and pressing again", item);
    }
    const spilled = await page.evaluate(() => [...document.querySelectorAll(".life-gain:not([hidden])")].filter(node => {
      const { left, right } = node.getBoundingClientRect();
      return node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight || left < 0 || right > innerWidth;
    }).map(node => node.textContent));
    assert.deepEqual(spilled, [], "what was gained stays inside its own background and the screen");
    if (title) await photo(title + "-gain");
    await page.waitForTimeout(550); await hold(false);
    if (rpg !== "rpg-account") assert.equal((await info()).receipts, before.receipts + 1); // the account's are on the server
  }
  async function gather(wanted, title = null) {
    await offered("섬유 채집");
    if (title) await photo(`${title}-near`); // sharp from here on, so that the next one is taken while holding
    await completeHarvest("material.plant_fiber", wanted, title, true);
    assert.equal(await fibres(), wanted, "holding on gives nothing more");
    console.log(name, "gathered", wanted, new Date().toISOString());
  }

  // ---- other screens -------------------------------------------------------------------------------------
  const SCREENS = rpg ? mobile ? [[320, 568], [390, 844], [844, 390]] : [[1280, 720], [900, 480]] : mobile ? [[320, 640], [390, 844], [844, 390], [768, 1024]] : [[1280, 720], [900, 480]];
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
    "#pointer-lock-hint", "#nav-guidance", "#auto-move-hud", "#campus-exit", "#campus-cycle", "#campus-arrival", "#jeongseok-gate"];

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
    if (mobile) await open(() => page.reload({ waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }));
    if (mobile) assert.deepEqual(await page.evaluate(() => { const { state } = window.__INHAGAME_LIFE_LOOP__.store; return [state.placements.length, state.project.received["material.woven_fabric"], state.project.contributed, state.goal]; }), [1, 9, 1, "CUSHION"], "still there after a reload");
    if (!mobile || process.env.LIFE_LOOP_BUILD === "1") await finishBuild();
    if (!mobile) await otherWindow(); // tears down the active World
  }

  async function finishBuild() {
    const before = await info();
    assert.equal(await fibres(), 1);
    await openBag();
    await page.locator('[data-focus="goal-BUILD"]')[mobile ? "tap" : "click"]();
    await closePanel();
    // Six new fibres pay for three fabrics. The one from the goal test stays in the bag.
    // Walk north of the board on the way back, then wait for the second tuft to regrow.
    await walkTo(30.3, -74.2, .3); await gather(2);
    await walkTo(36.2, -76.7, .3); await gather(3);
    await walkTo(41.9, -81.6, .3); await gather(4);
    await walkTo(46.7, -80.7, .3); await gather(5);
    await walkTo(38.5, -80.5, .6); await walkTo(31.2, -81.7, .3); await gather(6);
    await walkTo(30.3, -74.2, .3); await gather(7);
    await walkTo(31.2, -80, .5); await walkTo(34.2, -79, .5); await look(0);
    await offered("작업대"); await press();
    await until("weaving for the build", () => window.__INHAGAME_LIFE_LOOP__.panel.view === "workbench");
    for (const n of [1, 2, 3]) {
      await confirm();
      await until("fabric for construction", n => window.__INHAGAME_LIFE_LOOP__.store.held("material.woven_fabric") === n, n);
    }
    await closePanel();
    await walkTo(35.2, -84, .6); await walkTo(38.5, -84.1, .4); await look(0);
    await offered("건설 게시판"); await press();
    const plus = page.locator('.life-give [data-focus="more"]');
    for (const n of [2, 3]) {
      await plus[mobile ? "tap" : "click"]();
      assert.equal(await page.locator(".life-give output").textContent(), n + "개");
    }
    await confirm();
    await until("the finished model lights up", () => window.__INHAGAME_P0__.app.root.findByName("model-finished")?.enabled);
    const { project, milestones, receipts } = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.store.state);
    assert.deepEqual([project.received["material.woven_fabric"], project.contributed], [12, 4]);
    assert.ok(project.finishedAt && project.finishedAt === milestones.projectFinishedAt);
    assert.equal(receipts.filter(entry => entry.receipt.projectFinished).length, 1);
    assert.equal(receipts.length, before.receipts + 6 + 3 + 1);
    assert.equal(await page.locator('.life-stages [data-state="done"]').count(), 3);
    assert.equal(await page.locator(".life-bar").getAttribute("aria-valuenow"), "100");
    assert.equal(await page.locator("#life-loop-panel .life-confirm").count(), 0);
    await photo("build-complete"); await closePanel();
    await until("the build goal is complete", () => window.__INHAGAME_LIFE_LOOP__.status().step.id === "DONE");
    const after = await info();
    assert.deepEqual(after.bag, before.bag);
    assert.equal(after.placed, 1);
    result.build = project;
    await photo("build-lit");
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
    await walkTo(34.5, -83.5, .94); await offered("목재 벌목");
    await completeHarvest("material.timber", 1);
    const receiptKey = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.store.state.receipts.at(-1).key);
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
      }, receiptKey);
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

  /** Signed in to a server without the life RPG: the trial of this device goes on, after one question to that server.
   *  The same forty-five seconds in the room twice: idle, then placing, moving and taking back. */
  async function account() {
    await page.evaluate(() => {
      const calls = window.__CALLS__ = [], note = (way, target) => calls.push({ at: performance.now(), call: `${way} ${String(target).replace(/^https?:\/\/[^/]+/, "").split("?")[0]}`, ours: /\/life-loop\//.test(new Error().stack) });
      const client = window.supabase.createClient(), rpc = client.rpc.bind(client), { fetch } = window, { open } = XMLHttpRequest.prototype, { sendBeacon } = Navigator.prototype;
      // The synthetic account refuses what it does not know without a code. The life RPG of an account is answered
      // as PostgREST answers it where the migration is missing (PGRST202, 404).
      client.rpc = (name, args) => { note("rpc", name); return name.includes("_world_life_rpg_") ? Promise.resolve({ data: null, error: { code: "PGRST202", message: `Could not find the function public.${name}` }, status: 404 }) : rpc(name, args); };
      window.fetch = (...args) => { note("fetch", args[0]?.url ?? args[0]); return fetch(...args); };
      XMLHttpRequest.prototype.open = function (...args) { note("xhr", args[1]); return open.apply(this, args); };
      Navigator.prototype.sendBeacon = function (...args) { note("beacon", args[0]); return sendBeacon.apply(this, args); };
      const housing = window.__HOUSING_SYNTHETIC__; housing.switchAccount(housing.owner);
    });
    await until("the account is known", () => window.__INHAGAME_P0__.personalRoom.available === true);
    await until("a server without the life RPG leaves the trial", () => { const { store } = window.__INHAGAME_LIFE_LOOP__; return store.closed && store.kept === "DEVICE"; });
    // The ledger is filled as four harvests would; the harvests themselves are the business of the other two runs.
    await page.evaluate(() => { const { store } = window.__INHAGAME_LIFE_LOOP__, id = () => crypto.randomUUID(); for (let k = 1; k <= 4; k++) store.settleHarvest({ attemptId: id(), nodeId: `gathering.practice_yard.fiber_tuft_0${k}` }); for (const recipe of ["plant_fiber_fabric", "plant_fiber_fabric", "fabric_cushion"]) store.craft({ requestId: id(), recipeId: `recipe.${recipe}` }); });
    await walkTo(24.5, -125.5, 1.5); await walkTo(21.2065, -132.2601, 1.5); await offered("제1생활관"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(5.25, 4.9, .8); await offered("내 방 들어가기");
    assert.ok(!(await info()).f.includes("시험"), "somebody with a room uses their own door");
    await press(); await arrive("ROOM_PERSONAL_BASIC");
    assert.equal(await page.evaluate(() => window.__INHAGAME_P0__.rooms.status().metadata.visitRole), "owner");
    await walkTo(...PLACE); await look(0); await photo("own-room");
    const SPAN = 45_000, now = () => page.evaluate(() => performance.now()), idleFrom = await now();
    await page.waitForTimeout(SPAN); const busyFrom = await now();
    await offered("쿠션 놓기"); await press(); await offered("여기에 놓기"); await press(); await until("placed", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 1); await photo("own-placed");
    await toCushion(); await press(); await walkTo(...OTHER_PLACE); await offered("여기에 놓기"); await press(); await until("moved", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements[0].x > 0);
    await toCushion(); await press(); await page.waitForTimeout(300); await page.keyboard.press("x"); await until("taken back", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === 0);
    await page.waitForTimeout(Math.max(0, SPAN - (await now() - busyFrom)));
    const calls = await page.evaluate(() => window.__CALLS__), end = await now();
    assert.ok(end - busyFrom < SPAN + 3000, "the work fits into the time it is compared with"); // about 30 s on a software renderer
    const count = (from, to) => { const all = {}; for (const { at, call } of calls) if (at >= from && at < to) all[call] = (all[call] ?? 0) + 1; return all; };
    result.calls = { idle: { ms: Math.round(busyFrom - idleFrom), ...count(idleFrom, busyFrom) }, busy: { ms: Math.round(end - busyFrom), ...count(busyFrom, end) }, fromLifeLoop: calls.filter(({ ours }) => ours) };
    console.log(name, JSON.stringify(result.calls));
    assert.deepEqual(result.calls.fromLifeLoop.map(({ call }) => call), ["rpc get_my_world_life_rpg_v1"], "the life RPG asks once whether the server keeps it, and nothing of the trial asks anybody anything");
    assert.ok(result.calls.fromLifeLoop[0].at < idleFrom, "and that was before anything was done");
    // Two things differ anyway: sounds are fetched when they are first heard, and the World asks for the member
    // activity again with every picture it draws while it is refused, as the synthetic account refuses it.
    const { ms: _, ...busy } = result.calls.busy, more = Object.entries(busy).filter(([call, times]) => !/^fetch \/assets\/audio\/|touch_inhagame_member_activity_v1$/.test(call) && times > (result.calls.idle[call] ?? 0) + 1);
    assert.deepEqual(more, [], "an idle room asks the server just as often");
    // The World reads the room again every fifteen seconds of its own, slower clock: not always within these forty-five.
    const before = count(0, busyFrom);
    assert.deepEqual(Object.keys(busy).filter(call => !(call in before) && !/^fetch \/assets\/audio\//.test(call)), [], "and for nothing it had not asked for before");

    // Switch the synthetic authority while a preview is active. Never forward
    // an old release or button event to the second account's room.
    await offered("쿠션 놓기"); await press();
    await until("an unconfirmed preview", () => window.__INHAGAME_LIFE_LOOP__.layer.status().ghost);
    const carry = await info();
    await page.evaluate(() => {
      const { other, switchAccount } = window.__HOUSING_SYNTHETIC__;
      window.__UNSUBSCRIBE_TEST__ = window.__INHAGAME_P0__.online.onIdentity(identity => {
        if (identity?.userId === other) window.__ACCOUNT_CHANGED__ = true;
      });
      switchAccount(other);
    });
    await until("the next account cannot inherit the preview", () => {
      const trial = window.__INHAGAME_LIFE_LOOP__;
      return window.__ACCOUNT_CHANGED__ && trial.store.closed && !trial.layer.status().ghost && !trial.status().placing && !trial.panel.view;
    });
    await page.evaluate(() => window.__UNSUBSCRIBE_TEST__());
    const switched = await info();
    assert.deepEqual([switched.bag, switched.placed, switched.receipts], [carry.bag, 0, carry.receipts]);
    result.identityChange = { previewCancelled: true, bagUnchanged: true, placed: switched.placed };
  }

  await open(() => page.goto(`${smoke.origin}/campus/?life=loop${classic ? "" : "&look=anime"}&envTime=day&envWeather=clear${ui && `&campusUi=${ui}&campusWalk=1`}`, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS }));
  if (!mobile) await page.mouse.click(viewport.width / 2, viewport.height * .42);
  const opened = requests.length;
  if (rpg) {
    const { playRpg } = await import({ rpg: "./life-loop-rpg-round.mjs", "rpg-edges": "./life-loop-rpg-edges.mjs", "rpg-account": "./life-loop-account-round.mjs" }[rpg]);
    try {
      await playRpg({ page, mobile, context: smoke.context, origin: smoke.origin, open, reload: () => open(() => page.reload({ waitUntil: "domcontentloaded", timeout: TIMEOUT_MS })), result, info, until, photo, screens, fingers, middle, walking, walkTo, followArrow,
        press, hold, holding, offered, look, arrive, openBag, closePanel, sharp, confirm, completeHarvest, gather });
    } catch (error) {
      await photo("failure").catch(() => {});
      throw error;
    }
  } else if (frame) {
    const { playFrames } = await import("./life-loop-frame-round.mjs");
    try {
      await playFrames({ page, mobile, classic, beforeWorld, open, result, info, until, photo, fingers, middle, walking, walkTo, followArrow,
        press, hold, holding, offered, look, arrive, openBag, closePanel, sharp, confirm, completeHarvest, gather, toCushion });
    } catch (error) {
      await photo("failure").catch(() => {});
      throw error;
    }
  } else await (signedIn ? account() : round());
  if (process.env.LIFE_LOOP_LOW) (result.clocks ??= []).push(await page.evaluate(() => window.__WORLD_TIME_REQUEST_EVIDENCE__.snapshot()));
  result.writes = requests.slice(opened).filter(url => url.pathname.startsWith("/api/")).map(url => url.pathname);
  // The World itself asks for the fishing of whoever is signed in.
  assert.deepEqual([...new Set(result.writes)].filter(path => !(rpg === "rpg-account" && path === "/api/world-fishing") && /loadout|furniture|room|shop|inventory|wallet|fish|cook|guestbook/.test(path)), [], "no request to an interface that holds something of an account");
  assert.deepEqual(smoke.problems, [], "no error in the console, no request that failed");
  result.minutes = +((Date.now() - started) / 60_000).toFixed(1);
  console.log(`life loop smoke (${name}): PASS in ${result.minutes} min`, JSON.stringify(result.secondsTo ?? {}));
} finally {
  await writeFile(`${out}result.json`, JSON.stringify({ ...result, problems: smoke.problems }, null, 2));
  await smoke.close();
}
