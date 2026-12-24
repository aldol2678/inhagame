# M07A — Daily Quiz and Attendance client/reward composition
Base M06B edcc3e064859fc00c2c7a894c3f57b21af40fbc5; original main 9d28dcd.
One typed composition owns the pair of existing clients, their existing reward
toast order and grant-conditioned authority readback. Main still owns online
identity/account binding, panel UI, and actual reward UI creation. The provider
and UI are lazy. No client-side grant calculations or authorization changes.

Important: repository source and Cloudflare release have different, existing
transport contracts. Source passes the current member RPC client; the release
campus.patch substitutes the guest-session X-Session-Id provider for the same
pair. Both access modes are explicit alternatives in the TS module, neither
creates a second client or reads secrets. Rebased only daily transport patch
hunk; exact prior patched main was independently transformed and compared byte
for byte with candidate output. Other release overrides/patch behavior intact.

- main 4,336 -> 4,311 lines; 9 typed source/generated module pairs.
- 2,400 deterministic original-source comparisons, 2,626 callbacks match;
  new reward fixture checks fresh/replay, multiple milestones, absent reward UI
  at boot, server-only unknown-outcome readback, and lazy current provider.
- Existing real client/readback & browser fixture now execute actual extracted
  composition; no assertions weakened. Source tests redirected only for moved
  declarations. Stability browser receipt hashes include emitted new module.
- Targeted 237/237. Local static release 1,036 files, only main.js, new module
  and import map changed. Fingerprint, deterministic rebuild, isolated and
  negative checks PASS.
- Separate synthetic comparison of actual built guest HTTP clients before/after:
  2 synthetic accounts, 10 requests, 12 presentation/readback events identical;
  existing X-Session-Id only, no live network. No actual login/payment/reward writes.
- Full suite/browser final evidence packaged separately, no real-device claims.
- CI follow-up: when finalizing route contract add the new life path and emitted
  TS module path to daily reward/world stability scope; current change touches
  main.js and all fixture paths, no workflow modifications now.
- Next M07B extract per-panel lifecycle/open/close wiring without altering
  phoneHosted, lock handoff order or reward/persistence behavior. Athena quest
  correction remains a separate review. No push/merge/deploy.
