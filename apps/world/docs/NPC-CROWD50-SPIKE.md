# Campus NPC crowd spike (local only)

Base: `c7f1411051eee9db10660c3275a841d642eb444a`. All modes use the existing five-resident detailed GLB loader. The 50-person modes opt in to two fictional roster entries, with two existing Biryong GLBs reused as temporary detailed skins; no new models or final NPC art. Neither the 20-person missing-expansion fallback nor the campus 48-person production default changes.

| Loopback query | Roster | Presentation |
| --- | --- | --- |
| `npcCrowd=baseline` | 48 | Normal |
| `npcCrowd=50-full` | 50 | Normal |
| `npcCrowd=50-chunk` | 50 | 12-unit cells, 26-unit enter / 38-unit leave distance from cell boundary; at most 5 detail models |

Chunk mode skips far avatar poses, render entities and attached props. Far absolute shared-clock movement is sampled about every 240 simulation milliseconds. Local stateful controllers and active server authority keep their normal cadence; nearby NPCs return to frame-rate updates. The trial does not implement mesh instancing, an asset cache, or a new lightweight model tier. Hotspots still use existing procedural fallback bodies. The approach is not a guarantee of a particular FPS, especially with shadows and overlapping world rendering.

## Reproduce

1. From `apps/world`, run `PORT=8768 node dev-server.mjs`.
2. Use `http://127.0.0.1:8768/campus/?lobby=1&npcSync=ng2&npcCrowd=50-chunk` for a normal 50-person schedule. Append `&npcCrowdFixture=1` for the locally scripted 20-person Student Center fixture. Both flags are inert on non-loopback hosts.
3. Install Playwright/Chromium from the existing `tests/browser` package, then run `node tests/browser/npc-crowd-spike.cjs`. It redirects the PlayCanvas import to the exact vendored build, blocks off-origin traffic, samples first approach, far area, return, and a lateral move, and saves a screenshot for each variant. These are scripted shifts between camera positions, not a natural walk/touch test. The fixture uses collision-checked short walking strokes, not pathfinding for the entire crowd.
4. Run `node --test --test-concurrency=2 tests/npc-crowd-spike.test.mjs tests/npc-campus-life-diversity.test.mjs tests/npc-model-refresh.test.mjs tests/npc-shared-campus.test.mjs` and `node scripts/verify-cloudflare-live.mjs`.

Do not merge this experiment as release approval. Before production, repeat normal walk and dialogue on an actual Android phone through a private environment, measure 95th-percentile frame time and long frames in each scene, and inspect model load/eviction churn and boundary transitions. Actual device FPS, real player touch, multiplayer crowd behavior, and a production release are outside this local benchmark.

## Observed 390×844 Chromium result (2026-12-01)

Three isolated browser contexts; 28 rAF intervals per scene. Headless SwiftShader runs on the host CPU; the baseline overlapped part of an exploratory run, so differences in whole-frame time are diagnostic only, not a controlled capacity result. See attached raw logs for rAF p95, long-frame counts, NPC loop time, GLB requests and evictions.

| Scene | 48 normal: median motion / pose updates | 50 normal | 50 chunked |
| --- | ---: | ---: | ---: |
| First approach (20 within 12 units) | 48 / 33 | 50 / 32 | 28 / 28 |
| Far (0 fixture NPCs within 12 units) | 48 / 33 | 50 / 32 | 22 / 2 |
| Return (20 within 12 units) | 48 / 32 | 50 / 32 | 28 / 28 |
| Lateral shift | 48 / 32 | 50 / 32 | 28 / 28 |

Pending + loaded detail assets never exceeded five; both 049 and 050 loaded and displayed their detailed GLBs. All requested refresh GLBs succeeded and no page errors were captured. Both 50-person cases made five first-approach requests, five return requests and four more on the lateral shift. Thus chunking reduced pose and motion work but did not fix nearest-five asset churn. Whole-frame p95 was mixed (266.6 vs 233.4 ms first approach for chunked vs 50 normal; 616.6 vs 1049.9 ms on return); do not infer phone FPS. Unit/contract tests: 11/11; local release build and fingerprint verifier: PASS.

## Detail-model retention follow-up

Append `&npcCrowdDetail=sticky` to the loopback `50-chunk` scenario. Only that opt-in mode prioritizes already loaded or pending models in close ties (two world units). Non-residents with a clear proximity advantage can replace them immediately. The strict five-slot cap, eligibility at 11 units, and resident release at 16 units are unchanged. No additional GLBs are downloaded in advance and nothing is held outside the existing range. The 48-person baseline and normal production mode still use nearest-first ranking.

Run the same approach, exit, return and lateral-shift sequence on both variants on one device:
```sh
node tests/browser/npc-crowd-spike.cjs 50-chunk 50-chunk-sticky
```
Watch cold/return GLB requests separately from lateral shifts. Check the two added IDs still display their detail models, new nearby models still replace genuinely distant ones, and five is the simultaneous loaded + pending limit. The regression tests cover the replacement and tie behaviors.

On BrowserStack Live, make the same loopback server reachable through BrowserStack Local before opening either test URL. Use the 390×844 browser run as a diagnostic, not a physical Android result. Connecting without Local or resolving a production URL will not exercise this code path. See https://www.browserstack.com/docs/live/local-testing/set-up-local-testing. No public preview is enabled by this patch.

### Follow-up result (2026-12-01)

One sequential local Chromium A/B, 390×844, software WebGL. The same 20-person plaza fixture and four camera positions were used. Lateral-shift detail loads/evictions fell from 3/3 to 1/1; first approach and return remained 5 loads each, and leaving the area released all 5. Peak loaded + pending was 5 in both builds. Both extra NPCs displayed detail models; no page errors or failed GLB requests. Frame times are diagnostic only. Unit and contract checks: 15/15. Offline release verifier: PASS. Android hardware test: UNKNOWN (no Local tunnel from the test workspace; no public staging or production changes).

## Middle-distance body experiment

Enable `npcCrowdModel=mid` alongside `npcCrowd=50-chunk`. Non-loopback hosts and other modes are unchanged. Comparison mode uses the same sticky five-slot detailed-asset policy with and without the middle tier. No new external GLBs.

For visible actors who are neither in detailed rendering, in a conversation nor seated, use the middle model after 4.5 world units and switch back inside 3.5. It reuses the existing procedural character's part transforms, body scale, hairstyle, clothing and accessories. Face details and fine straps are omitted. Meshes are simplified, baked into vertex-colour geometry and grouped by the five existing body and limb pivots. A sixth non-shadow-casting mesh is the contact shadow; no body parts cast dynamic shadows. Walk animation reuses the same pivots. Build at most three new middle representations per model scan; until ready, keep the normal procedural body visible. Mid meshes stay allocated after first use for this prototype, so device memory must still be measured. The two added NPC IDs still borrow Biryong GLBs, which may not match the legacy outfit when switching tiers; do not treat those as final art.

Run `node tests/browser/npc-crowd-spike.cjs 50-chunk-sticky 50-chunk-mid` with the local server. The inspector logs engine draw calls for the whole scene, which can vary with camera and stream warm-up. It separately logs nominal body/identity draw slots removed on currently active avatars; these are not actual GPU submissions and do not account for camera frustum or shadow passes. Both are useful, but must not be conflated.

### Browser A/B after matching colour and silhouette

One sequential run, local Chromium, 390×844, SwiftShader. The Student Center fixture had 20 actors within 12 world units at the approach and return checks in both variants. Five was the maximum loaded-plus-pending detailed asset count. Both extra IDs displayed their detailed GLBs, and no page errors or failed GLB requests were recorded.

| Scene | Whole-scene draw calls, median (control → mid) | rAF p95, ms (control → mid) | >50 ms intervals out of 28 (control → mid) |
| --- | ---: | ---: | ---: |
| First approach | 519 → 372 | 349.9 → 183.3 | 21 → 19 |
| Outside crowd | 515 → 488 | 899.9 → 450.0 | 25 → 27 |
| Return | 906 → 488 | 533.3 → 516.6 | 26 → 24 |
| Lateral shift | 694 → 470 | 383.4 → 250.0 | 27 → 27 |

Typical measured original body render components per converted actor: 28–37 (not including marker); new: 5 body draws + 1 contact shadow; zero dynamic-shadow casters. Middle avatars used 1,556–2,156 submitted mesh triangles including the ground disc. Whole-scene draw counts include surroundings and other passes and are not deterministic over world streaming; compare the same scene, not unrelated frames. Frame times are software-only and the long-frame count did not consistently improve. Android hardware / natural joystick traversal not run. Regression/contract tests 18/18; deterministic offline release verifier PASS. This is a local candidate, not deployed.

## Production integration
- The two canonical production hostnames use the 50-NPC shared schedule and chunked rendering. The artificial 20-person plaza, query-controlled A/B choices and camera helpers stay outside the production profile.
- NPCs 003, 012 and 026 use the new distance variants; other actors use the existing batched middle representation. The close-model budget is still five; load failure retains the baseline representation.
- Keep the existing production world-time/API wiring. This rollout does not establish a physical-device performance gain. Roll back by reverting this release if the guest entry or NPC fallback regresses.
