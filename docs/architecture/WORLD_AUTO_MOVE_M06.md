# M06A — World auto-move wiring
Base: local M05 6b8fffd282da64305f170c826958d675fed48430; original main 9d28dcd.
Extract auto-move construction, HUD and manual input binding, retry/resume,
quest-observer scoping, and non-persisted pagehide cleanup to a strict TS
composition module. Keep the World canUseAutoMove gate and early null holder in
main; preserve all movement/state authority and lazy observer callbacks.

- main.js 4,423 → 4,369 lines. Seven strict TS source/generated pair checks.
- Actual legacy M05 initialization block replayed against candidate: 3,624
  decisions, 971 callbacks, exact status/intent/HUD/observer equality including
  start/ready/pause/resume/reroute/cancel; deterministic clock and synthetic DOM.
- Targeted 30/30 incl. null guidance, mounted flight rejection, campus-only
  quest notification, BFCache/persisted pagehide and actual unload cleanup.
- Static release 1,034 files, only main.js, new module, and import map differ
  from M05. Exact reference, deterministic rebuild, isolation and negative
  release checks pass.
- Maintain the current explicit TS compiler allowlist. No new dependency.
- Browser and full suite final results in evidence package, not asserted here.
- No remote push, main merge, preview or production deployment.
- Next M06B: isolate remaining navigation destination/HUD and full-map adapter;
  verify map-source identity mismatch, null provider and best-effort fallback.
  Keep menu inputs and quest/housing authority untouched. Separate Athena
  d515a83 declarations from actual JS conversion; account-switch regression
  reported separately, no unreviewed integration.
