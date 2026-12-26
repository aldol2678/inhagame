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

## Source result (2026-12-26)

Measured again on the ground of main `e73da1d` (#514: 인경호, its shore and the
ways round it and round the canal). Loading/cinematic code is
excluded because it does not participate in the audit. The ground is still being
worked on: these are the numbers of that day, and a later ground needs its own.

- Loaded population 48; 46 shared-schedule actors; dedicated INKYUNG-NPC-001
  and -002 not part of this sample.
- 517,500 total points at 400 ms, 311,649 visible, 138,351 hidden,
  67,500 transfer. No invalid visible source height.
- 65,062 sampled movement pairs; grade >50% in 3 pairs of one actor
  (241 pairs across 31 actors on main `b3710ba`, 245 across 32 on `c31910b`).
- Highest grade 54.3%, actor INKYUNG-NPC-039, at schedule-day 2,852,400
  → 2,852,800 ms: (27.224462,-5.879065) → (27.215124,-6.383325),
  drawn feet 1.010236→0.736273 WU. This is a focused replay target, **not**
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

## Which of them are real (2026-12-26)

```sh
node --test tools/inha-npc-generator/qa/steep-ground-places.test.mjs
node tools/inha-npc-generator/qa/steep-ground-places.mjs > npc-steep-places.json
```

Feet and drawn ground use the same height field, so nobody floats. What can go
wrong is the body: the look raises every point of a person by the ground under
that point, so from about 45 degrees on a walking person is visibly sheared.
A pair can hide more than its own grade shows, so the ground between two samples
is looked at every 5 cm.

| Verdict | `c31910b` | `b3710ba` (#512) | `e73da1d` (#514) |
| --- | ---: | ---: | ---: |
| Real: the body leans, ground of 45° or more | 104 | 102 | **0** |
| Real: the way crosses the water of the central canal | 4 | 4 | **0** |
| Only a slope, 27° to 44°, feet on the ground | 137 | 135 | **3** |
| Samples of 400 ms on the water itself | 104 | 104 | **0** |

The three slopes left are NPC-039 on the way at (27, −6) twice and (45, −17).

#514 repaired the rest, not this tool: the ground of the look is new round
인경호, and `people-ways.js` leads people round the pond and round the ends of the
canal. Before it people leaned on the ridge between 2호관 and 인경호 (x 141–146,
z 34–46) and in the dip of the road at (117, −7), and NPC-026, -031, -035, -039
and -043 walked over the canal; NPC-026 and NPC-035 were seen doing so in the
running World. The new numbers come from the source alone: nobody was followed
on the screen after #514.

PHONE, READING and PHOTO counts, the two dedicated NPCs and the roof result above
are unchanged; there is no umbrella in the World, so none can open where the roof
is UNKNOWN.
