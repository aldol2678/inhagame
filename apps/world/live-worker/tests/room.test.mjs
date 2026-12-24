import assert from "node:assert/strict";
import { test } from "node:test";
import { CloseCode } from "../../src/network/live-wire.js";
import { validatePresence } from "../../src/network/protocol.js";
import { PLACE_ZONES } from "../../src/place-zone-registry.js";
import { MAX_CONNECTION_MS, MAX_ROOM_SOCKETS, MAX_USER_SOCKETS, STALE_MS } from "../src/room-core.js";
import { MAX_BLOCKS } from "../src/identity.js";
import { LIVE_ZONES } from "../src/zones.js";
import { TestRoom, chat, pose } from "./support.mjs";

test("rooms are exactly the campus place zones", () => {
  assert.deepEqual([...LIVE_ZONES].sort(), PLACE_ZONES.map((zone) => zone.id).sort());
});

test("members see each other, with the identity and session the server chose", () => {
  const room = new TestRoom();
  const a = room.join("user-a", { displayName: "가온" });
  room.say(a, { t: "pose", p: pose(1, 3, 4) });
  const b = room.join("user-b", { displayName: "나래" });
  const [welcome] = b.of("welcome");
  assert.equal(welcome.self.userId, "user-b");
  assert.deepEqual(welcome.members.map((m) => m.displayName), ["가온"]);
  assert.equal(welcome.poses[0].p.x, 3);
  assert.equal(a.of("join")[0].m.displayName, "나래");
  assert.ok(validatePresence(a.of("join")[0].m).ok);
  room.core.left(b);
  room.core.left(b);
  assert.deepEqual(a.of("leave").map((m) => m.sid), [welcome.self.sessionId]);
});

test("a name, user id or session id written into a message changes nothing", () => {
  const room = new TestRoom();
  const a = room.join("user-a"), b = room.join("user-b", { displayName: "나래" });
  const sid = b.of("welcome")[0].self.sessionId;
  const fake = { sid: "sid-1", userId: "user-a", displayName: "운영자" };
  room.place(a);
  room.say(b, { t: "pose", ...fake, p: { ...pose(1), ...fake } });
  room.say(b, { t: "act", ...fake, p: { ...chat(1, "안녕"), ...fake, payload: { text: "안녕", x: 0, y: 1, z: 0, ...fake } } });
  room.say(b, { t: "pres", ...fake, equipment: null });
  assert.equal(a.of("pose")[0].sid, sid);
  assert.equal(a.of("act")[0].sid, sid);
  assert.equal(a.of("join").at(-1).m.displayName, "나래");
  assert.equal(a.of("join").at(-1).m.userId, "user-b");
  assert.doesNotMatch(JSON.stringify(a.sent), /운영자/);
  // Unknown types and broken JSON are ignored.
  const before = a.sent.length;
  for (const raw of [{ t: "welcome" }, { t: "leave", sid }, "{", "null", "[]"]) room.say(b, raw);
  assert.equal(a.sent.length, before);
});

test("chat is checked again: length, banned words, rate and repeats, per account across tabs", () => {
  const room = new TestRoom();
  const a = room.join("user-a"), b = room.join("user-b"), b2 = room.join("user-b");
  room.place(a, b, b2);
  const why = () => [...b.of("deny"), ...b2.of("deny")].map((m) => m.why);
  room.say(b, { t: "act", p: { ...chat(1, "x"), payload: { text: "가".repeat(121), x: 0, y: 0, z: 0 } } });
  assert.equal(a.of("act").length, 0);
  room.say(b, { t: "act", p: chat(2, "f u c k") });
  assert.deepEqual(why(), ["moderated"]);
  room.say(b, { t: "act", p: chat(3, "하나") });
  room.say(b2, { t: "act", p: chat(1, "하나") });
  room.say(b, { t: "act", p: chat(4, "하나") });
  assert.deepEqual(why(), ["moderated", "repeated"]);
  room.say(b, { t: "act", p: chat(5, "둘") });
  room.say(b2, { t: "act", p: chat(2, "셋") });
  assert.deepEqual(why(), ["moderated", "repeated", "rate_limited"]);
  assert.deepEqual(a.of("act").map((m) => m.p.payload.text), ["하나", "하나", "둘"]);
  assert.equal(b2.of("act").length, 0, "own tabs get no echo");
  room.clock.t += 10_000;
  room.say(b, { t: "act", p: chat(6, "하나") });
  assert.equal(a.of("act").length, 4);
});

test("chat text is not kept: attachments never hold it and memory forgets it", () => {
  const room = new TestRoom();
  room.join("user-a");
  const b = room.join("user-b");
  room.say(b, { t: "pose", p: pose(1) });
  room.say(b, { t: "act", p: chat(1, "비밀이야기") });
  assert.doesNotMatch(JSON.stringify(room.sockets.map((ws) => ws.attachment)), /비밀이야기/);
  room.clock.t += 40_000;
  room.say(b, { t: "pose", p: pose(2) });
  assert.equal(room.core.chatRates.size, 0);
});

test("chat reaches nearby members only and cannot be sent from somewhere else", () => {
  const room = new TestRoom();
  const near = room.join("near"), far = room.join("far"), b = room.join("user-b");
  room.say(near, { t: "pose", p: pose(1, 5, 0) });
  room.say(far, { t: "pose", p: pose(1, 100, 0) });
  room.say(b, { t: "pose", p: pose(1, 0, 0) });
  room.say(b, { t: "act", p: chat(1, "안녕", 1, 0) });
  assert.equal(near.of("act")[0].p.payload.x, 1);
  assert.equal(far.of("act").length, 0);
  // Claims to stand next to `far`: the position of the visible avatar is used instead.
  room.say(b, { t: "act", p: chat(2, "여기야", 100, 0) });
  assert.equal(far.of("act").length, 0);
  assert.equal(near.of("act")[1].p.payload.x, 0);
});

test("chat needs a known position on both sides, and at most 30 m between them", () => {
  const room = new TestRoom();
  const b = room.join("user-b"), silent = room.join("silent"), inside = room.join("inside"), outside = room.join("outside");
  const heard = () => [silent, inside, outside].map((ws) => ws.of("act").length);
  // One world unit is 2 m.
  room.say(inside, { t: "pose", p: pose(1, 15, 0) });
  room.say(outside, { t: "pose", p: pose(1, 15.1, 0) });
  // The sender has sent no position: the one written in the message is not believed.
  room.say(b, { t: "act", p: chat(1, "어디게", 15, 0) });
  assert.deepEqual(heard(), [0, 0, 0]);
  assert.equal(b.of("deny")[0].why, "no_position");
  room.say(b, { t: "pose", p: pose(1, 0, 0) });
  room.say(b, { t: "act", p: chat(2, "안녕") });
  assert.deepEqual(heard(), [0, 1, 0]);
  // A position in the message within the bubble slack does not reach further either.
  room.say(b, { t: "act", p: chat(3, "여기", 5, 0) });
  assert.deepEqual(heard(), [0, 2, 0]);
  room.say(silent, { t: "pose", p: pose(1, 3, 0) });
  room.clock.t += 5000;
  room.say(b, { t: "act", p: chat(4, "이제 들려?") });
  assert.deepEqual(heard(), [1, 3, 0]);
});

test("a block on either side stops chat and emotes both ways, at join or later", () => {
  const room = new TestRoom();
  const a = room.join("user-a", { blocks: ["user-b"] }), b = room.join("user-b"), c = room.join("user-c");
  room.place(a, b, c);
  const emote = { v: 1, id: 9, type: "emote", payload: { emote: "wave" } };
  for (const ws of [a, b]) { room.say(ws, { t: "act", p: chat(1, "안녕") }); room.say(ws, { t: "act", p: emote }); }
  assert.equal(a.of("act").length + b.of("act").length, 0);
  assert.equal(c.of("act").length, 4);
  room.say(b, { t: "block", u: "user-c" });
  room.say(c, { t: "act", p: chat(1, "들려?") });
  assert.equal(b.of("act").length, 0);
  assert.equal(a.of("act").length, 1);
  assert.ok(a.of("join").some((m) => m.m.userId === "user-b"), "blocked members stay visible, as before");
});

test("floods close the connection and extra poses are dropped", () => {
  const room = new TestRoom();
  const a = room.join("user-a"), b = room.join("user-b"), c = room.join("user-c");
  for (let i = 0; i < 50; i += 1) room.say(b, { t: "pose", p: pose(i) });
  assert.equal(a.of("pose").length, 12);
  for (let i = 0; i < 200; i += 1) room.say(b, { t: "x" });
  assert.equal(b.closed, CloseCode.FLOOD);
  assert.equal(a.of("leave").length, 1);
  room.say(c, "x".repeat(5000));
  assert.equal(c.closed, CloseCode.FLOOD);
});

test("hibernation keeps members, blocks and positions; a closed socket does not come back", () => {
  const room = new TestRoom();
  const a = room.join("user-a", { blocks: ["user-c"] }), b = room.join("user-b"), c = room.join("user-c"), d = room.join("user-d");
  room.say(a, { t: "pose", p: pose(1, 7, 0) });
  room.place(b, c);
  room.core.left(d);
  room.wake();
  room.say(c, { t: "act", p: chat(1, "안녕", 7, 0) });
  assert.equal(a.of("act").length, 0);
  assert.equal(b.of("act").length, 1);
  const e = room.join("user-e");
  assert.deepEqual(e.of("welcome")[0].members.map((m) => m.userId), ["user-a", "user-b", "user-c"]);
  assert.equal(e.of("welcome")[0].poses[0].p.x, 7);
});

test("switched off, the room lets everyone go", () => {
  const room = new TestRoom();
  const everyone = [room.join("user-a"), room.join("user-b")];
  room.core.closeAll(CloseCode.DISABLED);
  assert.deepEqual(everyone.map((ws) => ws.closed), [CloseCode.DISABLED, CloseCode.DISABLED]);
  assert.equal(room.core.members.size, 0);
});

test("silent and old connections are closed, tabs and room size are capped", () => {
  const room = new TestRoom();
  const a = room.join("user-a"), b = room.join("user-b");
  room.clock.t += STALE_MS + 1;
  a.pingAt = room.clock.t;
  assert.equal(room.core.sweep(), 1);
  assert.equal(b.closed, CloseCode.STALE);
  assert.equal(a.of("leave").length, 1);
  room.clock.t += MAX_CONNECTION_MS;
  a.pingAt = room.clock.t;
  assert.equal(room.core.sweep(), 0);
  assert.equal(a.closed, CloseCode.RENEW);

  const tabs = Array.from({ length: MAX_USER_SOCKETS + 1 }, () => { room.clock.t += 1; return room.join("user-a"); });
  assert.deepEqual(tabs.map((ws) => ws.closed), [CloseCode.TOO_MANY_TABS, null, null, null, null]);
  for (let i = MAX_USER_SOCKETS; i < MAX_ROOM_SOCKETS; i += 1) room.join(`u${i}`);
  assert.equal(room.join("late").closed, CloseCode.ROOM_FULL);
});

test("the largest member state fits a WebSocket attachment (16,384 bytes)", async () => {
  const { serialize } = await import("node:v8");
  const room = new TestRoom();
  const uuid = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
  const ws = room.join(uuid(0), { displayName: "가나다라마바사아자차카타", blocks: Array.from({ length: MAX_BLOCKS }, (_, i) => uuid(i + 1)) });
  const item = { itemId: `${"a".repeat(40)}.${"b".repeat(40)}`, catalogStatus: "UNKNOWN_ITEM" };
  room.say(ws, { t: "pose", p: pose(1, 99999.99, 99999.99) });
  room.say(ws, { t: "pres", npcTalk: { npcId: "INKYUNG-NPC-001", until: 1 }, equipment: Object.fromEntries(["BODY", "FACE", "HAIR", "HEAD", "TOP", "BOTTOM", "SHOES", "BACK", "ACCESSORY"].map((slot) => [slot, item])) });
  assert.equal(Object.keys(ws.attachment.equipment).length, 9);
  assert.ok(serialize(ws.attachment).length < 14_000, String(serialize(ws.attachment).length));
});
