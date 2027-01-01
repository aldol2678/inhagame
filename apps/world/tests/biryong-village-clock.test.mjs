import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { createNpcWorldClock } from "../npc-factory/npc-world-clock.mjs";
import { NPC_WORLD_EPOCH_MS, NPC_WORLD_PERIOD_MS, worldTimePayload } from "../npc-factory/npc-world-time-contract.mjs";

// Only drawing is stubbed: the clock, the schedule and the village runtime are the real ones.
const pcStub = "export class Vec3 {}";
const avatarStub = `export const createHumanAvatar = () => ({ marker: {}, arms: [], legs: [],
  avatar: { setLocalPosition() {}, setLocalEulerAngles() {}, destroy() {} } });`;
registerHooks({ resolve(specifier, context, next) {
  const stub = specifier === "playcanvas" ? pcStub : specifier.endsWith("/dev-human-avatar.mjs") ? avatarStub : null;
  return stub ? { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true } : next(specifier, context);
} });
const { createBiryongVillageNpcRuntime } = await import("../src/biryong/biryong-village-npc-runtime.js");

const lunch = NPC_WORLD_EPOCH_MS + 2 * NPC_WORLD_PERIOD_MS + 1;
const answering = asked => async url => { asked.push(url); return { ok: true, json: async () => worldTimePayload(lunch) }; };

function village(t, clock) {
  const updates = new Set(), oldDocument = globalThis.document;
  globalThis.document = { body: { appendChild() {} },
    createElement: () => ({ style: {}, querySelector: () => ({}), remove() {} }) };
  t.after(() => { globalThis.document = oldDocument; });
  const runtime = createBiryongVillageNpcRuntime({ root: {}, player: {}, camera: { camera: {} }, getActive: () => false, clock,
    app: { on: (name, call) => name === "update" && updates.add(call), off: (name, call) => updates.delete(call) } });
  return { runtime, frame: () => { for (const update of updates) update(0.016); } };
}

test("the village people live by the answer the visit already has and ask again only when it is due", async t => {
  const asked = []; let now = 1000;
  const clock = createNpcWorldClock({ monotonicNow: () => now, fetcher: answering(asked) });
  await clock.sync();
  const { runtime, frame } = village(t, clock);
  assert.equal(runtime.status().period, "lunch", "the hour is known before the first frame");
  for (let second = 0; second < 59; second++) { now += 1000; frame(); }
  assert.equal(asked.length, 1, "no second question during the start and the first steps");
  now += 1000; frame();
  assert.equal(asked.length, 2, "the usual refresh after a minute");
  runtime.destroy();
  assert.equal(clock.status().state, "SYNCED", "the clock of the visit outlives the village");
});

test("a village without a clock asks once by itself and ends its own clock", async t => {
  const asked = [], oldFetch = globalThis.fetch;
  globalThis.fetch = answering(asked); t.after(() => { globalThis.fetch = oldFetch; });
  const { runtime, frame } = village(t);
  frame(); frame();
  assert.equal(asked.length, 1);
  await new Promise(resolve => setImmediate(resolve));
  frame();
  assert.equal(runtime.status().period, "lunch");
  runtime.destroy();
  assert.equal(runtime.status().clock.state, "DISPOSED");
});

test("the start asks for the time before its long part and hands that clock to the village", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const at = text => { assert.equal(main.split(text).length, 2, text); return main.indexOf(text); };
  const longPart = at("const controller = new PlayerController(player");
  assert.ok(at("if (worldClock) await environmentWorldTime.sync();") < longPart);
  assert.ok(at("const previewVillageClock = previewHost ? createNpcWorldClock() : null;") < longPart);
  assert.ok(at("if (previewVillageClock) await previewVillageClock.sync();") < longPart);
  assert.match(main, /createBiryongVillageNpcRuntime\(\{[^}]*clock: worldClock \?\? previewVillageClock,/);
});
