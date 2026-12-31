// C03. Called at both practice nodes during a complete walk in the offline World.
// Only input and the camera change. Blur and visibility events simulate OS interruptions.
import assert from "node:assert/strict";

export async function interruptHarvest({ page, mobile, fingers, hold, holding, middle, until, offered, walking, info, sharp, result, verb }) {
  await sharp(false);
  await offered(verb);
  const node = await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.gathering.near.node);
  assert.equal(node.verb, verb);
  const before = await info();
  const counts = () => page.evaluate(({ itemId, nodeId }) => {
    const { store } = window.__INHAGAME_LIFE_LOOP__;
    return { held: store.held(itemId), readyAt: store.nodeReadyAt(nodeId), receipts: store.state.receipts.length };
  }, node);
  const initial = await counts();
  const checked = (result.interruptions ??= {})[verb] = {};
  const ways = {
    release: () => hold(false),
    blurEvent: () => page.evaluate(() => window.dispatchEvent(new Event("blur"))),
    visibilityEvent: () => page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      try { document.dispatchEvent(new Event("visibilitychange")); }
      finally { delete document.hidden; }
    }),
    ...(mobile ? {
      touchCancel: () => fingers("touchCancel"),
      secondFingerJump: async () => fingers("touchStart", await middle("#context-action"), await middle("#jump"))
    } : {
      perspectiveV: () => page.keyboard.press("v"),
      walk: () => walking(true)
    })
  };
  for (const [action, interrupt] of Object.entries(ways)) {
    await offered(verb);
    await hold(true); await holding(.1);
    try {
      await interrupt();
      await until(`${verb}: ${action} interrupted the hold`, () => !window.__INHAGAME_LIFE_LOOP__.status().holding);
    } finally {
      if (action === "walk") await walking(false);
      if (action === "perspectiveV") await page.keyboard.press("v");
      if (action !== "touchCancel" && action !== "release") await hold(false);
    }
    // A release or delayed click after cancellation must not start a new harvest.
    await page.waitForTimeout(node.holdMs + 200);
    assert.equal(await page.evaluate(() => window.__INHAGAME_LIFE_LOOP__.status().holding), null);
    const after = await counts();
    assert.deepEqual(after, initial, `${verb}: ${action} left the resource untouched`);
    assert.deepEqual((await info()).bag, before.bag);
    checked[action] = after;
  }
  // If the step took us out of reach, face the same resource again and walk back with W.
  if (!mobile) {
    const away = await page.evaluate(goal => {
      const { player, orbit } = window.__INHAGAME_P0__, p = player.getLocalPosition();
      orbit.yaw = -Math.atan2(goal.x - p.x, goal.z - p.z);
      return Math.hypot(goal.x - p.x, goal.z - p.z);
    }, node.position);
    if (away > node.reach) {
      await walking(true);
      try { await offered(verb); } finally { await walking(false); }
    }
  }
  await offered(verb);
  console.log("C03", verb, JSON.stringify(checked));
}
