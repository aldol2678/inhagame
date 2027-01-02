// Life RPG 1–3 (?life=loop): errands at the gate, levels and techniques from real work, a frame made and handed over.
//
//   node apps/world/tests/browser/life-loop-rpg-smoke.mjs pc        1280x720 by keyboard: wood first, request D1
//   node apps/world/tests/browser/life-loop-rpg-smoke.mjs phone     390x844 by touch: ore first, another postcard, request D3
//   node apps/world/tests/browser/life-loop-rpg-smoke.mjs pc edges  what may not happen: gaps, reloads, an older save, midnight
//   node scripts/life-rpg-browser-local.mjs pc|phone                 on an account of the local server: sign in, gather, make, sell
//
// It is the driver of life-loop-smoke.mjs with a round of its own: every way is walked and every hold is held. The
// round changes no position, bag, XP, clock or ledger. "edges" does set up saves and the clock, and says so in its result.
// Pictures and result.json go to test-results/life-loop/<name>-rpg/ and <name>-rpg-edges/.
process.argv[2] ??= "pc";
process.argv[3] = { edges: "rpg-edges", account: "rpg-account" }[process.argv[3]] ?? "rpg";
await import("./life-loop-smoke.mjs");
