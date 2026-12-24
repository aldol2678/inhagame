// Login check against made-up answers of the API Worker. Anything but a clear yes is a refusal.

import assert from "node:assert/strict";
import { test } from "node:test";
import { CloseCode } from "../../src/network/live-wire.js";
import { IdentityCache, MAX_BLOCKS, verifyIdentity } from "../src/identity.js";
import { sessionIdOf } from "./support.mjs";

const ORIGIN = "https://world.test", YES = {
  "/api/auth/firebase/me": [200, { guest: false, profileUserId: "user-1" }],
  "/api/world-profile": [200, { profile: { nickname: "가온" } }],
  "/api/world-social": [200, { blocked: [{ userId: "user-9" }] }]
};
function envWith(answers = {}) {
  const calls = [];
  return { calls, AUTH: { async fetch(request) {
    const { pathname } = new URL(request.url);
    calls.push([pathname, request.headers.get("X-Session-Id")]);
    const answer = { ...YES, ...answers }[pathname];
    if (answer instanceof Error) throw answer;
    return typeof answer[1] === "string" ? new Response(answer[1], { status: answer[0] }) : Response.json(answer[1], { status: answer[0] });
  } } };
}
const code = async (answers) => (await verifyIdentity(envWith(answers), ORIGIN, sessionIdOf(1))).code;

test("name, user id and blocks come from the API Worker, asked with the device session", async () => {
  const env = envWith();
  assert.deepEqual(await verifyIdentity(env, ORIGIN, sessionIdOf(1)), { ok: true, identity: { userId: "user-1", displayName: "가온", blocks: ["user-9"] } });
  assert.ok(env.calls.length === 3 && env.calls.every(([, id]) => id === sessionIdOf(1)));
});

test("everything that is not a clear yes is refused", async () => {
  const me = (status, body) => ({ "/api/auth/firebase/me": [status, body] });
  assert.equal(await code(me(401, {})), CloseCode.UNAUTHENTICATED);
  assert.equal(await code(me(200, { guest: true, profileUserId: "user-1" })), CloseCode.UNAUTHENTICATED);
  assert.equal(await code(me(200, { profileUserId: "user-1" })), CloseCode.UNAUTHENTICATED);
  assert.equal(await code(me(200, { guest: false })), CloseCode.UNAVAILABLE);
  assert.equal(await code(me(200, "<html>")), CloseCode.UNAVAILABLE);
  assert.equal(await code(me(500, {})), CloseCode.UNAVAILABLE);
  assert.equal(await code({ "/api/auth/firebase/me": new Error("down") }), CloseCode.UNAVAILABLE);
  assert.equal(await code({ "/api/world-profile": [409, {}] }), CloseCode.NO_PROFILE);
  assert.equal(await code({ "/api/world-profile": [200, { profile: null }] }), CloseCode.UNAVAILABLE);
  // Without the block list, chat could reach someone who blocked the sender.
  assert.equal(await code({ "/api/world-social": [500, {}] }), CloseCode.UNAVAILABLE);
  assert.equal(await code({ "/api/world-social": [200, {}] }), CloseCode.UNAVAILABLE);
});

test("an odd nickname and a very long block list are made safe", async () => {
  const { identity } = await verifyIdentity(envWith({
    "/api/world-profile": [200, { profile: { nickname: "someone@example.test" } }],
    "/api/world-social": [200, { blocked: [null, ...Array.from({ length: 400 }, (_, i) => ({ userId: `user-${i}` }))] }]
  }), ORIGIN, sessionIdOf(1));
  assert.equal(identity.displayName, "인덕이");
  assert.equal(identity.blocks.length, MAX_BLOCKS);
});

test("a yes is remembered for a minute, a refusal never", async () => {
  let now = 0;
  const cache = new IdentityCache({ now: () => now, max: 1 }), env = envWith(), bad = envWith({ "/api/world-profile": [409, {}] });
  await cache.get(env, ORIGIN, sessionIdOf(1));
  now = 59_000;
  await cache.get(env, ORIGIN, sessionIdOf(1));
  assert.equal(env.calls.length, 3);
  now = 60_000;
  await cache.get(env, ORIGIN, sessionIdOf(1));
  assert.equal(env.calls.length, 6);
  await cache.get(bad, ORIGIN, sessionIdOf(2));
  await cache.get(bad, ORIGIN, sessionIdOf(2));
  assert.equal(bad.calls.length, 6);
  await cache.get(env, ORIGIN, sessionIdOf(3));
  assert.equal(cache.entries.size, 1);
});
