// The public build's own online layer (built here, not the repository's older copy) with several
// players against the real room logic. Time is simulated; ids and names are synthetic.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, beforeEach, describe, mock, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CloseCode } from "../../src/network/live-wire.js";
import { createFakeNetwork, sessionIdOf } from "./support.mjs";

const scratch = mkdtempSync(join(tmpdir(), "inha-live-"));
const site = join(scratch, "site");
execFileSync(process.execPath, [fileURLToPath(new URL("../../scripts/build-cloudflare-live.mjs", import.meta.url)), site], { stdio: "pipe" });
after(() => rmSync(scratch, { recursive: true, force: true }));
const load = (path) => import(pathToFileURL(join(site, path)).href);
const { startWorldOnline } = await load("src/online/world-online.js");
const { PlaceZoneRegistry } = await load("src/place-zone-registry.js");
const { chatModeration } = await load("src/online/chat-moderation.js");

const FRAME = 16; // whole milliseconds: Date.now() never returns a fraction
const flush = () => new Promise((resolve) => setImmediate(resolve));
const HALL = { x: 26, z: -45 }, GATE = { x: 0, z: -98 };

describe("the public online layer", () => {
let world;
beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_800_000_000_000 });
  const accounts = new Map();
  const net = createFakeNetwork({ clock: { get t() { return Date.now(); } }, login: (id) => accounts.get(id)?.refuse ?? accounts.get(id) ?? CloseCode.UNAUTHENTICATED });
  // The API answers of the existing Worker, for the same synthetic accounts.
  mock.method(globalThis, "fetch", async (path, { headers }) => {
    const account = accounts.get(headers["X-Session-Id"]);
    if (!account) return new Response("{}", { status: 401 });
    return Response.json(path === "/api/auth/firebase/me" ? { guest: false, profileUserId: account.userId } : { profile: { nickname: account.displayName } });
  });
  world = { accounts, net, players: [] };
});
afterEach(() => { for (const player of world.players) player.online.stop(); mock.timers.reset(); mock.restoreAll(); });

function addPlayer(n, { at = HALL, search = "", account = { userId: `user-${n}`, displayName: `플레이어${n}` }, blocked = [], options = {} } = {}) {
  const storage = new Map(), listeners = new Map(), updates = new Set(), avatars = new Map(), hud = { dataset: {}, textContent: "" };
  const sessionId = sessionIdOf(n);
  if (account) { world.accounts.set(sessionId, account); storage.set("inhaworld-firebase-session-v1", sessionId); }
  const pos = { x: at.x, y: 1, z: at.z };
  const places = new PlaceZoneRegistry();
  places.update(pos);
  const windowTarget = {
    location: { href: "https://world.test/campus/" + search, search },
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    addEventListener: (type, fn) => (listeners.get(type) ?? listeners.set(type, new Set()).get(type)).add(fn),
    removeEventListener: (type, fn) => listeners.get(type)?.delete(fn)
  };
  globalThis.WebSocket = world.net.WebSocket;
  const online = startWorldOnline({
    app: { on: (_name, fn) => updates.add(fn), off: (_name, fn) => updates.delete(fn) },
    places, hudElement: hud, windowTarget, documentTarget: null,
    player: { getLocalPosition: () => ({ ...pos }), getLocalRotation: () => ({ x: 0, y: 0, z: 0, w: 1 }) },
    controller: { grounded: true, mounted: false, moving: false, velocityY: 0, walkSpeed: 7, keys: new Set(), touchVector: { x: 0, y: 0 } },
    createAvatar: (sample) => { avatars.set(sample.sessionId, sample); return { update: (s) => avatars.set(s.sessionId, s), destroy: () => avatars.delete(sample.sessionId) }; },
    moderation: { check: chatModeration.check, isBlocked: (id) => blocked.includes(id) }, ...options
  });
  const player = {
    online, pos, hud, blocked, sessionId, avatars, storage,
    names: () => [...avatars.values()].map((s) => s.displayName).sort(),
    heard: () => online.chat.feed.entries.filter((e) => !e.self).map((e) => `${e.name}: ${e.text}`),
    say: (text) => online.chat.submit(text).result,
    fire: (type, event = {}) => { for (const fn of [...listeners.get(type) ?? []]) fn(event); },
    frame: () => { places.update(pos); for (const fn of updates) fn(FRAME / 1000); }
  };
  world.players.push(player);
  return player;
}

async function run(ms) {
  await flush();
  for (let t = 0; t < ms; t += FRAME) {
    mock.timers.tick(FRAME);
    for (const player of world.players) player.frame();
    await flush();
  }
}

test("two members see each other and chat nearby, both ways", async () => {
  const a = addPlayer(1), b = addPlayer(2);
  await run(1000);
  assert.deepEqual([a.names(), b.names()], [["플레이어2"], ["플레이어1"]]);
  assert.equal(a.hud.textContent, "● ONLINE · 2명");
  assert.equal(a.say("안녕"), "sent");
  await run(100);
  assert.equal(b.say("반가워"), "sent");
  await run(100);
  assert.deepEqual([a.heard(), b.heard()], [["플레이어2: 반가워"], ["플레이어1: 안녕"]]);
  a.pos.x += 5;
  await run(1500);
  assert.ok(Math.abs([...b.avatars.values()][0].pose.x - a.pos.x) < 0.2);
  a.pos.x += 15;
  await run(1000);
  a.say("멀리서");
  await run(100);
  assert.equal(b.heard().length, 1);
});

test("a player alone sends no positions", async () => {
  const a = addPlayer(1);
  await run(1000);
  for (let i = 0; i < 10; i += 1) { a.pos.x += 1; await run(300); }
  assert.equal(a.online.transport.stats.posesSent, 0);
  addPlayer(2);
  await run(1500);
  assert.ok(a.online.transport.stats.posesSent > 0);
});

test("solo winter builds, late collaboration and no stale scene after switching", async () => {
  const a = addPlayer(1, { search: "?channel=winter" });
  await run(1200);
  const transport = a.online.transport, original = transport.winter;
  const send = async (client, op, args = {}) => {
    const link = client.online.transport;
    assert.ok(link.sendWinter(link.winter, { op, ...args }));
    await run(250);
  };
  assert.ok(transport.stats.posesSent > 0);
  await send(a, "pack");
  const [ball] = original.scene.objects;
  assert.equal(ball.holder, original.sid);
  await send(a, "roll");
  a.pos.x += 1;
  await run(1100);
  assert.ok(original.scene.objects[0].radius > ball.radius);
  await send(a, "drop");
  const b = addPlayer(2, { search: "?channel=winter" });
  await run(1000);
  const peer = b.online.transport.winter;
  assert.deepEqual(peer.scene.objects, original.scene.objects);
  await send(b, "pack");
  await send(b, "stack", { id: ball.id });
  await send(a, "decorate", { id: ball.id, style: "pine" });
  assert.deepEqual(peer.scene.objects, original.scene.objects);
  assert.equal(peer.scene.objects[0].style, "pine");
  a.online.switchChannel("normal");
  await run(1100);
  assert.equal(transport.winter, null);
  assert.equal(transport.sendWinter(original, { op: "pack" }), false);
  a.online.switchChannel("winter");
  await run(1100);
  assert.notEqual(transport.winter.sid, original.sid);
  assert.equal(transport.sendWinter(original, { op: "pack" }), false);
  assert.deepEqual(transport.winter.scene.objects, peer.scene.objects);
});

test("changing zone swaps rooms and clears the feed", async () => {
  const a = addPlayer(1), b = addPlayer(2);
  await run(1000);
  a.say("안녕");
  await run(100);
  Object.assign(b.pos, GATE);
  await run(1500);
  assert.deepEqual([a.names(), b.names(), b.heard()], [[], [], []]);
  assert.equal(b.online.status().placeZone, "AREA_MAIN_GATE");
  Object.assign(a.pos, GATE);
  await run(1500);
  assert.deepEqual([a.names(), b.names()], [["플레이어2"], ["플레이어1"]]);
  assert.equal(world.net.opened.filter((ws) => ws.readyState === 1).length, 2);
});

test("channel switch in place clears avatars, feed and old callbacks before the next welcome", async () => {
  const a = addPlayer(1), b = addPlayer(2), c = addPlayer(3, { search: "?channel=winter" });
  await run(1200);
  assert.deepEqual([a.names(), b.names(), c.names()], [["플레이어2"], ["플레이어1"], []]);
  assert.equal(a.say("일반"), "sent");
  await run(100);
  assert.deepEqual(b.heard(), ["플레이어1: 일반"]);
  assert.deepEqual(c.heard(), []);
  const old = b.online.transport.room.ws;
  assert.equal(b.online.switchChannel("summer"), false);
  assert.equal(b.online.switchChannel("winter"), true);
  assert.equal(b.online.switchChannel("winter"), false);
  assert.deepEqual([b.names(), b.heard(), b.online.miniMapRemotes()], [[], [], []]);
  assert.equal(b.say("아직"), "offline");
  old.onmessage({ data: JSON.stringify({ t: "join", m: { sessionId: "late" } }) });
  old.onclose({ code: CloseCode.DISABLED });
  await run(1500);
  assert.deepEqual([a.names(), b.names(), c.names()], [[], ["플레이어3"], ["플레이어2"]]);
  assert.equal(c.say("눈"), "sent");
  await run(150);
  assert.deepEqual([a.heard(), b.heard()], [[], ["플레이어3: 눈"]]);
  assert.equal(b.online.transport.denied, null);
  assert.equal(b.online.status().channel, "winter");
  assert.deepEqual(b.online.errors, []);
});

test("winter survives lost socket, border, page hide, auth refresh, pause and repeated switches", async () => {
  const a = addPlayer(1), b = addPlayer(2, { search: "?channel=winter" });
  // Auth is still pending, so not even a transient normal socket may open.
  a.online.switchChannel("winter");
  await run(1000);
  assert.equal(world.net.opened.length, 2);
  a.online.transport.room.ws.server.close(1006);
  await run(3500);
  assert.deepEqual(b.names(), ["플레이어1"]);
  Object.assign(a.pos, GATE);
  await run(800);
  assert.deepEqual(b.names(), []);
  a.fire("pagehide");
  a.fire("pageshow");
  await run(1000);
  assert.equal(a.online.status().placeZone, "AREA_MAIN_GATE");
  a.online.pauseCampus();
  assert.equal(a.online.transport.liveChannelCount, 0);
  a.online.resumeCampus();
  await run(500);
  assert.ok(world.net.opened.every(ws => ws.url.includes("/channels/winter/zones/")));
  Object.assign(a.pos, HALL);
  await run(100);
  for (let i = 0; i < 10; i++) a.online.switchChannel(i % 2 ? "winter" : "normal");
  await run(1600);
  assert.deepEqual([a.names(), b.names()], [["플레이어2"], ["플레이어1"]]);
  assert.equal(world.net.opened.filter(ws => ws.readyState === 1).length, 2);
  assert.equal(a.online.status().liveChannels, 1);
  assert.deepEqual(a.online.errors, []);
});

test("winter guests remain solo and a disconnect during a switch never rejoins the old channel", async () => {
  const a = addPlayer(1), b = addPlayer(2, { search: "?channel=winter" });
  const g = addPlayer(3, { account: null });
  await run(1000);
  g.online.switchChannel("winter");
  a.fire("offline");
  a.online.switchChannel("winter");
  await run(4000);
  assert.deepEqual([a.names(), b.names(), g.names()], [["플레이어2"], ["플레이어1"], []]);
  assert.equal(world.net.opened.filter(ws => ws.readyState === 1).length, 2);
  assert.equal(g.say("눈"), "signed_out");
  b.storage.delete("inhaworld-firebase-session-v1");
  b.fire("inhaworld-auth-changed");
  await run(1000);
  assert.deepEqual(a.names(), []);
  assert.equal(b.online.status().channel, "winter");
  assert.equal(b.online.isGuest, true);
});

test("a dropped or silent connection comes back without duplicates", async () => {
  const a = addPlayer(1), b = addPlayer(2);
  await run(1000);
  world.net.opened[0].server.close(1006);
  await run(3000);
  assert.deepEqual([a.names(), b.names()], [["플레이어2"], ["플레이어1"]]);
  world.net.silent = true;
  await run(60_000);
  assert.notEqual(a.hud.textContent, "● ONLINE · 2명");
  world.net.silent = false;
  await run(60_000);
  assert.deepEqual([a.names(), b.names()], [["플레이어2"], ["플레이어1"]]);
  assert.equal(a.hud.textContent, "● ONLINE · 2명");
});

test("server down: the player keeps playing, retries get rare, and it recovers", async () => {
  world.net.down = true;
  const a = addPlayer(1);
  await run(40_000);
  assert.equal(a.hud.textContent, "OFFLINE");
  assert.equal(a.say("안녕"), "offline");
  assert.deepEqual(a.online.errors, []);
  const tries = world.net.opened.length;
  await run(600_000);
  assert.ok(world.net.opened.length - tries <= 6, String(world.net.opened.length - tries));
  world.net.down = false;
  await run(400_000);
  assert.equal(a.hud.textContent, "● ONLINE · 1명");
});

test("logout leaves the room and becomes a guest; guests never open a connection", async () => {
  const a = addPlayer(1), b = addPlayer(2), guest = addPlayer(3, { account: null });
  await run(1000);
  assert.deepEqual([a.names(), guest.names()], [["플레이어2"], []]);
  assert.equal(guest.say("안녕"), "signed_out");
  assert.equal(world.net.opened.length, 2);
  b.storage.delete("inhaworld-firebase-session-v1");
  b.fire("inhaworld-auth-changed");
  await run(1000);
  assert.deepEqual([a.names(), b.names()], [[], []]);
  assert.equal(b.online.isGuest, true);
  assert.equal(b.say("안녕"), "signed_out");
  assert.equal(world.net.opened.length, 2);
});

test("a final refusal is not retried", async () => {
  const a = addPlayer(1, { account: { userId: "user-1", displayName: "플레이어1", refuse: CloseCode.DISABLED } });
  await run(700_000);
  assert.equal(world.net.opened.length, 1);
  assert.equal(a.online.transport.denied, "disabled");
  assert.equal(a.hud.textContent, "OFFLINE");
});

test("a second tab of the same account is not shown as a stranger, but others see one avatar", async () => {
  const account = { userId: "user-1", displayName: "플레이어1" };
  const a = addPlayer(1, { account }), a2 = addPlayer(4, { account }), b = addPlayer(2);
  await run(1500);
  assert.deepEqual([a.names(), a2.names(), b.names()], [["플레이어2"], ["플레이어2"], ["플레이어1"]]);
});

test("blocking someone stops their chat at the server at once and after a zone change", async () => {
  const a = addPlayer(1), b = addPlayer(2);
  await run(1000);
  a.blocked.push("user-2");
  a.online.chat.removeSender("user-2");
  await run(100);
  const received = () => world.net.opened.flatMap((ws) => ws.server?.sent ?? []).filter((m) => m.t === "act").length;
  b.say("들려?");
  a.say("나도");
  await run(100);
  assert.equal(received(), 0);
  for (const player of [a, b]) Object.assign(player.pos, GATE);
  await run(1500);
  b.say("여기는?");
  await run(100);
  assert.equal(received(), 0);
});
});
