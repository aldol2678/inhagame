# Inha World: pedestal-free procedural campus props
Source: [Drive collection (24 models)](https://drive.google.com/file/d/1ZKzMXKmlG_pVIiZnOJlrG1bwHVlrqPeq/view). The five standalone generators in `apps/world/src/campus-props/` match the package. Do not import a preview floor, implicit collision, the standalone PlayCanvas copy, or a GLB. Placement uses existing world X/Y/Z, Y up, with yaw in radians. Batches 01–02 export `buildPropBatch`; 03 exports `makeRouteProps`; 04/05 export `makeCampusProps` in separate modules.

## First live-in-branch placement
- P-07, 60th Anniversary Hall forecourt: replace the existing round placeholder at the existing position (no additional disk, no repositioning). Use the far mesh's upward faces only, clip each face to the existing plaza owner, and compress the decorative relief to y≈0.0283–0.0298. No added collision, ground slab, texture, or LOD transition. The plaza, two grates, road-wide detail, navigation and colliders are unchanged.
- The other 23 shapes are included as source, not world placements. In particular, do not make the banner or cones permanent. When testing the banner, reuse the existing P-06 `walkway_banner_bay`, and honor the explicit event flag. Do not substitute the rectangular utility cover for a grate without confirming a separate match. Retaining walls, furniture and signs need distinct anchor/clearance checks.
- Source dimensions are photo-derived estimates, not surveyed coordinates.

## Focused QA
`node --test apps/world/tests/campus-props-placement.test.mjs apps/world/tests/north-walkway.test.mjs`
The plaza check verifies old disk removal, clipped upper faces, flat height envelope, tones and geometry budget. Existing North Walkway tests exercise the player and Auto Move in both directions as well as existing prop clearances.

Isolated Chromium WebGL2 render of the actual paving at 1024×720 and 390×844: 379 → 441 triangles, same five material meshes, no WebGL errors. This is not a full-world boot or physical mobile performance test. The full-world smoke did not reach its readiness signal on the unchanged baseline within its 45-second limit in this environment.
