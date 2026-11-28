# INHA WORLD: field-reference second pass

Review branch based on the first-pass commit `6bdbf5832dfdf1167ce27f7aa5157c2897a3b006`. No remote push, merge, or deployment.

- **Agora:** existing courtyard-facing 6/9 arches use a continuous dark-glass face, rounder arch trim and narrow vertical mullions instead of thick stacked glazing strips. The existing stair, rails, cross-path and two surrounding building footprints are unchanged. A small cantilevered shade is placed at the guarded side of the terrace, not in the middle of the walking path. The reference shows shade furniture; its current exact site position and measurements are unverified, so this is a restrained illustrative placement, not a precise replica.
- **Hawaii–Inha Park:** replace the generic cluster with a two-part gray name stone and a low circular stone planter. Use local text, not source textures or copied crest. The existing lawn and paths are unchanged; the two decorative props are placed outside the route network and have no new collision. The `인하의 비상` sculpture is a separate follow-up; do not interpret the removed generic cluster as a verified model.

References: [Agora photographs](https://shareit.kr/venue/3199) and [user field survey, pp. 27–32](https://drive.google.com/file/d/1SLA3BbhV222JMTA_GguS61xtE3j_4d_0/view#page=27). Reference images are not included in web assets.

## Verification

- Eight real Chromium WebGL2 renders: two regions, before/after, 1000×650 and 844×390. GL errors/context loss zero. Fixed cameras use the actual region renderers in an isolated scene, not the entire live world. No handset tested.
- Node regression: 103 checked, 101 pass, 2 pre-existing failures in the north-landmark frozen facility/route expectations. Both failures were reproduced at the first-pass commit. The patch does not rewrite those tests.
- SHA-256 over the navigation graph, Agora terrain data and ground-collision collections: `d7107f7ddd29435dad014b3c4666c4edc803b73318e1b2a66b09a9c26095ab23` both before and after.
