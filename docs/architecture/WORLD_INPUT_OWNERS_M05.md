# M05: World input ownership composition
Base: M04 b574a15, cumulative base main 9d28dcd. Isolated candidate only.
- Move 33 early focus owner constructions and 3 late feature owner factories into
  src/input/world-input-owners.js. Keep the late construction points, single
  manager, policy identity/priority, panel declarations, callbacks, chat token,
  key bindings, and DOM listeners. No movement or game-state changes.
- Lobby transition still uses SYSTEM_LOCK priority +10, hidden cursor, desired pointer lock.
- main.js 4,524 -> 4,423 lines. Existing TS modules unchanged; new JS module is
  deliberate since the manager/owner implementation still has no strict TS source.
- Existing static checks now read declarations from the extracted module; callback
  wiring still checked in main. New independent 36-owner golden contract checks
  exact policies, IDs, inert construction, repeated acquire/release, and 12,000
  deterministic operations comparing state, active flags and published events.
- Targeted pre-existing tests: 173/174 passed, one pre-existing static assertion
  failure; new golden tests 3/3. Full 5,230 tests, 5,195 pass, same 26 named
  failures, 9 skipped. Strict generated TS 6/6.
- Static release: 1,033 files; only main.js, new module and campus import map
  differ from M04. Exact fingerprint, deterministic rebuild, isolated changes,
  negative release checks PASS.
- Browser script extended to assert lobby entry, HUD menu lock, quest journal
  handoff and release, movement/auto-move pause/resume/cancel. Browser evidence
  is recorded separately in the accompanying report; physical device and backend
  not verified.
- Athena quest type declarations candidate is separate; don't mistake .d.ts for
  checked implementation. Keep account-switch isolation validation separate.
- Next: only once browser evidence reviewed, extract remaining navigation and
  keyboard/touch lifecycle wiring without modifying the input manager contract.
