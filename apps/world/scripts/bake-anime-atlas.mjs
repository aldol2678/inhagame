// Bakes the shapes of the ground for the maps of the anime look:
//   node scripts/bake-anime-atlas.mjs [--check]
//
// The maps on the screen show what the look draws. Lawns, lots, squares, courts
// and the crowns of the trees are therefore read from the ground and the plants
// of the look itself, not drawn a second time by hand. Streets, houses and names
// need no baking; src/anime-canal/atlas.js takes them from where they are kept.
import { readFileSync, writeFileSync } from 'node:fs';
import '../tests/helpers/use-vendored-playcanvas.mjs';
import { filled, opened, outlines, softened } from './anime-atlas-shapes.mjs';
import { area, simplify } from './anime-real-shapes.mjs';

const { nullApp } = await import('../tests/helpers/anime-canal-app.mjs');
const { pc, app } = await nullApp();
const { CampusChunkRenderer } = await import('../src/campus-chunk-renderer.js');
const { RenderChunkRegistry } = await import('../src/render-chunk-registry.js');
const { collectGround } = await import('../src/anime-canal/ground-tiles.js');
const { KIND } = await import('../src/anime-canal/ground-kinds.js');
const { layRoads } = await import('../src/anime-canal/road-plan.js');
const { CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps } = await import('../src/anime-canal/campus-map.js');
const { PLANT_DATA } = await import('../src/anime-canal/plant-data.js');
const { growPlants, unpackPlants } = await import('../src/anime-canal/plant-list.js');
const { PLANE_ROAD, towerRing } = await import('../src/anime-canal/tower-square.js');
const { finish } = await import('../src/anime-canal/steps.js');
const { realMap } = await import('../src/anime-canal/real-map.js');
const { EXTERIOR_WORLD_BOUNDS: WORLD_BOUNDS } = await import('../src/world-exterior-bounds.js');
const { loadLiftField } = await import('../src/anime-canal/lift.js');
const { landHeight } = await import('../src/anime-canal/town-plan.js');
const { ATLAS_SHEET, ATLAS_STEP } = await import('../src/anime-canal/atlas-shapes.js');
const { packRings } = await import('./anime-packing.mjs');

const OUT = new URL('../src/anime-canal/atlas-data.js', import.meta.url);
const { step } = CAMPUS_MAP, { minX, minZ, side } = ATLAS_SHEET, columns = Math.ceil(side / step), rows = columns, count = columns * rows;

const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const scene = layRoads(collectGround(new CampusChunkRenderer(app, campus, new RenderChunkRegistry()).base));
const { kind, look } = finish(surfaceSteps(scene));

// ------------------------------------------------------------- what is where --

const NONE = 255, names = ['open'], codeOf = name => { if (!names.includes(name)) names.push(name); return names.indexOf(name); };
const CITY = new Set(['#c5c0b3', '#cdc7b7']);      // between the houses of the town
const FIELDS = {
  square: ['#cbbfa4', '#ded9cc', '#bdb5a4', '#c7c0b0', '#b2ab99', '#cdc7b8', '#aaa290', '#6d675c', '#cbc6ba', '#ccd1d3', '#978b7f', '#a4988b', '#d3a79d', '#a9c6bd'], sand: ['#cfb182', '#dea271'], turf: ['#58a464', '#63ad6c', '#4b9a62', '#7cc49a', '#4fa583', '#63b08e', '#5fae86'], track: ['#d67a6f', '#d9857a', '#b9625f', '#da8267'], rose: ['#bd9c93', '#e39a94'],
  teal: ['#5fc5b8'], sage: ['#86b79b'], lime: ['#7dc96f', '#c9cf92', '#8fcf9f'], blue: ['#3c74d2', '#3f8fdc', '#4a93d8', '#73b3d6', '#8cc6f0']
};
const fields = new Map(Object.entries(FIELDS).flatMap(([name, paints]) => paints.map(paint => [paint, name])));
/** Large slabs lie like bricks, but they are grey. */
const isGrey = paint => { const rgb = [1, 3, 5].map(k => parseInt(paint.slice(k, k + 2), 16)); return Math.max(...rgb) - Math.min(...rgb) < 24; };
/** What a sheet of the ground is on the map; kerbs and painted lines take after what lies beside them. */
function classOf({ kind: own, paint, raised }) {
  if (fields.has(paint)) return codeOf(fields.get(paint));
  if (CITY.has(paint) && !raised) return 0;
  switch (own) {
    case KIND.grass: case KIND.soil: return codeOf('green');
    case KIND.asphalt: return codeOf('asphalt');
    case KIND.brick: return codeOf(isGrey(paint) ? 'square' : 'brick');
    case KIND.paving: case KIND.plaza: case KIND.setts: return codeOf('square');
    case KIND.court: throw new Error(`The map does not know the field ${paint}`);
    default: return NONE;
  }
}
const own = scene.paints.map(classOf), raw = new Uint8Array(count), green = codeOf('green'), wild = new Uint8Array(count);
/** The greens of the open data, row by row: a place lies in a ring when an odd number of its sides lie to the right. */
for (const { ring } of realMap().greens) for (let j = 0; j < rows; j++) {
  const z = minZ + (j + .5) * step, hits = [];
  ring.forEach(([ax, az], i) => { const [bx, bz] = ring.at(i - 1); if (az > z !== bz > z) hits.push((bx - ax) * (z - az) / (bz - az) + ax); });
  hits.sort((a, b) => a - b);
  for (let k = 0; k < hits.length; k += 2) for (let i = Math.max(0, Math.ceil((hits[k] - minX) / step - .5)); i < columns && minX + (i + .5) * step < hits[k + 1]; i++) wild[j * columns + i] = 1;
}
/** The ground of the campus is the one that is drawn; under the banks of 본관 none lies. Beyond it the land takes its greens from the open data. */
for (let k = 0; k < count; k++) {
  const x = minX + (k % columns + .5) * step, z = minZ + (Math.floor(k / columns) + .5) * step;
  if (x > WORLD_BOUNDS.minX && x < WORLD_BOUNDS.maxX && z > WORLD_BOUNDS.minZ && z < WORLD_BOUNDS.maxZ) {
    const at = Math.floor((z - CAMPUS_FRAME.minZ) / step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / step);
    raw[k] = kind[at] === NONE ? green : own[look[at]];
  } else raw[k] = wild[k] ? green : 0;
}
const seen = filled(raw, columns, rows, NONE);
// Strips too narrow for a map go to what lies beside them, so that nothing is left open.
const NARROW = { open: 2, green: 1.5, square: 1.5, asphalt: 1.5 }, kept = new Uint8Array(count).fill(NONE);
names.forEach((name, code) => {
  const mask = opened(seen.map(v => v === code ? 1 : 0), columns, rows, Math.round((NARROW[name] ?? 1) / step / 2));
  for (let k = 0; k < count; k++) if (mask[k]) kept[k] = code;
});
const classes = filled(kept, columns, rows, NONE);

const trees = new Float32Array(count);
for (const { x, z, radius, size } of growPlants(unpackPlants(Uint8Array.from(atob(PLANT_DATA), letter => letter.charCodeAt(0))))) {
  const r = radius * size, i0 = Math.max(0, Math.floor((x - r - minX) / step)), i1 = Math.min(columns - 1, Math.ceil((x + r - minX) / step));
  if (r < .8) continue;
  for (let j = Math.max(0, Math.floor((z - r - minZ) / step)); j <= Math.min(rows - 1, Math.ceil((z + r - minZ) / step)); j++) for (let i = i0; i <= i1; i++) {
    const at = j * columns + i, far = Math.hypot(minX + (i + .5) * step - x, minZ + (j + .5) * step - z);
    trees[at] = Math.max(trees[at], Math.min(1, Math.max(0, .5 + (r - far) / step)));
  }
}

// ------------------------------------------------------------------- shapes --

const place = ring => ring.map(([i, j]) => [minX + (i + .5) * step, minZ + (j + .5) * step]);
const shapes = (picture, { slack, least }) => outlines(picture, columns, rows).map(place).filter(ring => area(ring) > least)
  .map(ring => simplify(ring, slack, true)).filter(ring => ring.length > 2);
/** The outlines of one class. What lies lower on the map reaches a little under its neighbours, so that no seam shows. */
function classShapes(code, { slack = .22, least = 5, grow = true } = {}) {
  const mask = softened(classes.map(v => v === code ? 1 : 0), columns, rows, 2);
  return shapes(grow ? mask.map(v => Math.min(1, v * 4)) : mask, { slack, least });
}

const areas = {}, ORDER = ['green', 'square', 'sand', 'rose', 'sage', 'track', 'turf', 'teal', 'lime', 'blue', 'brick', 'asphalt'];
if (names.slice(1).some(name => !ORDER.includes(name))) throw new Error(`No place on the map for ${names.filter(name => !ORDER.includes(name))}`);
for (const name of ORDER) areas[name] = classShapes(names.indexOf(name), { grow: name !== 'asphalt' });
areas.trees = shapes(softened(trees, columns, rows), { slack: .32, least: 3.5 });

// ------------------------------------------------------- the lie of the land --

/** Where the land lies higher than each step of 2.5 metres above the canal, smoothed: a map shows slopes, not kerbs. */
const RISE = 1.25, GRAIN = 2, across = Math.ceil(ATLAS_SHEET.side / GRAIN), field = loadLiftField(), land = new Float32Array(across * across);
for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) land[j * across + i] = landHeight(ATLAS_SHEET.minX + (i + .5) * GRAIN, ATLAS_SHEET.minZ + (j + .5) * GRAIN, field.heightAt);
const slopes = softened(land, across, across, 14);
const heights = [];
for (let k = 1; ; k++) {
  const rings = outlines(slopes.map(v => .5 + (v - k * RISE)), across, across).map(ring => ring.map(([i, j]) => [ATLAS_SHEET.minX + (i + .5) * GRAIN, ATLAS_SHEET.minZ + (j + .5) * GRAIN]))
    .filter(ring => area(ring) > 60).map(ring => simplify(ring, .7, true)).filter(ring => ring.length > 2);
  if (!rings.length) break;
  heights.push(rings);
}

// -------------------------------------------------------------------- ways --

// Beside a road that the look draws from photographs (atlasWays() adds it) the open map's own line for it is left out.
const [READ_FROM, READ_TO] = towerRing(PLANE_ROAD), READ_REACH = 2.6;
const isReadAnew = (x, z) => {
  const dx = READ_TO[0] - READ_FROM[0], dz = READ_TO[1] - READ_FROM[1], t = Math.max(0, Math.min(1, ((x - READ_FROM[0]) * dx + (z - READ_FROM[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(READ_FROM[0] + dx * t - x, READ_FROM[1] + dz * t - z) < READ_REACH;
};
const asphalt = names.indexOf('asphalt'), paved = new Set(['asphalt', 'brick', 'square'].map(name => names.indexOf(name)));
/** Where a street of the open map is drawn on the ground of the look: stretches from-to, null where all of it is. */
function drawnStretches({ points, kind: use }) {
  const every = .5, on = [], walk = use === 'walk';
  const isDrawn = (x, z) => {
    if (use === 'lane' && isReadAnew(x, z)) return false;
    if (x < WORLD_BOUNDS.minX + 1 || x > WORLD_BOUNDS.maxX - 1 || z < WORLD_BOUNDS.minZ + 1 || z > WORLD_BOUNDS.maxZ - 1) return true;
    const a = Math.floor((x - minX) / step), b = Math.floor((z - minZ) / step);
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const there = seen[j * columns + i]; if (there === asphalt || walk && paved.has(there)) return true; }
    return false;
  };
  let s = 0;
  for (let i = 1, left = 0; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az);
    for (; left <= long; left += every) on.push([s + left, isDrawn(ax + (bx - ax) * left / long, az + (bz - az) * left / long)]);
    left -= long; s += long;
  }
  const parts = [], GAP = 6;
  for (const [at, is] of on) if (is) { if (parts.length && at - parts.at(-1)[1] <= GAP) parts.at(-1)[1] = at; else parts.push([at, at]); }
  if (parts.length === 1 && parts[0][0] <= GAP && parts[0][1] >= s - GAP) return null;
  return parts.filter(([from, to]) => to - from >= 8);
}
const ways = realMap().streets.flatMap((street, i) => {
  const parts = drawnStretches(street);
  return parts ? [[i, ...parts.flat().map(v => Math.round(v * 10))]] : [];
});
if (process.env.ATLAS_REPORT) for (const [i, ...parts] of ways) { const { name, kind: use, wide, own: ours, points } = realMap().streets[i]; console.log(i, name ?? '-', use, wide, ours ? 'own' : '', points.map(p => p.map(v => v.toFixed(0)).join(',')).join(' '), '| shown', parts.map(v => (v / 10).toFixed(0)).join(' ')); }

for (const [name, rings] of Object.entries(areas)) console.log(name.padEnd(14), String(rings.length).padStart(5), 'rings', String(rings.reduce((sum, ring) => sum + ring.length, 0)).padStart(6), 'points', rings.reduce((sum, ring) => sum + area(ring), 0).toFixed(0));
heights.forEach((rings, k) => console.log(`above ${((k + 1) * RISE * 2).toFixed(1)} m`.padEnd(14), String(rings.length).padStart(5), 'rings', String(rings.reduce((sum, ring) => sum + ring.length, 0)).padStart(6), 'points'));
const text = `// Made by scripts/bake-anime-atlas.mjs from the ground and the plants of the look; do not edit.
// Rings of [x, z] steps of ${ATLAS_STEP} campus units: see atlas-shapes.js.
export const ATLAS_DATA = Object.freeze({
${Object.entries(areas).map(([name, rings]) => `  ${JSON.stringify(name)}: '${packRings(rings)}'`).join(',\n')}
});
// The land above each step of ${RISE * 2} metres, counted from the lawns beside the canal.
export const ATLAS_HEIGHTS = Object.freeze([
${heights.map(rings => `  '${packRings(rings)}'`).join(',\n')}
]);
// Streets of real-map-data.js that the look draws in part only: their number, then stretches from-to in tenths.
export const ATLAS_WAYS = Object.freeze(${JSON.stringify(ways)});
`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('atlas-data.js is not what the ground of the look gives: run node scripts/bake-anime-atlas.mjs'); process.exit(1); }
} else { writeFileSync(OUT, text); console.log(text.length, 'bytes'); }
process.exit(0);
