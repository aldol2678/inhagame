// What stands and lies on the horizon, for the anime look:
//   node scripts/bake-anime-far-town.mjs [--check]
//
// Source: data/reality/evidence/surroundings/far.json (open map and elevation
// model, licences in its head). Of its tall houses this script keeps those that
// show most from over the campus, and packs them with the heights of the land
// and of the hills behind it into letters (far-town.js reads them).
//
// Measured: places, sizes, storeys, heights. Made up: the tones of the houses
// that were not seen in a photograph, one tone for all that stand together.
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../src/anime-canal/far-town-data.js', import.meta.url), KEEP = 640;
const { towers, photographed, mast, land } = JSON.parse(readFileSync(new URL('../data/reality/evidence/surroundings/far.json', import.meta.url), 'utf8'));
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', TONES = ['white', 'beige', 'grey', 'slate', 'glass'];
const clamp = (v, low, high) => Math.min(high, Math.max(low, Math.round(v)));

// ------------------------------------------------------------- what shows --

const MIDDLE = [64, 32], BINS = 3600;
/** The land under a far house, near enough to judge what it hides. */
const groundAt = (x, z) => {
  const dx = x - MIDDLE[0], dz = z - MIDDLE[1], turn = Math.atan2(dx, dz), edge = Math.min(384 / Math.abs(Math.sin(turn) || 1e-9), 352 / Math.abs(Math.cos(turn) || 1e-9));
  const s = (Math.hypot(dx, dz) - edge) / (land.out - edge), ring = Math.max(0, land.rings.findIndex(r => r >= s));
  return Math.max(-5, land.heights[ring][(Math.round(turn / Math.PI / 2 * land.around) + land.around) % land.around]);
};
const houses = towers.map(([, x, z, wide, deep, turn, floors]) => ({ x, z, wide, deep, turn, floors, low: groundAt(x, z), shown: 0 }));
// Seen from the ground nearly everything is hidden, so these eyes fly.
for (const [x0, z0, up] of [[10, -80, 40], [150, 10, 40], [40, 100, 40], [-90, -10, 40], [64, 20, 20], [64, 20, 90], [250, 150, 60], [-120, 80, 60]]) {
  const top = new Float64Array(BINS).fill(-90), away = ({ x, z }) => Math.hypot(x - x0, z - z0);
  for (const house of [...houses].sort((a, b) => away(a) - away(b))) {
    const far = away(house), at = Math.atan2(house.x - x0, house.z - z0), lean = at - Math.PI / 2 + house.turn * Math.PI / 180;
    const half = (Math.abs(house.wide * Math.sin(lean)) + Math.abs(house.deep * Math.cos(lean))) / 2 / far, rise = h => Math.atan2(house.low + h - up, far) * 180 / Math.PI;
    for (let bin = Math.round((at - half) * BINS / Math.PI / 2); bin <= (at + half) * BINS / Math.PI / 2; bin++) {
      const k = (bin + BINS * 2) % BINS, roof = rise(house.floors * 1.45 + 1);
      house.shown += Math.max(0, roof - Math.max(top[k], rise(7))) * 360 / BINS;
      top[k] = Math.max(top[k], roof);
    }
  }
}
const kept = houses.sort((a, b) => b.shown - a.shown || a.x - b.x || a.z - b.z).slice(0, KEEP);

// --------------------------------------------------------------- packing --

/** One tone for a whole estate: most are white, some beige, few grey or dark. */
const toneOf = (x, z) => { const v = Math.sin(Math.round(x / 130) * 12.9898 + Math.round(z / 130) * 78.233) * 43758.5453, p = v - Math.floor(v); return p < .6 ? 0 : p < .82 ? 1 : p < .95 ? 2 : 3; };
// Seven letters a house: x, z, width, depth, turn, storeys, tone. The first field sits lowest.
const SIZES = [2048, 2048, 16, 16, 32, 32, 4];
const word = ({ x, z, wide, deep, turn, floors, tone }) => {
  const fields = [(x + 3272) / 3.2, (z + 3272) / 3.2, (wide - 6) / 4, (deep - 6) / 2, turn / 180 * 32 % 32, (floors - 8) / 1.5, tone];
  let value = 0, text = '';
  for (let i = 6; i >= 0; i--) value = value * SIZES[i] + clamp(fields[i], 0, SIZES[i] - 1);
  for (let i = 0; i < 7; i++, value = Math.floor(value / 64)) text += LETTERS[value % 64];
  return text;
};
const rows = [...kept.map(house => ({ ...house, tone: toneOf(house.x, house.z) })), ...photographed.map(([x, z, wide, deep, turn, floors, tone]) => ({ x, z, wide, deep, turn, floors, tone: Math.min(3, TONES.indexOf(tone)) }))]
  .sort((a, b) => Math.hypot(a.x - MIDDLE[0], a.z - MIDDLE[1]) - Math.hypot(b.x - MIDDLE[0], b.z - MIDDLE[1]));
// One letter a height: A is the sea, the others climb from -10 to 100 with the square of their number.
const height = h => LETTERS[h < -50 ? 0 : 1 + clamp(Math.sqrt(Math.max(0, h + 10) / 110) * 62, 0, 62)];
const ridge = degrees => LETTERS[clamp((degrees + .3) * 32, 0, 63)];

const text = `// Written by scripts/bake-anime-far-town.mjs from data/reality/evidence/surroundings/far.json; do not edit by hand.
// Houses © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright), by way of Overture Maps 2026-12-16.0, some measured in our own photographs.
// Heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
export const FAR_TOWN = Object.freeze({
  // seven letters a tall house: place, width, depth, turn, storeys, tone
  towers: '${rows.map(word).join('')}',
  mast: ${JSON.stringify(mast)},
  // one letter a height, clockwise from north, on rings that lie this far on the way from the mapped land out to \`out\`
  out: ${land.out}, around: ${land.around}, rings: ${JSON.stringify(land.rings).replaceAll('0.', '.')},
  land: '${land.heights.map(ring => ring.map(height).join('')).join('')}',
  // how high the hills behind it rise, one letter a degree: 6.6 to 14 km away, then up to 48
  hills: ['${land.near.map(ridge).join('')}', '${land.far.map(ridge).join('')}']
});
`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('far-town-data.js is not what its source gives; run the script without --check'); process.exit(1); }
} else writeFileSync(OUT, text);
console.log(`${rows.length} tall houses of ${towers.length + photographed.length}, ${text.length} bytes; the last one kept shows ${kept.at(-1).shown.toFixed(2)} square degrees from ${8} places`);
