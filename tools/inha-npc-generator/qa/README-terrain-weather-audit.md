# NPC generator: terrain and roof evidence audit

An opt-in, offline generator/developer QA tool for the new campus terrain. It does
not change the NPC records, schedules, activities, meshes, weather policy,
runtime, production build or APIs.

From the repository root:

```sh
node --test tools/inha-npc-generator/qa/terrain-weather-audit.test.mjs
node tools/inha-npc-generator/qa/terrain-weather-audit.mjs 400 > npc-terrain-audit.json
```

The default sampling interval is 5,000 ms; 400 ms is the detailed audit.
The world schedule's day is 4,500,000 ms (not a real-world 24h day).
The generator loads the published 48 NPC population and explicitly lists actors
not covered by the shared schedule. Hidden and transfer samples are separately
counted; the last visible point is not carried across those gaps. Every visible
sample counts even if its height is unavailable. Out-of-grid coordinates are
unknown rather than using the shader's clamped edge height.

Height is NPC-specific ground plus the CPU twin of the lift shader at full gain.
A camera-relative common offset cancels when comparing two points. WU are world
units (~2 m). Grade is abs(Δheight)/horizontal distance, not a collision, pose,
or traversal verdict. Consecutive moving samples in one schedule leg provide
sampled 3D distance, not exact route length or ETA. The 50% screening threshold
is only an investigation flag, not a new movement rule; events shorter than the
step and teleport-like transitions still need browser replay.

Roof classification knows only the safely inset source bridge footprint and
body-height clearance below its underside, independently of the player's
height. It deliberately never yields an EXPOSED result: other roof edges,
awnings, trees, building interiors, outdoor locations and the bridge deck remain
unknown. A known sheltered source witness is not a full canopy survey. No runtime
umbrella is permitted by this report, including generated rigs whose grip and
animations have not been validated. PHONE, READING, PHOTO and other activities
are counted unchanged, not replaced or overridden.

## Source result (2026-12-25)

Measured again on the ground of main `b3710ba` (#512). Loading/cinematic code is
excluded because it does not participate in the audit. The ground is still being
worked on: these are the numbers of that day, and a later ground needs its own.

- Loaded population 48; 46 shared-schedule actors; dedicated INKYUNG-NPC-001
  and -002 not part of this sample.
- 517,500 total points at 400 ms, 311,649 visible, 138,351 hidden,
  67,500 transfer. No invalid visible source height.
- 65,062 sampled movement pairs; grade >50% in 241 pairs across 31 actors
  (245 across 32 on main `c31910b`, before #512).
- Highest grade 128.3%, actor INKYUNG-NPC-021, at schedule-day 1,228,000
  → 1,228,400 ms: (144.511111,41.184823) → (144.031552,41.232096),
  drawn feet 3.917621→4.536008 WU. This is a focused replay target, **not**
  proof that the NPC's feet visually float or that the route is impassable.
- Direct bridge witness: NPC ground remains 0 WU while simulated player ground
  changes to 2.619474 WU on the deck; source classification is sheltered below.
  All 311,649 sampled visible schedule positions were outside the conservatively
  verified shelter, so exposure is UNKNOWN for all; this is not a finding that
  nobody can use an umbrella.
- PHONE 4,479, READING 21,182, PHOTO 1,778 visible samples retained.

The local tests cover selected
bridge edges/clearance, motion-pair calculation, and actual schedule accounting.
GPU pixels, per-foot contact, generated hand socket alignment, weather latches,
physical phone and Safari remain unverified. Existing v0.8 terrain and v0.9
weather release gates must still hold independently.

## Which of the 241 are real (2026-12-25)

```sh
node --test tools/inha-npc-generator/qa/steep-ground-places.test.mjs
node tools/inha-npc-generator/qa/steep-ground-places.mjs > npc-steep-places.json
```

Feet and drawn ground use the same height field, so nobody floats. What goes
wrong is the body: the look raises every point of a person by the ground under
that point, so from about 45 degrees on a walking person is visibly sheared.
Four moments were also looked at in the running World before #512
(`?look=anime&npcSync=ng2`, clock set to them): NPC-021 and NPC-009 lean on the
ridge and its bank, NPC-026 and NPC-039 stand on the water of the canal. The dip
of the road was judged by its numbers alone.

| Verdict | Pairs | Where |
| --- | ---: | --- |
| Real: the body leans, ground of 45° or more | 102 | paved ridge between 2호관 and 인경호 (x 141–146, z 34–46) 94; dip of the road north of 인경호 (117, −7) 8 |
| Real: the way crosses the water of the central canal | 4 | both banks at (17, −54) twice, (31, −29), (34, −38) |
| Only a slope, 27° to 44°, feet on the ground | 135 | the same ridge and its path 82, the road 43, other spots 10 |

A pair can hide more than its own grade shows: NPC-023 at 3,374,800 ms has 54%
as a pair and walks a bank of 191% inside it. So the ground between two samples
is looked at every 5 cm.

The four pairs at the canal are only its banks. Between them five people walk
over the water itself: NPC-026, -031, -035, -039 and -043, 104 samples of 400
ms a day. They do so on main too, with and without the new look.
#512 changed none of this: the same five people, the same 104 samples. Before it
the table read 104, 4 and 137 (245 in all). On the new ground NPC-026 and NPC-035
were seen in the running World, walking on the water at (18, −64).

Nothing is repaired here. The ridge and the dip belong to the ground of the
look, and the way over the canal needs a detour in `people-ways.js` that fits
the banks and bridges as they are finally drawn. PHONE, READING and PHOTO
counts, the two dedicated NPCs and the roof result above are unchanged; there
is no umbrella in the World, so none can open where the roof is UNKNOWN.
