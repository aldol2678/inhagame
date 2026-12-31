// The bundled Worker in workerd: entry checks, login, rooms and close codes.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { WebSocket } from "ws";
import { CloseCode, LIVE_PATH, WINTER_LIVE_PATH, LIVE_SUBPROTOCOL, sessionProtocols } from "../../../src/network/live-wire.js";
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
  client.until = async (check, what = "message", timeout = 5000) => {
    const end = Date.now() + timeout;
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

test("same zone, independent channels: no cross joins, poses, chat, snapshots or leaves", async t => {
  const zone = "AREA_SPORTS";
  const connect = async (winter, session = login()) => {
    const c = open({ path: (winter ? WINTER_LIVE_PATH : LIVE_PATH) + zone, protocols: sessionProtocols(session) });
    t.after(() => c.ws.close());
    return c.until(x => x.of("welcome").length);
  };
  const a = await connect(false), b = await connect(true), c = await connect(false), d = await connect(true);
  for (const client of [a,b,c,d]) client.send({ t: "pose", p: pose(1) });
  for (const client of [a,b,c,d]) await client.until(x => x.of("pose").length);
  a.send({ t: "act", p: chat(1, "일반") });
  b.send({ t: "act", p: chat(1, "겨울") });
  for (const client of [c,d]) await client.until(x => x.of("act").length);
  const sid = x => x.of("welcome")[0].self.sessionId;
  const late = await connect(true);
  const snapshot = late.of("welcome")[0];
  assert.deepEqual(snapshot.members.map(m => m.sessionId).sort(), [sid(b),sid(d)].sort());
  assert.deepEqual(snapshot.poses.map(m => m.sid).sort(), [sid(b),sid(d)].sort());
  assert.equal(snapshot.self.placeZoneId, zone);
  late.ws.close();
  await b.until(x => x.of("leave").length);
  assert.deepEqual([a,b,c,d].map(x => x.of("pose").map(m => m.sid)), [[sid(c)], [sid(d)], [sid(a)], [sid(b)]]);
  assert.deepEqual([c,d].map(x => x.of("act").map(m => m.p.payload.text)), [["일반"], ["겨울"]]);
  assert.deepEqual(a.of("join").map(m => m.m.sessionId), [sid(c)]);
  assert.equal(a.of("leave").length, 0);
});

test("winter keeps origin, auth, query, channel and zone restrictions", async () => {
  const path = WINTER_LIVE_PATH + ZONE, protocols = sessionProtocols(login());
  assert.equal((await refusal({ path, protocols, origin: "https://other.test" })).status, 403);
  assert.equal((await refusal({ path, protocols: sessionProtocols(login({ guest: true })) })).code, CloseCode.UNAUTHENTICATED);
  assert.equal((await refusal({ path: path + "?channel=normal", protocols })).status, 404);
  assert.equal((await refusal({ path: path.replace("winter", "other"), protocols })).status, 404);
  assert.equal((await refusal({ path: WINTER_LIVE_PATH + "AREA_UNKNOWN", protocols })).code, CloseCode.UNKNOWN_ZONE);
});

test("the switch turns everyone away, and back on", async () => {
  await stack.setLive("0");
  assert.equal((await refusal({ protocols: sessionProtocols(login()) })).code, CloseCode.DISABLED);
  await stack.setLive("1");
  (await member(login())).ws.close();
});

test("a client changing channels gets a clean close frame from both rooms", async () => {
  const protocols = sessionProtocols(login());
  for (const prefix of [LIVE_PATH, WINTER_LIVE_PATH]) {
    const client = open({ protocols, path: prefix + "AREA_SPORTS" });
    try {
      await client.until((c) => c.of("welcome").length, "welcome");
      client.ws.close(1000, "");
      await client.until((c) => c.code !== null, "close acknowledgement");
      assert.equal(client.code, 1000);
    } finally {
      client.ws.terminate();
    }
  }
});

test("winter respects #529 while mounted, after dismount and on rejoin", async t => {
  const connect = async session => {
    const c = open({ path: WINTER_LIVE_PATH + "AREA_MAIN_GATE", protocols: sessionProtocols(session) });
    t.after(() => c.ws.close());
    return c.until(x => x.of("welcome").length);
  };
  const rider = await connect(login()), viewerId = login();
  const viewer = await connect(viewerId);
  const ride = { ...pose(1), anim: "fly", mount: "kart", mountExact: "car" };
  rider.send({ t: "pose", p: ride });
  await viewer.until(x => x.of("pose").length);
  assert.deepEqual(viewer.of("pose")[0].p, ride);
  assert.deepEqual((await connect(login())).of("welcome")[0].poses[0].p, ride);
  viewer.ws.close();
  await rider.until(x => x.of("leave").length);
  rider.send({ t: "pose", p: pose(2) });
  rider.send({ t: "pose", p: ride });
  // Wait for a subsequently relayed message before requesting the snapshot.
  const witness = await connect(login());
  witness.send({ t: "pose", p: pose(1) });
  await rider.until(x => x.of("pose").length);
  rider.send({ t: "act", p: chat(2, "산책") });
  await witness.until(x => x.of("act").some(m => m.p.payload.text === "산책"));
  const sid = rider.of("welcome")[0].self.sessionId;
  assert.deepEqual((await connect(viewerId)).of("welcome")[0].poses.find(x => x.sid === sid).p, pose(2));
});

test("winter sculptures are authoritative, shared, isolated, and released for a returning player", async t => {
  const zone = "AREA_CENTRAL_LAWN";
  const connect = async (session = login(), place = zone) => {
    const c = open({ path: WINTER_LIVE_PATH + place, protocols: sessionProtocols(session) });
    t.after(() => c.ws.close());
    c.items = () => c.of("winter").at(-1)?.objects;
    return c.until(x => x.items(), "winter snapshot");
  };
  const sa = login(), a = await connect(sa), b = await connect();
  const n = await member(login(), zone);
  t.after(() => n.ws.close());
  for (const c of [n, a, b]) c.send({ t: "pose", p: pose(1, 26, -45) });
  n.send({ t: "winter", op: "pack", winter: true });
  a.send({ t: "winter", op: "pack", radius: 10, id: "fake", holder: "fake" });
  for (const c of [a, b]) await c.until(x => x.items().length);
  assert.deepEqual(a.items(), b.items());
  const [{ id, radius, holder }] = b.items();
  assert.notEqual(id, "fake");
  assert.equal(radius, 0.13);
  assert.equal(holder, a.of("welcome")[0].self.sessionId);
  b.send({ t: "winter", op: "take", id });
  await b.until(x => x.of("winter-deny").length);
  a.ws.close();
  await b.until(x => !x.items()[0].holder);
  b.send({ t: "winter", op: "pack" });
  b.send({ t: "winter", op: "stack", id });
  await b.until(x => x.items()[0].kind === "snowman");
  const back = await connect(sa);
  assert.deepEqual(back.items(), b.items());
  back.send({ t: "pose", p: pose(1, 26, -45) });
  back.send({ t: "winter", op: "decorate", id, style: "pine" });
  await b.until(x => x.items()[0].style === "pine");
  assert.deepEqual((await connect()).items(), b.items());
  assert.deepEqual((await connect(login(), "AREA_DORM_SOUTH")).items(), []);
  assert.equal(n.of("winter").length + n.of("winter-deny").length, 0);
});

test("winter fight timer advances without client poses, late visitors watch, returning players consent again", async t => {
  const connect = async (session = login()) => {
    const c = open({ path: WINTER_LIVE_PATH + "AREA_BACK_GATE", protocols: sessionProtocols(session) });
    t.after(() => c.ws.close());
    c.game = () => c.of("match").at(-1);
    c.act = (op, extra = {}) => c.send({ t: "winter", op, ...extra });
    return c.until(x => x.of("winter").length, "snow");
  };
  const sb = login(), a = await connect(), b = await connect(sb);
  for (const c of [a, b]) c.act("join", { mode: "solo" });
  await a.until(c => c.game()?.players.length === 2);
  a.act("start");
  await b.until(c => c.game()?.phase === "playing", "server countdown");
  const visitor = await connect();
  await visitor.until(c => c.game()?.phase === "playing");
  visitor.act("throw");
  await visitor.until(c => c.of("winter-deny").length);
  a.act("throw");
  await b.until(c => c.game().players.some(p => p.score === 1));
  b.ws.close();
  await a.until(c => c.game().players.some(p => p.offlineUntil > 0));
  const returning = await connect(sb);
  await returning.until(c => c.game()?.players.some(p => p.offlineUntil > 0));
  returning.act("join", { mode: "solo" });
  await a.until(c => c.game().players.some(p => p.sid === returning.of("welcome")[0].self.sessionId));
  returning.act("leave");
  await a.until(c => c.game().phase === "result");
  assert.match(a.game().result, /승리/);
});

test("sled racers advance without campus poses, observe the same gates and resume a frozen run", async t => {
  const connect = async (session = login()) => {
    const c = open({ path: WINTER_LIVE_PATH + "AREA_HITECH", protocols: sessionProtocols(session) });
    t.after(() => c.ws.close());
    c.game = () => c.of("match").at(-1);
    c.act = (op, extra = {}) => c.send({ t: "winter", op, ...extra });
    await c.until(x => x.of("winter").length);
    c.sid = c.of("welcome")[0].self.sessionId;
    return c;
  };
  const sa = login(), a = await connect(sa), b = await connect();
  for (const c of [a, b]) c.act("join", { mode: "sled" });
  await a.until(c => c.game()?.players.length === 2);
  a.act("start");
  await a.until(c => c.game()?.phase === "playing");
  a.act("move", { x: -1, z: 0, finishMs: 1, checkpoint: 3 });
  await b.until(c => c.game()?.players.find(p => p.sid === a.sid)?.checkpoint === 1, "first gate");
  const spectator = await connect();
  await spectator.until(c => c.game()?.players.find(p => p.sid === a.sid)?.checkpoint === 1);
  assert.equal(spectator.game().players.find(p => p.sid === b.sid).checkpoint, 0);
  a.ws.close();
  await b.until(c => c.game().players.some(p => p.offlineUntil));
  const frozen = b.game().players.find(p => p.sid === a.sid);
  assert.equal(frozen.vz, 0);
  const again = await connect(sa);
  await again.until(c => c.game()?.players.some(p => p.offlineUntil));
  assert.equal(again.game().players.find(p => p.sid === a.sid).z, frozen.z);
  again.act("join", { mode: "sled" });
  await b.until(c => c.game().players.some(p => p.sid === again.sid && p.z > frozen.z));
  again.act("leave");
  b.act("leave");
  await spectator.until(c => c.game().phase === "idle");
});

test("festival changes waves on the server, keeps albums private and restores the zone reward", async t => {
  const connect = async (session = login(), zone = "AREA_AGORA_6_9") => {
    const c = open({ path: WINTER_LIVE_PATH + zone, protocols: sessionProtocols(session) });
    t.after(() => c.ws.close());
    c.album = () => c.of("album").at(-1);
    c.scene = () => c.of("festival").at(-1);
    c.act = (op, extra = {}) => c.send({ t: "winter", op, ...extra });
    return c.until(x => x.album(), "album");
  };
  const session = login(), a = await connect(session), tab = await connect(session), b = await connect();
  assert.equal(a.scene().giant, null);
  a.send({ t: "pose", p: pose(1) });
  a.act("pack");
  a.act("donate");
  await tab.until(c => c.album().donations === 1);
  await b.until(c => c.scene().giant?.count === 1);
  assert.equal(b.album().donations, 0);
  const first = b.scene().crystals;
  let seq = 1;
  function pickup(client, { id, x, z }) {
    client.send({ t: "pose", p: pose(++seq, x, z) });
    client.act("collect", { id });
  }
  a.act("collect", first[0]);
  await a.until(c => c.of("winter-deny").length > 0);
  assert.deepEqual(a.album().kinds, []);
  for (const c of first) pickup(a, c);
  await tab.until(c => c.album().kinds.length === 3);
  assert.deepEqual(b.album().kinds, []);
  pickup(b, first[0]);
  await b.until(c => c.album().kinds.length === 1);
  await a.until(c => c.scene().crystals[0].kind === 3, "second wave", 35_000);
  for (const c of a.scene().crystals) pickup(tab, c);
  tab.act("claim");
  await a.until(c => c.album().claimed);
  assert.deepEqual(a.album().kinds, [0, 1, 2, 3, 4, 5]);
  assert.equal(b.album().claimed, false);
  a.ws.close();
  tab.ws.close();
  const returning = await connect(session);
  assert.equal(returning.album().claimed, true);
  const elsewhere = await connect(session, "AREA_EAST_ANNEX");
  assert.equal(elsewhere.album().claimed, false);
  assert.equal(elsewhere.scene().giant, null);
});

test("isolated rehearsal refuses new winter joins without blocking normal rooms, then reopens", async () => {
  const api = stack.origin + "/api/world-live/winter-schedule";
  const protocols = sessionProtocols(login());
  const path = WINTER_LIVE_PATH + ZONE;
  const now = Date.now();
  const schedule = [now - 2000, now - 1000, now + 60000].join(",");
  await stack.setLive("1", schedule);
  try {
    const response = await fetch(api);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).schedule, schedule);
    assert.equal((await refusal({ path, protocols })).code, CloseCode.WINTER_CLOSED);
    (await member(login())).ws.close();
    await stack.setLive("1", "1,2,3");
    assert.equal((await refusal({ path, protocols })).code, CloseCode.WINTER_CLOSED);
  } finally {
    await stack.setLive("1");
  }
  assert.equal((await (await fetch(api)).json()).schedule, null);
  const reopened = await open({ path, protocols }).until(x => x.of("winter").length);
  reopened.ws.close();
});

test("campus snow in workerd: three sessions see a single shot, no timer packets or reward", async t => {
  const connect = async () => {
    const c = open({ path: WINTER_LIVE_PATH + "AREA_CENTRAL_LAWN", protocols: sessionProtocols(login()) });
    t.after(() => c.ws.close());
    await c.until(x => x.of("album").length);
    assert.equal(c.of("winter")[0].campus, 1);
    return c;
  };
  const a = await connect(), b = await connect(), spectator = await connect();
  for (const [c, x] of [[a, 6], [b, 1]]) {
    const ride = c === a ? { anim: "fly", mount: "kart", mountExact: "sled" } : {};
    c.send({ t: "pose", p: { ...pose(1, x, -33), y: 1.15, yaw: 90, ...ride } });
    c.send({ t: "winter", op: "campus-join", enabled: true, seq: 1 });
    await c.until(x => x.of("campus-join").length);
  }
  const request = { t: "winter", op: "campus-throw", seq: 2, dir: { x: .995, y: .1, z: 0 } };
  b.send(request);
  b.send(request);
  const clients = [a, b, spectator];
  await Promise.all(clients.map(c => c.until(x => x.of("campus-impact").length)));
  for (const client of clients) {
    assert.deepEqual(client.of("campus-shot"), b.of("campus-shot"));
    assert.deepEqual(client.of("campus-impact"), b.of("campus-impact"));
    assert.equal(client.of("campus-shot").length, 1);
    assert.equal(client.of("campus-impact").length, 1);
    const [hit] = client.of("campus-impact");
    assert.equal(hit.id, client.of("campus-shot")[0].id);
    assert.equal(hit.hit, a.of("welcome")[0].self.sessionId);
    assert.equal(client.of("album").length, 1);
    assert.equal(client.of("match").length, 0);
  }
});
