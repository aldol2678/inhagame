// Chromium loses the next native click after a quick stick flick. Dispatch real
// touch sequences against the campus controller and both HUD slots. No WebGL,
// fake click, synthetic DOM events, stick recentering or retry on a missed tap.
// node tests/browser/joystick-flick-smoke.mjs [path to another apps/world]
import assert from "node:assert/strict";
import { startSmoke } from "./harness.mjs";

const smoke = await startSmoke({
  worldRoot: process.argv[2], viewport: { width: 390, height: 844 },
  contextOptions: { hasTouch: true, isMobile: true }
});
try {
  const page = await smoke.context.newPage();
  const url = smoke.origin + "/__stick__";
  await page.route(url, route => route.fulfill({ contentType: "text/html", body: `<!doctype html>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/styles.css">
    <div id="joystick"><div id="joystick-knob"></div></div>
    <button id="jump"></button><button id="run"></button>
    <button id="context-action" class="context-action"></button>
    <button id="transport-action" class="context-action transport-action"></button>` }));
  await page.goto(url);
  await page.evaluate(async () => {
    const { PlayerController } = await import("/src/player-controller.js");
    const { createContextActionController } = await import("/src/context-action.js");
    const controller = new PlayerController({
      getLocalPosition: () => ({ x: 0, y: 1.15, z: -98 }), setLocalPosition() {}, setLocalEulerAngles() {}
    });
    const hits = { F: 0, M: 0 };
    for (const [shortcut, name] of [["F", "context-action"], ["M", "transport-action"]]) {
      const slot = createContextActionController({ button: document.getElementById(name), shortcut });
      slot.set(name, { label: shortcut === "F" ? "선배와 이야기하기" : "자전거 타기", trigger: () => hits[shortcut]++ });
      slot.refresh();
    }
    window.stickTest = { hits, controller };
  });
  const cdp = await smoke.context.newCDPSession(page);
  const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const center = async selector => {
    const { x, y, width, height } = await page.locator(selector).boundingBox();
    return { x: x + width / 2, y: y + height / 2 };
  };
  const pad = await center("#joystick"), buttons = { F: await center("#context-action"), M: await center("#transport-action") };
  const observed = { F: [], M: [] };
  for (let n = 0; n < 30; n++) {
    const slot = n % 2 ? "M" : "F", { x, y } = buttons[slot];
    const before = await page.evaluate(() => window.stickTest.hits);
    await touch("touchStart", pad);
    await touch("touchMove", { x: pad.x, y: pad.y - 52 });
    assert.ok(await page.evaluate(() => window.stickTest.controller.touchVector.y < -.9));
    await touch("touchEnd");
    await page.waitForTimeout(300);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(60);
    const { hits, vector } = await page.evaluate(() => ({
      hits: window.stickTest.hits, vector: window.stickTest.controller.touchVector
    }));
    assert.deepEqual(vector, { x: 0, y: 0 });
    const other = slot === "F" ? "M" : "F";
    assert.equal(hits[other], before[other]);
    observed[slot].push(hits[slot] - before[slot]);
  }
  console.log("Native clicks per tap", JSON.stringify(observed));
  for (const hits of Object.values(observed)) assert.deepEqual(hits, Array(15).fill(1));
} finally {
  await smoke.close();
}
