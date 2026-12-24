# M06B — World map and destination adapter
Base local M06A 016ce307c5e81c83b99decbec2ac6e2f90d35cde. Original main 9d28dcd.
Strict TS module owns navigation status HUD rendering, destination set, full map
adapter (including area routing, map-point resolve and clear), and full map
auto-move button controls. Existing movement, routes, map provider, quest,
smartphone, map opening/closing and UI focus remain unchanged.

- main.js 4,369 -> 4,336 lines. Strict compiler source/generated pair: 8.
- 3,664 decisions / 763 callbacks exactly matched previous M06A extracted code
  in four deterministic fixtures (normal, no navigation, no campus, failed route).
- Targeted 90/90: actual Biryong map UI test now uses the real adapter (not
  replicated test implementation); cross-region mismatch, missing provider,
  rejected route, paused/active auto-move, map point and HUD exception verified.
- Static build 1,035 public files; only main.js, the new module and import map
  differ from M06A. Exact hash, isolated change and negative release checks PASS.
- Browser test expanded to actual campus Full Map search -> destination ->
  auto start -> manual pause/resume/cancel in the existing offline game.
  Final full suite and browser results accompany evidence pack.
- Do not claim live backend or physical device coverage. No push/PR/main/deploy.

Next M07A: group Daily Quiz/Attendance read-only same-member-client/reward
wiring first. Keep all reward ordering, replay status, wallet/progression/
inventory readback conditions and lazy client references. Then extract the
quiz/attendance/life skills panel modal handoff in a separate step (especially
phoneHosted, input release, smartphone close, delayed references). No new
content; Athena quest contract and account-switch correction remain independent
and must be checked before integrated quest changes. Preserve original source
order and the existing account-switch/indexed operation constraints.
