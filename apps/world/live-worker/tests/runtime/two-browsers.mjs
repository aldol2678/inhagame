// Two real browsers, two synthetic accounts, the public campus build and the Worker in workerd.
//   npm ci && node tests/runtime/two-browsers.mjs [screenshot folder]
// Playwright comes from apps/world/tests/browser (npm ci there) or a global install. No real
// account, secret or outside request is involved. Takes about a minute.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { startLocalStack } from "../../tools/local-stack.mjs";

const { chromium } = createRequire(new URL("../../../tests/browser/package.json", import.meta.url))("playwright");
const shots = process.argv[2] ?? null;
const SESSION_KEY = "inhaworld-firebase-session-v1";
const stack = await startLocalStack({ site: true });
const browsers = [];
const check = (name) => console.log(`ok - ${name}`);

async function openCampus(nickname) {
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    ...(process.env.WORLD_SMOKE_EXECUTABLE ? { executablePath: process.env.WORLD_SMOKE_EXECUTABLE } : {})
  });
  browsers.push(browser);
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await context.route((url) => url.origin !== stack.origin, (route) => route.abort());
  const sessionId = randomUUID();
  if (nickname) {
    stack.accounts.set(sessionId, { userId: randomUUID(), nickname });
    await context.addInitScript(([key, id]) => { if (!sessionStorage.seeded) { localStorage.setItem(key, id); sessionStorage.seeded = 1; } }, [SESSION_KEY, sessionId]);
  }
  const page = await context.newPage();
  const errors = [], sockets = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("websocket", (ws) => sockets.push(ws.url()));
  await page.goto(`${stack.origin}/campus/?look=today`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.().loading?.finished === true, null, { timeout: 90_000 });
  page.setDefaultTimeout(10_000);
  const online = () => page.evaluate(() => { const s = window.__INHAGAME_P0__.online.status(); return { state: s.state, guest: s.guest, count: s.count, zone: s.placeZone, names: s.remotes.map((r) => r.displayName), avatars: s.avatars, hud: document.getElementById("online-status").textContent }; });
  return {
    nickname, sessionId, context, page, errors, sockets, online,
    async until(what, test, timeout = 15_000) {
      const end = Date.now() + timeout;
      for (;;) {
        const now = await online();
        if (test(now)) return now;
        if (Date.now() > end) throw new Error(`${nickname}: ${what}: ${JSON.stringify(now)}`);
        await page.waitForTimeout(100);
      }
    },
    // Through the real chat box, as a person would.
    async say(text) {
      if (!await page.locator("#chat-input").isVisible()) await page.locator("#chat-toggle").click();
      await page.locator("#chat-input").fill(text);
      await page.locator("#chat-input").press("Enter");
    },
    feed: () => page.locator("#chat-feed").evaluate((el) => el.textContent),
    hears: (text) => page.waitForFunction((t) => document.getElementById("chat-feed").textContent.includes(t), text, { timeout: 5000 }),
    move: (dx, dz) => page.evaluate(([x, z]) => { const p = window.__INHAGAME_P0__.player, at = p.getLocalPosition(); p.setLocalPosition(at.x + x, at.y, at.z + z); }, [dx, dz]),
    // What this browser draws for the other player, relative to that player's real position.
    remote: () => page.evaluate(() => { const [r] = window.__INHAGAME_P0__.online.miniMapRemotes(); return r?.pose ?? null; }),
    position: () => page.evaluate(() => { const p = window.__INHAGAME_P0__.player.getLocalPosition(); return { x: p.x, z: p.z }; }),
    shot: async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); }
  };
}

try {
  const [a, b] = await Promise.all([openCampus("가온"), openCampus("나래")]);
  const together = (seen) => (s) => s.state === "ONLINE" && s.avatars === 1 && s.names.join() === seen;
  await Promise.all([a.until("sees 나래", together("나래")), b.until("sees 가온", together("가온"))]);
  assert.equal((await a.online()).hud, "● ONLINE · 2명");
  check("two members see each other by profile nickname");

  // Side by side in front of the gate, so the picture shows both.
  await b.move(2, 2);
  await a.page.waitForTimeout(1800);
  const [drawn, real] = [await a.remote(), await b.position()];
  assert.ok(Math.hypot(drawn.x - real.x, drawn.z - real.z) < 0.3, JSON.stringify([drawn, real]));
  check("a move on one screen arrives on the other");

  await a.say("안녕하세요");
  await b.hears("안녕하세요");
  await b.say("반가워요");
  await a.hears("반가워요");
  assert.match(await a.feed(), /나래/);
  await Promise.all([a.shot("a-chat"), b.shot("b-chat")]);
  check("chat both ways through the chat box");

  const before = await a.feed();
  await b.say("시발");
  await b.move(12, 0); // 24 m
  await b.page.waitForTimeout(800);
  await b.say("멀리서 말하기");
  await a.page.waitForTimeout(800);
  assert.equal(await a.feed(), before);
  await b.move(-12, 0);
  check("a banned word and a message from 24 m away do not arrive");

  // 나래's browser is taken over by someone who edits the messages.
  await b.page.evaluate(() => {
    const { ws } = window.__INHAGAME_P0__.online.transport.room;
    const fake = { sid: "someone-else", sessionId: "someone-else", userId: "someone-else", displayName: "운영자", name: "운영자" };
    const { x, z } = window.__INHAGAME_P0__.player.getLocalPosition();
    ws.send(JSON.stringify({ t: "pres", ...fake, equipment: null }));
    ws.send(JSON.stringify({ t: "join", m: { v: 1, ...fake, placeZoneId: "AREA_MAIN_GATE", joinedAt: 1 } }));
    ws.send(JSON.stringify({ t: "act", ...fake, p: { v: 1, id: 900, type: "chat", ...fake, payload: { text: "공지입니다", x, y: 1, z, ...fake } } }));
  });
  await a.hears("공지입니다");
  assert.match(await a.feed(), /나래[^가-힣]*공지입니다/);
  assert.doesNotMatch(await a.feed(), /운영자/);
  assert.deepEqual((await a.online()).names, ["나래"]);
  // A made-up session id gets no room at all.
  const code = await b.page.evaluate((id) => new Promise((resolve) => {
    const ws = new WebSocket(`${location.origin.replace("http", "ws")}/api/world-live/zones/AREA_MAIN_GATE`, ["inhaworld-live-v1", `session.${id}`]);
    ws.onclose = (event) => resolve(event.code);
  }), randomUUID());
  assert.equal(code, 4401);
  check("a claimed name, user id or session id is ignored; an unknown login is refused");

  const gate = await b.position();
  await b.page.evaluate(() => window.__INHAGAME_P0__.player.setLocalPosition(26, 1.2, -45));
  await b.until("in the next zone", (s) => s.zone !== "AREA_MAIN_GATE" && s.state === "ONLINE" && s.avatars === 0);
  await a.until("나래 left", (s) => s.avatars === 0 && s.count === 1);
  await b.page.evaluate(({ x, z }) => window.__INHAGAME_P0__.player.setLocalPosition(x, 1.2, z), gate);
  await Promise.all([a.until("나래 is back", together("나래")), b.until("back", together("가온"))]);
  check("changing zone: gone from one room, back in the other");

  await b.context.setOffline(true);
  await b.until("notices", (s) => s.state !== "ONLINE");
  await a.until("나래 dropped", (s) => s.avatars === 0);
  await b.context.setOffline(false);
  await Promise.all([a.until("나래 reconnected", together("나래"), 25_000), b.until("reconnected", together("가온"), 25_000)]);
  await stack.setLive("1"); // The server restarts: every connection drops.
  await a.page.waitForTimeout(500);
  await Promise.all([a.until("after a server restart", together("나래"), 25_000), b.until("after a server restart", together("가온"), 25_000)]);
  await a.say("다시 왔어요");
  await b.hears("다시 왔어요");
  check("reconnects after losing the network and after a server restart, without duplicates");

  const opened = b.sockets.length;
  await b.page.evaluate((key) => { localStorage.removeItem(key); window.dispatchEvent(new Event("inhaworld-auth-changed")); }, SESSION_KEY);
  await b.until("is a guest", (s) => s.guest && s.avatars === 0);
  await a.until("나래 logged out", (s) => s.avatars === 0 && s.count === 1);
  await b.page.waitForTimeout(1500);
  assert.equal(b.sockets.length, opened);
  assert.equal(await b.page.evaluate(() => window.__INHAGAME_P0__.online.chat.submit("게스트 채팅").result), "signed_out");
  check("logout leaves at once; the guest opens no connection and cannot chat");
  await b.context.close();

  const guest = await openCampus(null);
  await guest.page.waitForTimeout(1500);
  assert.equal(guest.sockets.length, 0);
  assert.equal((await guest.online()).guest, true);
  assert.equal((await a.online()).count, 1);
  check("a visitor who never logged in is a guest from the start: no connection, not shown to members");

  await stack.setLive("0"); // Switched off by the operator.
  await a.until("goes offline", (s) => s.state === "OFFLINE", 40_000);
  for (const player of [a, guest]) {
    const start = await player.position();
    await player.page.locator("#application").focus().catch(() => {});
    if (await player.page.locator("#chat-input").isVisible()) await player.page.locator("#chat-input").press("Escape");
    await player.page.keyboard.down("KeyW");
    await player.page.waitForTimeout(1500);
    await player.page.keyboard.up("KeyW");
    const end = await player.position();
    assert.ok(Math.hypot(end.x - start.x, end.z - start.z) > 1, "still walks");
  }
  await a.shot("a-offline");
  check("switched off: members and guests keep walking around alone");

  assert.deepEqual([...a.errors, ...b.errors, ...guest.errors], []);
  check("no page errors");
} finally {
  await Promise.all(browsers.map((browser) => browser.close().catch(() => {})));
  await stack.stop();
}
