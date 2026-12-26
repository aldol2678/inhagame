import { FAR_TOWN } from './far-town-data.js';
import { wideHeight } from './land-heights.js';
import { LETTERS } from './real-map.js';
import { LAND, landHeight } from './town-plan.js';

// What stands and lies beyond the mapped land, out to 6.6 km: the lie of the land,
// the houses that rise out of the town, and the hills that close the horizon. All
// of it is measured (scripts/bake-anime-far-town.mjs); the low houses in between
// are not mapped and are made up in far-shader.js.

const { out, around, rings, land, towers, mast, hills } = FAR_TOWN;
const X = (LAND.minX + LAND.maxX) / 2, Z = (LAND.minZ + LAND.maxZ) / 2, WIDE = X - LAND.minX + LAND.reach, DEEP = Z - LAND.minZ + LAND.reach, ROUND = Math.PI * 2;
/** How far the mapped land reaches from its middle; `turn` counts clockwise from north. */
const rim = turn => Math.min(WIDE / Math.abs(Math.sin(turn)), DEEP / Math.abs(Math.cos(turn)));

/** The points of the far land: rings around the mapped land, the first along its rim. */
export const FAR_RINGS = rings.length + 1, FAR_AROUND = around;
const SEA = -5, WOODS = 21;                           // the level of the sea; above the other one the hills are wooded
/** Point `k` of ring `j` with its height. `kind` is 1 in the woods, whose height is that of the crowns, 0 in the town and -1 at sea. */
export function farPoint(j, k) {
  const turn = k / around * ROUND, edge = rim(turn), r = edge + (j && rings[j - 1]) * (out - edge), x = X + r * Math.sin(turn), z = Z + r * Math.cos(turn);
  const code = j ? LETTERS[land[(j - 1) * around + k % around]] : 1, y = !j ? wideHeight(x, z) : code ? ((code - 1) / 62) ** 2 * 110 - 10 : SEA;
  return { x, z, y, kind: code ? +(y > WOODS) : -1 };
}

/** Height of the land under whatever stands out there, or nearer. */
export function farHeight(x, z, heightAt) {
  const turn = (Math.atan2(x - X, z - Z) / ROUND + 1) % 1, edge = rim(turn * ROUND), s = (Math.hypot(x - X, z - Z) - edge) / (out - edge);
  if (s <= 0) return landHeight(x, z, heightAt);
  let j = 1;
  while (j < rings.length && rings[j - 1] < s) j++;
  const k = Math.floor(turn * around), f = turn * around - k, low = j > 1 ? rings[j - 2] : 0, t = Math.min(1, (s - low) / (rings[j - 1] - low));
  const [a, b] = [j - 1, j].map(i => farPoint(i, k).y * (1 - f) + farPoint(i, k + 1).y * f);
  return a + (b - a) * t;
}

const TONES = ['#efece2', '#e2d2b6', '#c6cbce', '#647589'], SIZES = [2048, 2048, 16, 16, 32, 32, 4];
/** The tall houses and the mast on the hill, as rows like those of townPlan(). */
export function farTowers() {
  const list = [];
  for (let at = 0; at < towers.length; at += 7) {
    let value = 0;
    for (let i = 6; i >= 0; i--) value = value * 64 + LETTERS[towers[at + i]];
    const [x, z, wide, deep, turn, floors, tone] = SIZES.map(size => { const v = value % size; value = (value - v) / size; return v; });
    list.push({ x: x * 3.2 - 3272, z: z * 3.2 - 3272, wide: 6 + wide * 4, deep: 6 + deep * 2, yaw: -turn / 32 * Math.PI, high: (8 + floors * 1.5) * 1.45 + 1, gable: false, wall: TONES[tone], roof: '#a9b0ae', front: 1, seed: at * .0137 % 1 });
  }
  const [x, z, top] = mast, high = top - farHeight(x, z);
  for (const [wide, up] of [[3.4, high * .4], [1.5, high - 2.3]]) list.push({ x, z, wide, deep: wide, yaw: .4, high: up, gable: false, wall: '#8f99a4', roof: '#8f99a4', front: 0, seed: .5 });
  return list;
}

/** How high the hills behind all this rise, in 32nds of a degree above -.3: two numbers a degree, the nearer row first, anticlockwise from east as the sky counts. */
export const farHills = () => Array.from({ length: 360 }, (_, i) => hills.map(row => LETTERS[row[(450 - i) % 360]]));
