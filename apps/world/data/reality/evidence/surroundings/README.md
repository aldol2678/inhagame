# What lies around the campus

`source.json` holds the streets, houses, grounds and greens around the campus and the green of
the ground between them. Only the anime look reads what is made of it
(`scripts/bake-anime-real-map.mjs` → `src/anime-canal/real-map-data.js`); today's campus does not.

- Streets, houses and grounds: Overture Maps 2026-12-16.0. Its data here come from
  [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL),
  some building outlines from Shi et al. ([CC BY 4.0](https://doi.org/10.5281/zenodo.8174931)).
- Greens: contains modified Copernicus Sentinel data 2026.

`far.json` holds what stands on the horizon, up to 6.6 km away: tall houses, the lie of the land
and the hills behind (`scripts/bake-anime-far-town.mjs` → `src/anime-canal/far-town-data.js`).

- Tall houses: Overture Maps 2026-12-16.0, all of them © OpenStreetMap contributors, ODbL. 32 houses
  of three estates the map lacks, and the mast on the hill, were measured in reference photographs;
  the photographs themselves are not here.
- Land and hills: produced using Copernicus WorldDEM-30 (wording in `NOTICE.md`).

`source.json`, `real-map-data.js`, `far.json` and `far-town-data.js` are offered under the ODbL. The
heads of `source.json` and `far.json` name the source of every row; `NOTICE.md` at the root of the
repository has the full wording.
