# Campus props: existing-anchor replacement

The review branch replaces visuals only. It does not change navigation, terrain,
collision, seat interactions, event state, or sign text. The source meshes are
procedural far variants, with no display plinth or model download; they are
added to the existing static geometry batches.

| Existing site | Instances | Source | Triangles per prop |
|---|---:|---|---:|
| 60th Anniversary Hall plaza | 1 | round cover (previous commit) | 74 clipped faces |
| Back Gate | 6 | round bollard | 44 |
| North pedestrian gate | 2 | square bollard | 28 |
| IIAC / Hi-Tech path fork | 1 | directional sign | 32 |
| Back Gate furniture strip | 16 | wood and metal bench | 240 |
| Hawaii–Inha Park | 1 | round planter | 240 |

The bench attaches to the original recessed pavement (not an asset pedestal).
The two seats keep the original 0.3575 m seat top. Reusing the original palette
does not add a material bucket. The five touched batch captures had changes
of -24, +8, -12, +1728, and +48 triangles, respectively (excluding the earlier
plaza cover and the removal of old bench-detail hardware). The unchanged guide
text is drawn separately from the sign mesh.

Standalone Chromium WebGL2 fixture: five native static geometry batches,
before/after, at 1024×720 and 390×844 mobile emulation. 20 renders, zero GL or
page errors, no increases in material buckets. This fixture omits full world
streaming and real devices. Local geometry, owner, walking, and seat checks:
52 passing; one pre-existing flat-ground approach height assertion failed
identically on the base and candidate (0.2922690407476214). No other failure
in the selected tests.

The other catalog variants remain unplaced: a dual-arm lamp is not an existing
globe fixture, the stone and rail variants are not interchangeable with
structure/collision runs, bike racks and bins lack an equivalent owner at the
verified sites, and a plaza drain is not the same object as a rectangular
inspection cover. Plaques need verified installation sites. Banner and cone
are event assets, not everyday placements. Place one against an explicit
location reference and collision check rather than substituting by name.
