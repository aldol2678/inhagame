// The bundled Worker in workerd: entry checks, login, rooms and close codes.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { WebSocket } from "ws";
import { CloseCode, LIVE_PATH, LIVE_SUBPROTOCOL, sessionProtocols } from "../../../src/network/live-wire.js";
import { startLocalStack } from "../../tools/local-stack.mjs";
import { chat, pose } from "../support.mjs";

let stack;
before(async () => { stack = await startLocalStack(); });
after(() => stack?.stop());

const ZONE = "AREA_MAIN_HALL";
let users = 0;
function login(extra = {}) {
  const sessionId = randomUUID(), n = ++users;
  stack.accounts.set(sessionId, { userId: `user-${n}`, nickname: `플레이어${n}`, ...extra });
  return sessionId;
}

function open({ zone = ZONE, protocols = [LIVE_SUBPROTOCOL], origin = stack.origin, path = LIVE_PATH + zone } = {}) {
  const ws = new WebSocket(stack.origin.replace("http", "ws") + path, protocols, { origin });
  const client = { ws, inbox: [], code: null, status: null, waiters: [] };
  const wake = () => client.waiters.splice(0).forEach((fn) => fn());
  ws.on("message", (data) => { const text = String(data); client.inbox.push(text === "pong" ? text : JSON.parse(text)); wake(); });
  ws.on("close", (code) => { client.code = code; wake(); });
  ws.on("unexpected-response", (_request, response) => { client.status = response.statusCode; response.resume(); ws.terminate(); wake(); });
  ws.on("error", () => {});
  client.until = async (check, what = "message") => {
    const end = Date.now() + 5000;
    while (!check(client)) {
      if (Date.now() > end) throw new Error(`no ${what}: ${JSON.stringify(client.inbox)} ${client.code} ${client.status}`);
      await new Promise((resolve) => { client.waiters.push(resolve); setTimeout(resolve, 200); });
    }
    return client;
  };
  client.of = (type) => client.inbox.filter((m) => m.t === type);
  client.send = (message) => ws.send(typeof message === "string" ? message : JSON.stringify(message));
  return client;
}
const member = async (sessionId, zone = ZONE) => open({ zone, protocols: sessionProtocols(sessionId) }).until((c) => c.of("welcome").length, "welcome");
const refusal = async (options) => (await open(options).until((c) => c.code !== null || c.status !== null, "refusal"));

test("requests that are not a same-site WebSocket for this protocol never reach login", async () => {
  const before = stack.calls.length;
  const protocols = sessionProtocols(login());
  assert.equal((await fetch(stack.origin + LIVE_PATH + ZONE)).status, 426);
  assert.equal((await refusal({ protocols, origin: "https://other.test" })).status, 403);
  assert.equal((await refusal({ protocols, origin: null })).status, 403);
  assert.equal((await refusal({ protocols: ["something-else"] })).status, 400);
  assert.equal((await refusal({ protocols, path: LIVE_PATH + ZONE + "?session=x" })).status, 404);
  assert.equal((await refusal({ protocols, zone: "AREA_NOWHERE" })).code, CloseCode.UNKNOWN_ZONE);
  assert.equal((await refusal({})).code, CloseCode.UNAUTHENTICATED);
  assert.equal(stack.calls.length, before);
});

test("guests, unknown sessions, banned members and an unreachable login are refused", async () => {
  const code = async (sessionId) => (await refusal({ protocols: sessionProtocols(sessionId) })).code;
  assert.equal(await code(randomUUID()), CloseCode.UNAUTHENTICATED);
  assert.equal(await code(login({ guest: true })), CloseCode.UNAUTHENTICATED);
  assert.equal(await code(login({ banned: true })), CloseCode.NO_PROFILE);
  stack.state.apiDown = true;
  try { assert.equal(await code(login()), CloseCode.UNAVAILABLE); } finally { stack.state.apiDown = false; }
});

test("the session id is never echoed; members meet, move, chat and leave", async () => {
  const zone = "AREA_SPORTS", sa = login({ nickname: "가온" }), sb = login({ nickname: "나래" });
  const a = await member(sa, zone);
  assert.equal(a.ws.protocol, LIVE_SUBPROTOCOL);
  const b = await member(sb, zone);
  await a.until((c) => c.of("join").length);
  assert.equal(a.of("join")[0].m.displayName, "나래");
  a.send({ t: "pose", p: pose(1, 2, 3) });
  await b.until((c) => c.of("pose").length);
  b.send({ t: "pose", sid: "fake", p: pose(1, 2, 3) });
  b.send({ t: "act", sid: "fake", p: chat(1, "안녕 👋", 2, 3) });
  await a.until((c) => c.of("act").length);
  const sid = b.of("welcome")[0].self.sessionId;
  assert.deepEqual([a.of("pose")[0].sid, a.of("act")[0].sid, a.of("act")[0].p.payload.text], [sid, sid, "안녕 👋"]);
  a.send("ping");
  await a.until((c) => c.inbox.includes("pong"));
  b.ws.close();
  await a.until((c) => c.of("leave").length);
  assert.equal(a.of("leave")[0].sid, sid);
  assert.ok(![...a.inbox, ...b.inbox].some((m) => JSON.stringify(m).includes(sa) || JSON.stringify(m).includes(sb)));
  a.ws.close();
});

test("rooms are separate, and joining the next one soon does not ask the login service again", async () => {
  const sa = login(), sb = login();
  const a = await member(sa, "AREA_HITECH"), b = await member(sb, "AREA_LAWSCHOOL");
  assert.equal(b.of("welcome")[0].members.length, 0);
  a.ws.close();
  const before = stack.calls.length;
  const a2 = await member(sa, "AREA_LAWSCHOOL");
  assert.equal(a2.of("welcome")[0].members.length, 1);
  assert.equal(stack.calls.length, before);
  a2.ws.close(); b.ws.close();
});

test("blocks read at join hold in both directions", async () => {
  const zone = "AREA_DORM_EAST", sb = login(), sa = login({ blocked: [`user-${users}`] }), sc = login();
  const [a, b, c] = [await member(sa, zone), await member(sb, zone), await member(sc, zone)];
  for (const x of [a, b, c]) x.send({ t: "pose", p: pose(1) });
  for (const x of [a, b, c]) await x.until(() => x.of("pose").length === 2);
  a.send({ t: "act", p: chat(1, "하나") });
  b.send({ t: "act", p: chat(1, "둘") });
  await c.until((x) => x.of("act").length === 2);
  assert.equal(a.of("act").length + b.of("act").length, 0);
  for (const x of [a, b, c]) x.ws.close();
});

test("the switch turns everyone away, and back on", async () => {
  await stack.setLive("0");
  assert.equal((await refusal({ protocols: sessionProtocols(login()) })).code, CloseCode.DISABLED);
  await stack.setLive("1");
  (await member(login())).ws.close();
});
