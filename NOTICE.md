# Notices

Project code and generated QA assets: All Rights Reserved.
Original source mascot images, legacy character/equipment meshes, their design recipes and internal-pilot audio
are withheld. Except the Annyongi reconstruction below, included QA assets are independent flat-color cuboids and simple square sprites;
technical filenames and attachment names exist only for API compatibility. See ASSET_PROVENANCE.json.

The Google sign-in label identifies the authentication provider. Google is a trademark of Google LLC.
The unverified inline Google logo has been removed; no Google logo asset is redistributed.
No university or third-party endorsement is implied.

Retained OpenStreetMap source data: © OpenStreetMap contributors, Open Database License 1.0.
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/
OSM source geometry and identifiers retain their recorded provenance.

Retained government data attribution: Ministry of Land, Infrastructure and Transport (MOLIT),
VWorld / data.go.kr. The recorded WFS/building-registry acquisition is distinct from a SHP download.
Public-data catalog and acquisition metadata describe the applicable attribution and use conditions;
no blanket ODbL or open-source license is applied to other source material.
https://www.data.go.kr/data/15123970/openapi.do

Naver imagery, screenshots, observation notes and uncleared image-derived visual representations
are not licensed by this notice and must not be included in a release. Asset gate verifies replacements.

Original public QA layout treatment: OSM outlines, public factual location labels and the existing
game navigation/collision anchors were retained for compatibility. Image-specific facade
styles, shop dimensions/colors, courtyard cross-paving, garden beds and logo artwork are
replaced with uniform cuboids, neutral surfaces or regular procedural cells. These QA
objects do not claim to reproduce actual buildings or businesses. User-authored field-visit
contracts that were separately reviewed remain distinct from withheld third-party imagery.

## North landmarks and Agora photo-reference restoration

The bounded restoration of Building 5, the 60th Anniversary Hall and Agora Plaza
supersedes the original neutral presentation only where declared in
`apps/world/data/reality/north-landmark-restoration.provenance.json`.
New procedural geometry uses qualitative observations from public field photographs
and an official campus illustration. Source photographs, logos, watermarks, people,
photographic textures and the private field-reference PDF are not redistributed.
Web publication dates do not establish camera capture dates. Exact dimensions,
unseen elevations and the high-rise footprint fit remain unverified; these models
are approximate game representations, not surveyed architectural reproductions.
Existing ground footprints/approaches are retained. Two bounded elevated volumes
have matching rendering and collision, without changing ground navigation.

NPC public fixture: fictional batch IDs, SIM-prefixed student numbers and generated visual
profiles only. The fixture manifest explicitly disclaims human review/approval. No private
roster, review worksheet or private decision record is redistributed.

KayKit Furniture Bits 1.0: chair_A, table_medium, lamp_standing, shelf_B_large_decorated
geometry and furniturebits_texture.png by Kay Lousberg,
redistributed unmodified under Creative Commons Zero (CC0). This third-party asset retains
its own license rather than the project's All Rights Reserved terms.
Source: https://kaylousberg.itch.io/furniture-bits
License and file provenance: apps/world/assets/kaykit/furniture-bits/License.txt and README.md.

## Main Hall and Jeongseok field-reference observations

The Main Hall and Jeongseok library exterior refinements use architectural
observations from owner-supplied, 2026-10-01-labeled field references. Only newly
authored procedural geometry is included. Raw photos, PDFs, image textures,
identifiable people or plates, and institutional or contractor artwork are not
distributed. This is an illustrative exterior, not a survey, measured floor plan,
all-photo rights clearance, or trademark permission. The existing campus geometry
and collision authority remain unchanged. See
`docs/implementation/hall-library-main-integration.md` and
`apps/world/data/reality/hall-library-integration.provenance.json`.

## Central canal anime look (pilot)

The pilot look under `apps/world/src/anime-canal` is newly authored project work.
Its four data textures in `apps/world/assets/anime-canal` are drawn from random
numbers and simple shapes by `apps/world/scripts/bake-anime-canal-textures.py`.
Owner-supplied field photographs and the university's public autumn photo page
were looked at for colour, proportion and mood; no photograph, crop or
photographic texture is stored, sampled or distributed.
The colour table is the project's own and no particular animation title or studio
was used as a model. The apartment skyline is illustrative: the direction, height
and density of its tower groups follow the photographs only from west to south
(176 to 274 degrees, counted anticlockwise from east in campus coordinates), and
it does not depict identified buildings. Only the reflections in the water still
show it; the horizon itself is described in the next section.
The pictures in `docs/qa/anime-canal` are captures of the game itself.
See `docs/implementation/anime-canal-pilot-2026-12.md` and ASSET_PROVENANCE.json.

## Whole-campus anime look: open map and height data

The look for the whole campus is newly authored project work as well. Field,
official and aerial photographs were looked at to read shapes, colours, places and
heights; no photograph, crop or photographic texture is stored, sampled or
distributed. Where the streets, houses, greens and hills around the campus lie
comes from open data, cut, moved, simplified and redrawn for the game:

- Streets, areas and part of the house outlines: © OpenStreetMap contributors,
  Open Database License 1.0 (https://www.openstreetmap.org/copyright), by way of
  the Overture Maps Foundation, release 2026-12-16.0 (https://overturemaps.org).
  `apps/world/data/reality/evidence/surroundings/source.json` and
  `apps/world/src/anime-canal/real-map-data.js` are databases derived from it and
  are offered under the same license, and so are `far.json` beside the first and
  `apps/world/src/anime-canal/far-town-data.js` with the places, sizes and storeys
  of tall houses up to 6.6 km away. So are the shapes of the maps on the screen
  (`apps/world/src/anime-canal/atlas-data.js`), which are traced from the ground
  the game draws and name these sources on the map itself, and the places of the
  parked cars (`apps/world/src/anime-canal/car-data.js`), which are computed from
  the painted bays and those streets. The cars are invented: no real car, brand,
  number plate or owner is shown.
- Other house outlines: Shi et al., East Asian building dataset, Creative Commons
  Attribution 4.0 (https://doi.org/10.5281/zenodo.8174931,
  https://creativecommons.org/licenses/by/4.0/); changed as said above.
- Green land: contains modified Copernicus Sentinel data 2026.
- Hills and valleys (`apps/world/src/anime-canal/land-heights.js`), the land and
  the hills on the horizon (in `far-town-data.js` and `far.json`): produced using
  Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH
  2014-2018 provided under COPERNICUS by the European Union and ESA; all rights
  reserved. The organisations in charge of the Copernicus programme by law or by
  delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

Street widths, most storeys, the houses put on empty lots, the looks of the
neighbouring houses and the kinds of the new trees are estimates. The low houses
beyond the mapped streets are made up by rule, and 32 tall ones the map lacks were
measured in reference photographs. None of it claims to show particular homes or
businesses, and none of it is a survey.

## Annyongi 3D reconstruction review candidate

`apps/world/assets/annyongi-flight-v1.glb` is newly authored project geometry
based on Inha University's official Annyongi design and public orthographic views.
The character design is attributed to Inha University; no ownership transfer or
open license is asserted. No original image pixels or textures are redistributed.
Noncommercial reproduction permission is user-reported; this specific 3D design
has not been approved by the university. Design review is pending before release.
No official university operation, sponsorship or endorsement of INHA WORLD is implied.
Commercial use requires separate consultation. See ASSET_PROVENANCE.json and
`docs/implementation/annyongi-3d-redesign-01/DISCOVERY.md`.

ANNYONGI-FLIGHT-V2 adds project-authored deployable rounded cloud flight fans,
a compact tail, and game-only animation/readability adjustments. This is a game
adaptation of the referenced design, not an official university mascot revision.
See `docs/implementation/annyongi-flight-v2/README.md`.

The V2-FIX game adaptation adds three authored tail morph targets and a face counter-pitch hierarchy. See `docs/implementation/annyongi-flight-v2-fix/README.md`; the same character attribution and pending design approval apply.

## ambientCG Wood Floor 051

Wood Floor 051 1K Color, re-encoded as `WoodFloor051_Color_1K_Q30.webp`,
source: ambientCG (https://ambientcg.com/view?id=WoodFloor051), licensed under
Creative Commons Zero (CC0 1.0, https://ambientcg.com/info/license/).
The asset is not subject to the project's All Rights Reserved terms.
Source and derived SHA-256 values are documented in
`apps/world/assets/rooms/personal-v2/README.md`.

### Loading screen pictures

The campus and the walking Induck on the loading screen are pictures of the INHA WORLD game itself, taken with
`apps/world/scripts/capture-loading-scene.mjs`. They are not a survey, official university artwork or a university
endorsement. The files are recorded in ASSET_PROVENANCE.json.
