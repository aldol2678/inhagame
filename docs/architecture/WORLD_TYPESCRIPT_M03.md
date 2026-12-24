# InhaWorld M0.3 — typed guidance boundary
Parent: local M0.2 6f18d8aae89ea8a2a1723ae0c5fdb6d6d4da7d90,
ultimate main base 9d28dcd6e7c89cb0a0a4acfd2ce1244ceb71f329.
Not a published release. Preserve all currently implemented content.

## Existing owners
- route-solver.ts: route search only; nav-graph remains existing JS.
- navigation-state.ts: typed destination normalization, guidance state machine,
  route success/unavailable result, snapshot, clock/solver/listener contracts.
- PlayerController: player transform, collision, speed, movement/animation.
- player-auto-move.js: follows route and owns its separate assist session;
  does not change quest progress or transform authority.
- navigation-hud.js / full-map-controller.js: render existing snapshots;
  not new guidance state owners.
- campus-navigation.js / biryong-navigation.js: region-specific provider,
  POI approaches and safety checks. Main connects them; no new region logic.

Strict TS now rejects malformed solver results, absent solver, invalid
positions, snapshot mutation and bad listener types. JavaScript runtime
behavior and old error messages remain unmodified, including direct
fallback on solver error, unavailable route cooldown, and listener isolation.
The existing static .js path is generated and exact-byte checked by the
M0.2 emit tool. No added compiler runtime, no dependency on the pending CI
reorganization. Third typed module only. TypeScript is a maintainability
change, not a claim of faster execution.

## Verify
- npm ci and npm run check in apps/world/typescript.
- Existing navigation suites plus navigation-state-contract.test.mjs.
- node typescript/replay-guidance.mjs <M0.2 apps/world> compares all
  snapshots and event/error records for seeded 15,000 operations / 200 rigs;
  real Campus graph has 210 nodes, 237 edges. 7,139 events; all 4 states.
- Local production-style static build still 1,030 files; only new candidate
  navigation-state.js and campus import map differ from M0.2; release
  fingerprints and import-map versions verified.
- Offline browser checks distinguish loaded modules from actual gameplay.
  No physical-device, network, or production assertion.
- No change to main, release, graphics branch, DB, saves, renderer, or
  actual CI workflow in this M0.3 increment.

Next: Type the player auto-move interface and navigation HUD, preserving
existing manual-input cancellation, regional restriction, PlayerController
movement authority and exact user-visible behaviors. Then examine quest
and room module contracts; don't re-implement their existing features.
