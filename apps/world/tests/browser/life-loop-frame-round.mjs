// Full campus C01–C09. Run life-loop-smoke.mjs pc frame or phone frame.
// Optional "classic" fourth argument visits the two sites in the original look.
// Movement uses W / the touch stick. The shared driver steers the camera, never the player.
import assert from "node:assert/strict";
import { interruptHarvest } from "./life-loop-interruptions.mjs";

const FRAME = "furniture.crafted_desk_frame", CUSHION = "furniture.crafted_fabric_cushion";
const wood = { verb: "목재 벌목", item: "material.timber", x: 34.5, z: -83.5, name: "log" };
const iron = { verb: "철물 채광", item: "material.iron_hardware", x: 26.5, z: -73.5, name: "ore" };
const pond = "poi.inkyung-pond", hall = "poi.main-hall";
export async function playFrames(driver) {
  const { page, mobile, classic, beforeWorld, open, result, info, until, photo, walkTo, followArrow,
    press, hold, holding, offered, look, arrive, openBag, closePanel, sharp, confirm, completeHarvest, gather, toCushion } = driver;
  const click = selector => page.locator(selector)[mobile ? "tap" : "click"]();
  const control = (key, selector) => mobile ? click(selector) : page.keyboard.press(key);
  const pieces = () => page.evaluate(() => {
    const { store: { state }, layer } = window.__INHAGAME_LIFE_LOOP__;
    return { placements: state.placements, cards: state.postcardByPlacementId, bag: state.bag, count: layer.pictureCount, layer: layer.status() };
  });
  const placed = n => until("placed pieces", n => window.__INHAGAME_LIFE_LOOP__.store.state.placements.length === n, n);
  const panel = name => until("panel " + name, name => window.__INHAGAME_LIFE_LOOP__.panel.view === name, name);
  // The walk journal only records 'arrived' events. Check that desk changes
  // never produce one, and count photo metadata without reading any images.
  const observeVisits = () => page.evaluate(() => {
    window.__WALK__.arrivals = 0;
    window.__INHAGAME_P0__.navigation.onChange((_, event) => {
      if (event === "arrived") window.__WALK__.arrivals++;
    });
  });
  const checkVisits = async () => {
    const counts = await page.evaluate(async () => {
      const arrivals = window.__WALK__.arrivals;
      const name = "inha-world-phone-v1";
      if (!(await indexedDB.databases()).some(db => db.name === name)) return { arrivals, photos: 0 };
      const done = request => new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const db = await done(indexedDB.open(name));
      try { return { arrivals, photos: await done(db.transaction("records").objectStore("records").count()) }; }
      finally { db.close(); }
    });
    assert.deepEqual(counts, { arrivals: 0, photos: 0 });
    (result.journalAndAlbum ??= []).push(counts);
  };
  const atDesk = async () => { await walkTo(2.05, .8, .3); await look(-.15); await page.waitForTimeout(450); };
  async function enterRoom() {
    await offered("내 방 "); await press(); await arrive("ROOM_PERSONAL_BASIC");
  }
  async function home() {
    await offered("제1생활관"); await press(); await arrive("ROOM_DORM1_LOBBY");
    await walkTo(5.25, 4.9, .8); await enterRoom();
  }
  async function leaveRoom() {
    await walkTo(0, -3.6, .5); await offered("나가기"); await press(); await arrive("ROOM_DORM1_LOBBY");
    assert.equal((await pieces()).count, 0);
  }
  async function outside() {
    await leaveRoom(); await walkTo(0, -4.9, .5); await offered("나가기"); await press(); await arrive("campus");
  }
  async function bench() {
    if (!(await info()).f?.includes("작업대")) await walkTo(34.2, -79, .42);
    await look(0); await offered("작업대"); await press(); await panel("workbench");
  }
  async function resource(node, testCancel = false) {
    const { at } = await info();
    if (Math.hypot(at[0] - node.x, at[1] - node.z) > 1.18) await walkTo(node.x, node.z, 1.1);
    await offered(node.verb);
    if (testCancel) await interruptHarvest({ ...driver, verb: node.verb });
    if (process.env.LIFE_LOOP_CLOSE === "1") {
      // Walk through the normal interaction radius into the footprint itself.
      const { at } = await info();
      if (Math.hypot(at[0] - node.x, at[1] - node.z) > .32) await walkTo(node.x, node.z, .27);
      await offered(node.verb);
      const near = await page.evaluate(() => {
        const { view, gathering } = window.__INHAGAME_LIFE_LOOP__;
        const target = gathering.near.node;
        const p = window.__INHAGAME_P0__.player.getLocalPosition();
        const entity = view.root.findByName("Life_Node_" + target.nodeId.split(".").pop());
        const material = entity.findByName("full").render.meshInstances[0].material;
        return { distance: Math.hypot(p.x - target.position.x, p.z - target.position.z), opacity: material.opacity };
      });
      assert.ok(near.distance < .65 && near.opacity > 0 && near.opacity < 1, JSON.stringify(near));
      (result.closeUp ??= {})[node.name] = near;
    }
    // Rotate the chase camera to see the swing from the side and clear the
    // character's silhouette. This does not change where the player stands.
    await page.evaluate(({ x, z }) => {
      const { player, orbit } = window.__INHAGAME_P0__, p = player.getLocalPosition();
      orbit.yaw = -Math.atan2(x - p.x, z - p.z) + 1.15;
      orbit.pitch = .48;
    }, node);
    await page.waitForTimeout(250);
    await photo(node.name + "-near");
    const count = ((await info()).bag[node.item] ?? 0) + 1;
    await completeHarvest(node.item, count, node.name);
    const before = await info();
    await hold(true); await page.waitForTimeout(500); await hold(false);
    assert.equal((await info()).bag[node.item], count);
    assert.equal((await info()).receipts, before.receipts);
  }
  await photo("enter");
  if (classic) {
    await resource(wood); await resource(iron); return;
  }
  await followArrow("from the gate to the first tuft"); await photo("arrow-stopped");
  if (!beforeWorld) await offered("섬유 채집");
  for (const [i, [x,z]] of [[30.6,-81.3],[30.3,-74.2],[36.2,-76.7],[41.9,-81.6]].entries()) {
    await walkTo(x,z,.32); await gather(i + 1); if (i === 2) await photo("third");
  }
  await bench();
  for (const n of [1, 2]) {
    await confirm(); await until("cloth", n => window.__INHAGAME_LIFE_LOOP__.store.held("material.woven_fabric") === n, n);
  }
  await photo("woven");
  await click('[data-focus="recipe.fabric_cushion"]'); await confirm();
  await until("cushion", item => window.__INHAGAME_LIFE_LOOP__.store.held(item) === 1, CUSHION);
  await followArrow("to dorm"); await photo("dorm");
  if (beforeWorld) await walkTo(21.2065, -132.2601, 1.5);
  await home(); await photo("room");
  await offered("쿠션 놓기"); await press(); await walkTo(-1.5, 0, 1.6); await look(0);
  await offered("여기에 놓기"); await press(); await placed(1); await photo("placed");
  const ms = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.store.state.milestones);
  result.firstPlacedSeconds = Math.round((ms.firstPlacedAt - ms.startedAt) / 1000);
  await toCushion(); await press(); await walkTo(2.4, -1, 1.6); await offered("여기에 놓기"); await press();
  await until("moved", () => window.__INHAGAME_LIFE_LOOP__.store.state.placements[0].x > 0);
  await toCushion(); await press(); await page.waitForTimeout(500); await control("x", '[data-key="X"]');
  await placed(0); assert.equal((await info()).bag[CUSHION], 1);
  await until("back to bag", () => !document.getElementById("life-loop-chip").hidden);
  await openBag(); await photo("back");
  if (beforeWorld) return;
  await click('[data-focus="goal-FRAME"]'); await closePanel();
  await outside();
  const [first, last] = mobile ? [iron, wood] : [wood, iron];
  if (mobile) { await walkTo(22.887, -107.345, .7); }
  else await followArrow("return to the practice log");
  await resource(first, true);
  assert.match((await info()).chip, mobile ? /벌목/ : /채광/);
  await bench(); assert.ok(await page.locator(".life-confirm").isDisabled()); await photo("missing"); await closePanel();
  await resource(last, true);
  await bench(); await photo("recipe"); await closePanel();
  assert.equal((await info()).bag[FRAME], undefined);
  await bench(); await confirm(); await panel(null); await photo("crafted");
  assert.deepEqual((await info()).bag, { [CUSHION]: 1, [FRAME]: 1 });
  await followArrow("carry frame home"); await home();
  await observeVisits();

  const select = async selector => {
    await press(); await panel("room");
    await until("room menu releases the mouse", () => !document.pointerLockElement);
    const button = ".life-room-list " + selector;
    await click(button);
    await page.locator(button + '[aria-pressed="true"]').waitFor();
  };
  const selectFrame = () => select(`[data-item="${FRAME}"]`);
  const edit = async id => {
    await offered("액자 · 엽서 보기"); await select(`[data-placement="${id}"]`);
  };
  // The menu is updated synchronously. PlayCanvas replaces its print on the next
  // update, including when an unchanged placement is rebuilt on room entry.
  const displayed = (placementId, postcardId) => until("the desk shows " + (postcardId ?? "an empty frame"), ([placementId, postcardId]) => {
    const entity = window.__INHAGAME_P0__.app.root.findByName("crafted_" + placementId);
    const print = entity?.findByName("life-postcard");
    return entity?.enabled && (postcardId ? print?.render.meshInstances[0].material.name === postcardId : !print);
  }, [placementId, postcardId]);
  const paint = async id => {
    const selector = `.life-gallery [data-postcard="${id}"]`;
    const placementId = await page.locator('.life-room-list [data-placement][aria-pressed="true"]').getAttribute("data-placement");
    await click(selector);
    const active = page.locator(selector + '[aria-pressed="true"]');
    await active.waitFor();
    const preview = page.locator(".life-print canvas");
    await preview.waitFor();
    assert.equal(await preview.getAttribute("aria-label"), await active.textContent());
    await displayed(placementId, id);
  };
  const nextSlot = () => control("z", ".life-next-slot");
  const rotate = () => control("r", '.life-place-buttons [data-key="R"]');
  const cancel = async () => {
    await control("Escape", '.life-place-buttons [data-key="Esc"]');
    await until("ghost removed", () => !window.__INHAGAME_LIFE_LOOP__.layer.status().ghost);
  };
  const recover = async n => {
    await control("x", ".life-take-back"); await panel(null); await placed(n);
    await until("recovered model removed and bag ready", n => {
      const layer = window.__INHAGAME_LIFE_LOOP__.layer.status();
      return layer.pieces === n && !layer.ghost && !document.getElementById("life-loop-chip").hidden;
    }, n);
  };
  const confirmDesk = async n => {
    await offered("여기에 놓기"); await press(); await placed(n);
    await offered("액자 · 엽서 보기");
  };
  const inventory = async (title, total) => {
    const { placements, cards, bag, count, layer } = await pieces();
    const ids = placements.filter(p => p.itemId === FRAME).map(p => p.id);
    const held = bag[FRAME] ?? 0;
    assert.equal(ids.length + held, total, title);
    assert.equal(bag[CUSHION], 1, title);
    if (layer.visible) assert.equal(layer.pieces, ids.length, title);
    assert.ok(Object.keys(cards).every(id => ids.includes(id)), title);
    assert.ok(count <= 4); assert.equal(layer.boxes, 0);
    (result.inventory ??= []).push({ title, held, placed: ids.length, cards: Object.values(cards), textures: count });
  };
  await offered("가구 선택"); await selectFrame(); await confirm(); await offered("여기엔 놓을 수 없어요");
  await press(); await inventory("outside desk", 1); await photo("too-far"); await cancel();
  await atDesk(); await offered("가구 선택"); await selectFrame(); await confirm(); await offered("여기에 놓기"); await photo("desk-preview");
  await confirmDesk(1); await inventory("empty", 1);
  const saved = (await pieces()).placements[0], id = saved.id;
  await edit(id); await paint(pond);
  assert.match(await page.locator(".life-panel-status").textContent(), /첫 작품 완성/);
  await photo("pond-picker");
  await click(".life-enjoy");
  await page.locator(".life-exhibit canvas").waitFor();
  assert.equal(await page.locator(".life-exhibit figcaption").textContent(), "인경호");
  await photo("exhibit");
  await control("Escape", '[data-focus="back"]');
  await panel("room"); await closePanel();
  await until("first work waits for a choice", () => {
    const chip = document.querySelector("#life-loop-chip");
    return !chip.hidden && chip.textContent.includes("다음 목표") && chip.querySelector(".life-chip-arrow").hidden;
  });
  await photo("pond");
  if (!mobile) {
    // V is the World’s own eye-level camera. Look at the print without moving the player.
    await until("the camera is free", () => window.__INHAGAME_P0__.orbit.inputEnabled);
    await page.keyboard.press("v");
    await until("first person", () => {
      const { player, orbit } = window.__INHAGAME_P0__, eye = orbit.camera.getPosition(), p = player.getLocalPosition();
      return orbit.firstPerson && Math.hypot(eye.x - p.x, eye.z + p.z) < .01;
    });
    const turned = await page.evaluate(id => {
      const { orbit } = window.__INHAGAME_P0__, eye = orbit.camera.getPosition();
      const print = window.__INHAGAME_LIFE_LOOP__.layer.anchor(id, .177);
      orbit.yaw = -Math.atan2(print.x - eye.x, eye.z - print.z);
      orbit.pitch = Math.atan2(eye.y - print.y, Math.hypot(print.x - eye.x, eye.z - print.z));
      return window.__WALK__.frames;
    }, id);
    await until("looking at the print", n => window.__WALK__.frames >= n + 2, turned);
    await photo("pond-detail"); await page.keyboard.press("v");
    await until("return to chase camera", () => !window.__INHAGAME_P0__.orbit.firstPerson);
  }
  await inventory("pond", 1);
  await leaveRoom(); await walkTo(5.25,4.9,.8); await enterRoom(); await atDesk();
  await displayed(id, pond); await photo("reentry");
  assert.deepEqual((await pieces()).cards, { [id]: pond });
  await checkVisits();
  await open(() => page.reload({ waitUntil: "domcontentloaded", timeout: Number(process.env.WORLD_SMOKE_TIMEOUT_MS || 90_000) }));
  await observeVisits();
  await walkTo(24.5,-125.5,1.5); await walkTo(21.2065,-132.2601,1.5); await home(); await atDesk();
  assert.deepEqual((await pieces()).placements, [saved]);
  assert.deepEqual((await pieces()).cards, { [id]: pond });
  await displayed(id, pond); await photo("reload"); await edit(id);
  assert.ok(await page.locator(".life-panel-status").isHidden());
  await click(".life-enjoy"); await click('[data-focus="goal-FRAME"]'); await panel(null);
  await until("another frame only after choosing", () => window.__INHAGAME_LIFE_LOOP__.store.state.awaitingGoal === false);
  await edit(id); await paint(hall);
  assert.ok(await page.locator(".life-panel-status").isHidden());
  await photo("hall-picker");
  await confirm(); await offered("여기에 놓기"); await nextSlot(); await rotate(); await cancel();
  assert.deepEqual((await pieces()).placements, [saved]);
  await edit(id); await confirm(); await offered("여기에 놓기"); await nextSlot(); await rotate();
  await confirmDesk(1);
  const moved = (await pieces()).placements[0];
  assert.equal(moved.id, id); assert.notEqual(moved.yaw, saved.yaw); assert.notEqual(moved.x, saved.x);
  assert.deepEqual((await pieces()).cards, { [id]: hall });
  await displayed(id, hall); await photo("hall-moved"); await inventory("moved", 1);
  await edit(id); await click(".life-clear-postcard"); assert.deepEqual((await pieces()).cards, {});
  await displayed(id, null); await photo("blank");
  await paint("poi.main-gate"); await paint("poi.building-5");
  assert.deepEqual((await pieces()).cards, { [id]: "poi.building-5" });
  await photo("building5");
  const repeat = !mobile && process.env.LIFE_LOOP_REPEAT === "1";
  if (repeat) {
    await closePanel(); await outside();
    await followArrow("return to regenerated log");
    await resource(wood); await resource(iron);
    await bench(); await confirm(); await panel(null);
    await inventory("second craft", 2);
    await followArrow("second frame"); await home(); await atDesk(); await sharp(false);
    for (let i = 1; i <= 20; i++) {
      await offered("액자 · 엽서 보기"); await selectFrame(); await confirm(); await confirmDesk(2);
      await inventory("placed " + i, 2);
      const second = (await pieces()).placements.find(piece => piece.id !== id);
      await edit(second.id); await paint(pond);
      assert.deepEqual((await pieces()).cards, { [id]: "poi.building-5", [second.id]: pond });
      if (i === 1 || i === 20) await photo("pair-" + i);
      await recover(1);
      await displayed(id, "poi.building-5");
      await inventory("returned " + i, 2);
      assert.deepEqual((await pieces()).cards, { [id]: "poi.building-5" });
    }
    await edit(id);
  }
  await recover(0);
  await inventory("return", repeat ? 2 : 1); await openBag(); await photo("returned"); await closePanel();
  await checkVisits();
}
