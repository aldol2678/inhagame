# InhaWorld M0.4 — movement contracts + first composition split
Parent local M0.3 33150109dabb43443c8b8db0de69a68b1d8e0c21. Main base
9d28dcd6e7c89cb0a0a4acfd2ce1244ceb71f329. Independent of graphics and CI work.

## Changes
- player-auto-move.ts: narrow snapshot input, movement intent, assist state,
  cancel reason, event listener and manual input contracts. Existing
  PlayerController remains sole transform/collision authority.
- navigation-hud.ts: typed navigation snapshot, DOM contract and render API.
  Existing distance-format input admits null/undefined (pre-existing behavior).
- world-navigation-bootstrap.js: extract campus/Biryong provider creation,
  region routing, guide/HUD creation and existing fallback from main.js.
  main supplies region identity and DOM read, retains ownership and wiring.
- auto-move-hud.ts: presentation extracted from main.js, with live snapshot and
  mount reads injected. No gameplay state or input ownership moved.
- main.js 4,566 -> 4,524 lines. More files but narrower responsibilities.
  Six TS modules (five pre-existing modules converted plus one extracted).
- Pin generated runtime JS bytes in same explicit compiler gate. Local release
  1,030 -> 1,032 files; two new public modules. Review imports, hashes, cache keys.
  No dependency on future CI overhaul. Current workflow settings unchanged.

## Next separation roadmap
1. Input owner registry (33 registrations over 111 lines in the existing
   contiguous main block) + keyboard/touch bindings in explicit lifecycle
   helpers. Same manager, IDs, policy priorities and pointer lock; preserve
   early panel declarations and event order. Verify real keyboard and touch.
2. Remaining navigation composition and auto-move assist lifecycle:
   callbacks, pause/resume, map wiring. No PlayerController move changes,
   no cross-region authorization changes.
3. Quest registry/runtime and journal with Athena; separately extract
   inventory/shop/wardrobe/daily/life UI wiring, maintain one member client,
   account isolation, reward/inventory authority and focus ownership.
4. Personal/club room transitions, Biryong region, social/presence/audio;
   make coordinate-frame and session ownership explicit; preserve save,
   account, room and request cancellation contracts.
5. Main frame callback: separate mode-specific update stages only after
   prior contracts are typed. Original early returns for lobby, camera,
   transition and paused gameplay must apply in the same order; profile
   before attempting frame optimizations.
6. Boot and diagnostics: composition root only. Separate read-only debug
   projection, boot failure/retry and startup order without changing
   runtime defaults. Test live staging, device and existing screenshots.
Do not set a line-count target at the expense of behavior. Keep each extraction
small and independently reversible.

## Evidence
- 70/70 targeted tests; full suite 5,227 total / 5,192 pass / same 26
  pre-existing named failures / 9 skips.
- TypeScript strict check and six emitted file check PASS. Normalized JS
  syntax parity for prior auto-move and guidance HUD and state.
- 12,000 auto-move operations, 5,230 events, 5,861 assist calls, 136 reroutes,
  1,500 HUD comparisons against M0.3 matched.
- New bootstrap & HUD tests cover regional provider switching, failures,
  auto-move display and null-root semantics.
- 1,032-file static build including release verifier PASS;
  exactly six outputs changed from M0.3 (two new modules, main.js,
  two typed generated JS, campus import map). Final reference readback exact.
- Actual local offline Chromium desktop PC input and 390x844 touch:
  boot -> lobby entry -> move -> guidance -> auto-move -> manual pause ->
  resume -> cancel. Both PASS, no tracked browser errors.
  No physical device, backend, GPU benchmark or production validation.
- No push/PR/main merge/deployment. Athena separate quest candidate and CI
  work are not included.
