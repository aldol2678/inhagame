# What lies around the campus

`source.json` holds the streets, houses, grounds and greens around the campus and the green of
the ground between them. Only the anime look reads what is made of it
(`scripts/bake-anime-real-map.mjs` → `src/anime-canal/real-map-data.js`); today's campus does not.

- Streets, houses and grounds: Overture Maps 2026-12-16.0. Its data here come from
  [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL),
  some building outlines from Shi et al. ([CC BY 4.0](https://doi.org/10.5281/zenodo.8174931)).
- Greens: contains modified Copernicus Sentinel data 2026.

`source.json` and `real-map-data.js` are offered under the ODbL. The head of `source.json` names
the source of every row; `NOTICE.md` at the root of the repository has the full wording.
