# World migration M0.2 (local candidate; not deployed)
Base main: 9d28dcd6e7c89cb0a0a4acfd2ce1244ceb71f329. The priority is to
retain current game features and contracts, not recreate them.

## Build ownership
- Source owners for the two pilot modules: src/navigation/route-solver.ts and
  src/world-scale.ts. Runtime remains the emitted JS at the existing import paths.
- apps/world/typescript: pinned compiler, strict type checks, explicit output
  list, deterministic temporary compilation. Existing public-ci.sh performs
  npm ci and npm run check in the existing source job (no additional workflow).
- npm run emit after editing a TS source; check refuses stale emitted files.
  No TypeScript compiler at runtime, no bundler change, no new runtime dependency.
- Existing PlayCanvas import map and release allow-list stay authoritative.
  The reference manifest changes only the three intended runtime files and
  campus/index.html (cache-busting import map). No account/DB/save schema change.
- Do not manually edit the emitted JS or deploy an unreviewed candidate.

## Existing authority map / migration order
1. Pure coordinates and route search (this stage): world-scale, route-solver.
2. Navigation state and events: navigation-state, navigation-hud,
   player-auto-move; use typed route contracts, preserve graph schema and
   guidance state machine. campus-navigation owns map-specific adapter.
3. Existing quest and life feature boundaries: quest-registry/quest-runtime/
   quest-journal; commission trial feature owns its panel lifecycle.
   Keep recorded progress, reward policy, feature flags and account scopes.
4. Rooms: room-transition, room-world-adapter, room-session,
   personal-room-client, furniture-client/editor, room-photo-story.
   Existing client/server authorization, revisions, inventory and save data
   are not new features or migration opportunities for storage changes.
5. Network: network-manager, protocol, transport, interpolation, privacy;
   first type public messages and test backwards compatibility.
6. main.js composition root: extract one subsystem at a time only after
   owner contracts and feature-specific regression tests are established.
   Keep PlayCanvas renderer and graphics/terrain work independent.
7. Performance kernels: measure actual game frame/CPU, then evaluate
   native JS and existing Recast WASM before Rust. Do not promote M0.1
   Rust experiment to runtime. polygonOverlap uses a no-cache scalar loop
   for normal numeric footprint arrays; original Math.hypot strict boundary
   behavior preserved; swept movement and camera remain untouched.
   Dynamic edits are observed immediately; no global state or stale cache.

## Validation
Run existing node tests and compare failure names against the pinned base, not
only counts. The local environment had 26 pre-existing failures at this base.
Run release verifier (exact 1030 fingerprints, deterministic rebuild, isolation,
negative tests). Browser checks are offline Chromium software/emulated input;
physical Android/iOS and actual device performance remain unverified.
No main merge, production release, DB migration, graphical rework or new gameplay.
