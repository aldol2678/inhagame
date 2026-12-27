// Test the deployable Cloudflare entrypoint, not the unpatched Supabase source.
// All HTTP traffic is a synthetic fetch; no real account or service is accessed.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createContext, runInContext } from "node:vm";
import { createFakeDocument } from "./support/fake-dom.mjs";

const temp = mkdtempSync(join(tmpdir(), "inha-member-identity-"));
after(() => rmSync(temp, { recursive: true, force: true }));
const out = process.env.INHA_AUTH_TEST_BUILD || join(temp, "public");
if (!process.env.INHA_AUTH_TEST_BUILD)
  execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/build-cloudflare-live.mjs", import.meta.url)), out]);
const fromBuild = p => import(pathToFileURL(join(out, p)).href);
const [
  { GuestbookClient }, { PersonalRoomClient }, { createGuestbookPanel },
  { createGuestbookInteraction }, { createPersonalRoomInteraction }
] = await Promise.all([
  "src/guestbook/guestbook-client.js", "src/rooms/personal-room-client.js",
  "src/guestbook/guestbook-panel.js", "src/guestbook/guestbook-interaction.js",
  "src/rooms/personal-room-interaction.js"
].map(fromBuild));
const main = readFileSync(join(out,"src/main.js"), "utf8");
const declarations = main.match(/const guestbook = new GuestbookClient\(\{[\s\S]*?\n\}\);\nconst personalRoom = new PersonalRoomClient\(\{[\s\S]*?\n\}\);/)?.[0];
assert.ok(declarations, "deployed member client constructors");
const callback = main.match(/online\.onIdentity\(\(identity\) => \{([\s\S]*?)\n  \}\);\n  bindWorldOnlineEvents/)?.[1];
assert.ok(callback);
const accountLines = callback.split("\n").filter(line => /(?:guestbook\.setAccount|personalRoom\.reset|guestbookPanel\.setAvailable)\(/.test(line));
assert.equal(accountLines.length, 3);
const A = "a0000000-0000-4000-8000-000000000001";
const B = "b0000000-0000-4000-8000-000000000002";
const S = "c0000000-0000-4000-8000-000000000003";
const T = "d0000000-0000-4000-8000-000000000004";
const ROOM = "e0000000-0000-4000-8000-000000000005";
const ENTRY = "f0000000-0000-4000-8000-000000000006";
const entry = (userId, content = "synthetic", mine = true) => ({ id: ENTRY, userId, nickname: "테스트", avatar: "classic", content, mine });
const board = (userId = A) => ({ locationKey: "main_gate", entries: [entry(userId)], dailyUsed: 0, dailyRemaining: 3 });
const room = (ownerUserId = A, visibility = "private") => ({ roomId: ROOM, ownerUserId, roomType: "DORM_1_BASIC", visibility });
const response = (data, status = 200) => new Response(JSON.stringify(data), { status });
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { resolve, promise }; };

function fixture() {
  const calls = [], transitions = [], messages = [];
  let identity = null, device = S, staleUserId = null, answer;
  const online = { get identity() { return identity; }, get userId() { return staleUserId; } };
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    assert.equal(options.headers["X-Session-Id"], device, "credential is the device session, not the member UUID");
    assert.equal(options.headers.Authorization, undefined);
    const body = options.body ? JSON.parse(options.body) : null;
    assert.equal(body?.userId, undefined);
    assert.equal(body?.ownerUserId, undefined);
    if (answer) return answer(url, body);
    if (url.startsWith("/api/world-guestbook")) {
      if (body?.action === "delete") return response(true);
      return response(body ? entry(identity.userId, body.content) : board(identity.userId));
    }
    assert.equal(url, "/api/world-personal-room");
    return response(room(identity.userId, body?.visibility));
  };
  const context = createContext({
    online, readSnapshotSessionId: () => device,
    GuestbookClient: class extends GuestbookClient { constructor(options) { super({ ...options, fetcher }); } },
    PersonalRoomClient: class extends PersonalRoomClient { constructor(options) { super({ ...options, fetcher }); } }
  });
  const { guestbook, personalRoom } = runInContext(declarations + "\n({guestbook,personalRoom})", context);
  const doc = createFakeDocument(), panel = doc.createElement("section");
  const guestbookPanel = createGuestbookPanel({ panel, guestbook, doc });
  context.guestbookPanel = guestbookPanel;
  runInContext("function bind(identity) {\n" + accountLines.join("\n") + "\n}", context);
  const bind = (id, session = device, getter = id) => {
    identity = id ? { userId: id } : null;
    device = session; staleUserId = getter;
    context.bind(identity);
  };
  let opened;
  const interaction = createGuestbookInteraction({
    anchor:{x:0,z:0},radius:4,getAvailable:()=>guestbook.available,
    openPanel:()=>{ opened=guestbookPanel.setOpen(true); }
  });
  const door = createPersonalRoomInteraction({
    client: personalRoom,
    rooms: { currentSpace:"ROOM_DORM1_LOBBY", status:()=>({busy:false}),
      enterNested:(id, options)=>{ assert.ok(options.isValid()); transitions.push({id,options}); return true; } },
    onStatus: message=>messages.push(message)
  });
  return { bind, calls, transitions, messages, guestbook, personalRoom, guestbookPanel, door,
    action:()=>interaction.observe({x:0,z:0}), opened:()=>opened,
    answer: fn=>{answer=fn;} };
}

test("retained device session without authenticated member cannot open the board or room", async () => {
  const f=fixture();
  f.bind(null,S,A); // sign-out callback can precede clearing the previous online user getter
  assert.equal(f.guestbook.available,false);
  assert.equal(f.personalRoom.available,false);
  assert.equal(f.action().disabled,true);
  assert.equal(f.action().trigger(),false);
  assert.equal(await f.guestbookPanel.setOpen(true),false);
  await assert.rejects(()=>f.guestbook.load(),{code:"SIGNED_OUT"});
  assert.equal(await f.door.open(),false);
  assert.match(f.messages.at(-1),/로그인/);
  assert.equal(f.calls.length,0);
});

test("member UUID differs from device UUID: board opens, CRUD and room authority use the correct IDs", async () => {
  const f=fixture(); f.bind(A,S);
  assert.equal(f.guestbook.available,true);
  assert.equal(f.personalRoom.available,true);
  assert.equal(f.action().label,"방명록 보기");
  assert.equal(f.action().trigger(),true);
  await f.opened();
  assert.equal(f.guestbookPanel.data.entries[0].userId,A);
  assert.equal((await f.guestbook.create("test")).userId,A);
  assert.equal((await f.guestbook.update(ENTRY,"edited")).content,"edited");
  assert.equal(await f.guestbook.remove(ENTRY),true);
  assert.equal(await f.door.open(),true);
  assert.equal(f.transitions.length,1);
  assert.equal(f.transitions[0].options.metadata.ownerUserId,A);
  assert.equal(f.transitions[0].options.metadata.visitRole,"owner");
  assert.equal((await f.personalRoom.setVisibility("friends")).visibility,"friends");
  assert.deepEqual(f.messages,[]);
  assert.equal(f.calls.length,6);
});

test("a forged mine or room ownership payload still fails closed", async () => {
  const f=fixture(); f.bind(A,S);
  f.answer(url=>response(url.startsWith("/api/world-guestbook")?board(B):room(B)));
  await assert.rejects(()=>f.guestbook.load(),{code:"FAILED"});
  await assert.rejects(()=>f.guestbook.create("test"),{code:"FAILED"});
  await assert.rejects(()=>f.personalRoom.ensure(),{code:"FAILED"});
  await assert.rejects(()=>f.personalRoom.setVisibility("friends"),{code:"FAILED"});
  assert.equal(await f.door.open(),false);
  assert.equal(f.transitions.length,0);
});

test("server authorization refusals are not bypassed by a member identity", async () => {
  const f=fixture(); f.bind(A,S);
  f.answer(url=>response({error:url.startsWith("/api/world-guestbook")?"SOCIAL_RESTRICTED":"ACCOUNT_UNAVAILABLE"},403));
  await assert.rejects(()=>f.guestbook.load(),{code:"SOCIAL_RESTRICTED"});
  await assert.rejects(()=>f.personalRoom.ensure(),{code:"ACCOUNT_UNAVAILABLE"});
  assert.equal(await f.door.open(),false);
  assert.equal(f.transitions.length,0);
});

test("late board and room replies are fenced on A→logout→B with stale user getter", async () => {
  const f=fixture(); f.bind(A,S);
  const oldBoard=deferred(), oldRoom=deferred();
  f.answer(url=>url.startsWith("/api/world-guestbook")?oldBoard.promise:oldRoom.promise);
  const opening=f.guestbookPanel.setOpen(true), entering=f.door.open();
  await new Promise(r=>setImmediate(r));
  assert.equal(f.calls.length,2);
  f.bind(null,S,A);
  assert.equal(f.guestbook.available,false);
  assert.equal(f.personalRoom.available,false);
  assert.equal(f.guestbookPanel.open,false);
  f.bind(B,T,A);
  assert.equal(f.guestbook.available,true);
  assert.equal(f.personalRoom.available,true);
  oldBoard.resolve(response(board(A))); oldRoom.resolve(response(room(A)));
  await opening; assert.equal(await entering,false);
  assert.equal(f.guestbookPanel.data,null);
  assert.equal(f.transitions.length,0);
  assert.equal(f.personalRoom.cached,null);
  f.answer(null);
  await f.guestbookPanel.setOpen(true);
  assert.equal(f.guestbookPanel.data.entries[0].userId,B);
  assert.equal(await f.door.open(),true);
  assert.equal(f.transitions[0].options.metadata.ownerUserId,B);
});

test("same member can re-enter after a device-session rotation without losing ownership", async () => {
  const f=fixture(); f.bind(A,S);
  assert.equal((await f.personalRoom.ensure()).ownerUserId,A);
  f.bind(A,T);
  assert.equal((await f.guestbook.load()).entries[0].userId,A);
  assert.equal((await f.personalRoom.ensure()).ownerUserId,A);
  assert.equal(f.calls.at(-1).options.headers["X-Session-Id"],T);
});
