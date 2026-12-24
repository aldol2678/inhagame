import { BUILDINGS } from '../basic-campus.js';
import { LIBRARY_ENTRY_HEIGHT } from '../library-route-layout.js';
import { wallFrom } from './building-shapes.js';

// The ground before 정석학술정보관 as it really lies, read from aerial photographs:
// a broad paved terrace some five metres above the road. Two flights of stairs
// climb it on both sides of a rounded wall. To the north-east it goes on as a
// promenade until the road has risen to it, to the south-west a stepped way leads
// down to the road before 로스쿨관, past the garden (library-garden.js). The open map
// has the house about twelve metres off its real place; the terrace is laid out
// before the house, so it reaches the road sooner.
//
// `u` runs along the front from its south-western corner, `v` out to the road.
// Heights count from the lawns beside the canal. One unit is about two metres.
//
// The flat game has a stair of its own here. This module gives the hills under it
// (frontLift, baked by scripts/bake-anime-lift.mjs) and how high people walk above
// them (frontWalk) while the look is shown; the two together are the terrace.

const ring = BUILDINGS.find(({ id }) => id === 'bldg_jungseok').vertices;
/** The front of the house: `at(u, v)`. */
export const LIBRARY_LINE = wallFrom(ring[11], ring[4]);
export const frontAt = (u, v) => LIBRARY_LINE.at(u, v);
export function frontOf(x, z) {
  const { along, out } = LIBRARY_LINE, dx = x - ring[11].x, dz = z - ring[11].z;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}
/** Rings in the frame of the front as [x, z] pairs. */
export const frontRing = points => points.map(([u, v]) => { const { x, z } = frontAt(u, v); return [x, z]; });

const mix = (a, b, t) => a + (b - a) * t;
const ease = t => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };
/** Between stations [place, value], level beyond the first and the last. */
const between = (stations, at) => {
  const k = stations.findIndex(([place]) => place >= at);
  if (k < 1) return stations[k < 0 ? stations.length - 1 : 0][1];
  const [[a, low], [b, high]] = [stations[k - 1], stations[k]];
  return mix(low, high, (at - a) / (b - a));
};

/** The floor before the doors, its edge, and the level of the house: the ground that carries today's landing. */
export const TERRACE = Object.freeze({ floor: 2.85, house: 2.85 - LIBRARY_ENTRY_HEIGHT, edge: 4.15, south: -8.1, north: 74 });
/** The basement of the house stands out into the garden: how far, and where it ends. The terrace goes on over its roof. */
export const PODIUM = 3.6;
/** Its front lies square to the wall of the house, which the frame of the terrace does not quite; and its far end. */
const [side, end] = frontOf(ring[12].x, ring[12].z);
export const PODIUM_END = end + .02, podiumEdge = v => v * side / end - PODIUM;
/** The rounded wall in the middle, right before the doors. */
export const LOOKOUT = Object.freeze({ middle: 21.15, half: 4, bulge: .65 });
/** Both flights: where they begin and end along the front, at the top and at the foot. */
export const FLIGHTS = Object.freeze([[[9.15, 17.15], [5.95, 17.15]], [[25.15, 33.25], [25.15, 34.45]]].map(([top, foot]) => Object.freeze({ top: Object.freeze(top), foot: Object.freeze(foot) })));
export const FLIGHT = Object.freeze({ from: 4.2, to: 8.55, steps: 34, landing: 14, rest: .5 });
/** The stepped way down to the road, and the beds between it and the red strip: the upper one falls away from the terrace, below `step` they are level. */
export const WAY = Object.freeze({ from: .95, to: 3.05, foot: -24, drops: Object.freeze([[-24, .25], [-22.5, .36], [-17.6, .58], [-16.9, .9], [-12.5, .9], [-10.7, 1.87], [-9.9, 1.87], [-8.1, 2.85]].map(Object.freeze)) });
export const BED = Object.freeze({ south: -15.4, middle: -13.4, step: -9.9, north: -4.9, inner: 4.85, edge: 6.6, high: 2.95, low: 1.9 });
/** The ramp along the north-eastern side, where people walk up today: its sides, its foot and its head. */
export const RAMP = Object.freeze({ sides: Object.freeze([40.1, 41.35]), foot: -16.1, head: .7 });

/** The inner edge of the red strip beside the road, and how high the road lies there. */
export const stripEdge = u => between([[-18.5, 9.4], [-13.1, 8.26], [3.7, 8.85], [48.2, 8.62], [80.5, 8.07]], u);
export const roadLevel = u => between([[-25, .25], [-18.5, .1], [-13.1, .05], [3.7, 0], [48.2, 1.15], [49.5, 1.2], [80.5, 2.05]], u);

/** The wall between the stepped way and the garden, with two round holes: its line, where its top drops, and both tops. The steps beside it always stay below them. */
export const PARAPET = Object.freeze([[-12.4, 1], [-PODIUM, .1]].map(Object.freeze));
export const SCREEN = Object.freeze({ drop: -8.6, high: 3.45, low: 2.62 });
/** The side of the way towards the garden: along the wall, then level with the lawn. */
export const wayFrom = u => Math.min(WAY.from, between(PARAPET, u));
/** Where the terrace ends above the road. */
export const terraceEdge = u => TERRACE.edge + LOOKOUT.bulge * Math.max(0, 1 - ((u - LOOKOUT.middle) / LOOKOUT.half) ** 2);
/** The height of the paving, from the foot of the stepped way to the junction. */
export const pavingLevel = u => u < TERRACE.south ? between(WAY.drops, u) : between([[66, TERRACE.floor], [80, 2.08]], u);

// The hills under the paving. Before the doors it stands as far above them as people climb there today. At the south-western end they
// run on as low as the garden, out of sight, and towards its foot the way lies on them.
const UNDER = [[WAY.foot, .25], [-22.5, .28], [-18, .42], [-16.2, .8], [-12.6, .82], [-11.2, .62], [-PODIUM, .55]];
const base = u => u < 8 ? mix(between(UNDER, u), TERRACE.house, ease((u + 1) / 9)) : pavingLevel(u) - LIBRARY_ENTRY_HEIGHT * (1 - ease((u - 42) / 8));
/** The ground at the foot of the walls. */
export const wallFoot = u => u < -12 ? base(u) - .12 : between([[-12, base(-12) - .12], [-10.6, .75], [8.5, .7], [13, .45], [LOOKOUT.middle, roadLevel(LOOKOUT.middle) + .1], [30, .72], [33.4, 1.05], [36.6, 2], [74, 2], [80, 2.08]], u);
/** The lawn of the garden falls gently towards the road before 로스쿨관. */
export const lawnLevel = u => between([[WAY.foot, .25], [-PODIUM, .55]], u);
const besideHouse = v => mix(.55, TERRACE.house, ease((v + 17.5) / 15.5));

/** The hills at a point of the frame. */
function hills(u, v) {
  if (u > 37 && v < 0 && u < 43.4) return mix(besideHouse(v), base(u), ease((v + 2) / 2) * ease((u - 41.4) / 2));
  if (u < 0 && v < wayFrom(u)) return mix(lawnLevel(u), base(u), ease((v - wayFrom(u) + 3) / 3));
  // Behind the wall they fall well before its edge; past its end they carry the paving themselves.
  const past = ease((u - TERRACE.north) / 1.6), from = mix(2.3, 4.3, past), edge = mix(4.35, 6.2, past), near = base(u), foot = Math.min(near + 1, wallFoot(u));
  if (v <= from) return near;
  if (v <= edge) return mix(near, foot, ease((v - from) / (edge - from)));
  const t = Math.min(1, (v - edge) / (stripEdge(u) - .1 - edge));
  return mix(foot, roadLevel(u), t * (1.35 - .35 * t));
}
function isLaid(u, v) {
  if (u < -31 || u > 83 || v > (u < -18.5 ? 6.4 : 10)) return false;
  return v >= (u < -25.6 ? -30 : u < 0 ? -23.5 : u < 37 ? -6 : u < 43.4 ? -17.9 : -1.6);
}

/** The height of the hills at a place of the campus, or null where other things decide. */
export function frontLift(x, z) {
  const [u, v] = frontOf(x, z);
  return isLaid(u, v) ? hills(u, v) : null;
}

const known = new Map();                 // the corners of the ground, by place
function corner(x, z) {
  const key = x * 4096 + z;
  let height = known.get(key);
  if (height === undefined) { const [u, v] = frontOf(x, z); height = hills(u, v); known.set(key, height); }
  return height;
}
/** The hills as they are drawn: flat triangles between points one unit apart, every square cut from its low corner to its high one. */
export function frontGround(x, z) {
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, low = corner(i, j), high = corner(i + 1, j + 1), side = a > b ? corner(i + 1, j) : corner(i, j + 1);
  return low + Math.max(a, b) * (side - low) + Math.min(a, b) * (high - side);
}

/** The steps of a flight from the top down: where each begins and ends, and which part of the height is left. */
export const TREADS = Object.freeze((() => {
  const { from, to, steps, landing, rest } = FLIGHT, deep = (to - from - rest) / (steps - 1), out = [];
  for (let k = 1, v = from; k < steps; k++) { const end = v + deep + (k === landing ? rest : 0); out.push(Object.freeze([v, end, 1 - k / steps])); v = end; }
  return out;
})());
export const flightSides = ({ top, foot }, v) => { const t = Math.min(1, Math.max(0, (v - FLIGHT.from) / (FLIGHT.to - FLIGHT.from))); return [mix(top[0], foot[0], t), mix(top[1], foot[1], t)]; };
export const flightFoot = u => roadLevel(u) + .03;
export const flightLevel = (u, v) => { const { from, to } = FLIGHT, tread = TREADS.find(([, end]) => v < end); return mix(flightFoot(u), TERRACE.floor, v < from ? 1 : v >= to || !tread ? 0 : tread[2]); };

/** Whether one of the beds lies there, and how high its soil. */
const inBed = (u, v) => u <= BED.north && v <= BED.edge && (u >= TERRACE.south ? v > TERRACE.edge : u >= BED.middle ? v > WAY.to : u >= BED.south && v >= BED.inner);
export const bedLevel = (u, v) => u < BED.step ? BED.low : mix(BED.high, BED.low, Math.min(1, Math.max(0, (v - TERRACE.edge) / (BED.edge - TERRACE.edge))));
/** The height of whatever is raised above the hills at a point of the frame, or null. */
export function raisedLevel(u, v) {
  if (v > TERRACE.edge && v <= FLIGHT.to) for (const flight of FLIGHTS) { const [a, b] = flightSides(flight, v); if (u >= a && u <= b) return flightLevel(u, v); }
  if (inBed(u, v)) return bedLevel(u, v);
  if (u < TERRACE.south) return u >= WAY.foot && v >= wayFrom(u) && v <= WAY.to ? pavingLevel(u) : null;
  if (u > TERRACE.north || v > terraceEdge(u)) return null;
  return v >= (u < podiumEdge(v) ? wayFrom(u) : u < 0 ? PODIUM_END : u < RAMP.sides[0] ? -6 : u < 41.5 ? 0 : .28) ? pavingLevel(u) : null;
}
/** The ramp beside the house, as people walk it today, on the hills of the look. */
export const rampLevel = (u, v) => { const { x, z } = frontAt(u, v); return frontGround(x, z) + LIBRARY_ENTRY_HEIGHT * Math.min(1, Math.max(0, (v - RAMP.foot) / (RAMP.head - RAMP.foot))); };

/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export function frontWalk(x, z) {
  if (x < -50 || x > 30 || z < -50 || z > 48) return null;
  const [u, v] = frontOf(x, z);
  if (v < (u < 0 ? PODIUM_END : -6) || v > 8.6 || u < WAY.foot || u > TERRACE.north) return null;
  const level = raisedLevel(u, v);
  if (level !== null) return level - frontGround(x, z);
  return v > TERRACE.edge && u > BED.south ? 0 : null;
}

/** Where the guide leads people: up both flights, along the promenade and the stepped way, to a place before the doors. */
export const FRONT_DOOR = Object.freeze([LOOKOUT.middle, -.7]);
export const FRONT_WAYS = Object.freeze([
  [[11, 11.75], [11, 2.1]], [[31.3, 11.6], [31.3, 2.1]], [[81.7, 7.5], [79.2, 2.2], [66, 2.2], [31.3, 2.1], [LOOKOUT.middle, 2.1], [11, 2.1], [TERRACE.south, 2.05], [WAY.foot, 2.05], [-25.6, 2.05]], [[LOOKOUT.middle, 2.1], FRONT_DOOR]
].map(Object.freeze));

// ------------------------------------------------------ what nobody walks through --

const RAIL = .5, THIN = .07;
/** The walls and railings as lines in the frame, each with the height it stands on. */
export const WALLS = Object.freeze([
  // Around the beds and the terrace, from the stepped way to the stairs.
  { id: 'bed', line: [[TERRACE.south, WAY.to], [BED.step, WAY.to], [BED.step, BED.edge], [BED.north, BED.edge], [BED.north, TERRACE.edge]], level: (u, v) => bedLevel(Math.max(BED.step, u), v) },
  { id: 'low_bed', line: [[BED.step, WAY.to], [BED.middle, WAY.to], [BED.middle, BED.inner], [BED.south, BED.inner], [BED.south, BED.edge], [BED.step, BED.edge]], level: () => BED.low },
  { id: 'west_wall', line: [[BED.north, TERRACE.edge], [FLIGHTS[0].top[0], TERRACE.edge]], level: pavingLevel },
  { id: 'lookout', line: Array.from({ length: 13 }, (_, k) => { const u = LOOKOUT.middle + LOOKOUT.half * (k / 6 - 1); return [u, terraceEdge(u)]; }), level: pavingLevel },
  { id: 'east_wall', line: [[FLIGHTS[1].top[1], TERRACE.edge], [TERRACE.north, TERRACE.edge]], level: pavingLevel },
  // The sides of the stairs.
  ...FLIGHTS.flatMap(({ top, foot }, n) => [0, 1].map(side => ({ id: `stairs_${n}_${side}`, line: [[top[side], TERRACE.edge], [foot[side], FLIGHT.to]], level: flightLevel }))),
  // Above the garden: the wall with the round holes, the roof of the basement, the promenade.
  { id: 'screen', line: [PARAPET[0], [SCREEN.drop, between(PARAPET, SCREEN.drop)], PARAPET[1]], level: u => (u > SCREEN.drop ? SCREEN.high : SCREEN.low) - RAIL },
  { id: 'podium', line: [PARAPET[1], [podiumEdge(PODIUM_END), PODIUM_END], [0, PODIUM_END]], level: () => TERRACE.floor - .1 },
  { id: 'garden_rail', line: [[41.45, -.7], [41.5, .28], [50.4, .28]], level: pavingLevel }
].map(Object.freeze));
/** The covered ways on both sides of the doors: two rows of posts under a beam and a vault of green glass; heights above the floor. */
export const COLONNADE = Object.freeze({
  front: 3, back: 1.2, rows: Object.freeze([[-3.4, .7, 4.8, 8.9, 13, 17.1], [25.2, 29.3, 33.3, 37.4, 42.2, 45.5]].map(Object.freeze)), beam: Object.freeze([1.85, 2.58]), rise: .66
});
/** Low things to walk around: the two beds before the rounded wall, and the round bench where the promenade meets the road. */
export const SHRUBS = Object.freeze([-1, 1].map(side => Object.freeze([[3.62, 4.35], [1.9, 4.98], [2.5, 5.75], [3.12, 6.95], [3.62, 8.3]].map(([u, v]) => Object.freeze([LOOKOUT.middle + u * side, v])))));
export const BENCH = Object.freeze({ u: 77.7, v: 5, radius: 1.25, high: .24 });
/** Two beds of clipped hedges on the lawn across the road, with a paved half-moon between them. */
export const LAWN_BEDS = Object.freeze([Object.freeze({ from: 7.6, to: 17.6 }), Object.freeze({ from: 24.7, to: 36.4 })]);

const thick = ([u0, v0], [u1, v1], half) => { const long = Math.hypot(u1 - u0, v1 - v0), a = (v1 - v0) / long * half, b = (u1 - u0) / long * half; return [[u0 + a, v0 - b], [u1 + a, v1 - b], [u1 - a, v1 + b], [u0 - a, v0 + b]]; };
const outline = points => points.map(([u, v]) => frontAt(u, v));
/** Walls, railings and posts as the obstacles the game knows. */
export function frontSolids() {
  const solids = [], over = (u, v, level) => { const { x, z } = frontAt(u, v); return level(u, v) - frontGround(x, z); };
  for (const { id, line, level } of WALLS) for (let i = 1, n = 0; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]), parts = Math.max(1, Math.ceil(long / 1.2)), at = t => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    for (let k = 0; k < parts; k++, n++) {
      const a = at(Math.max(0, k / parts - .02 / long)), b = at(Math.min(1, (k + 1) / parts + .02 / long));
      solids.push({ id: `library_front_${id}_${n}`, polygon: outline(thick(a, b, THIN)), minY: 0, maxY: Math.max(0, over(...a, level), over(...b, level)) + RAIL });
    }
  }
  COLONNADE.rows.forEach((row, n) => row.forEach((u, k) => [COLONNADE.front, COLONNADE.back].forEach((v, side) => {
    const r = .16;
    solids.push({ id: `library_front_post_${n}_${k}_${side}`, polygon: outline([[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]]), minY: 0, maxY: LIBRARY_ENTRY_HEIGHT + COLONNADE.beam[1] });
  })));
  const low = (id, points, high) => solids.push({ id: `library_front_${id}`, polygon: outline(points), minY: 0, maxY: high });
  SHRUBS.forEach((ring, k) => low(`shrubs_${k}`, ring, .25));
  low('bench', Array.from({ length: 8 }, (_, k) => [BENCH.u + Math.cos(k * Math.PI / 4) * BENCH.radius, BENCH.v + Math.sin(k * Math.PI / 4) * BENCH.radius]), BENCH.high);
  return solids;
}
/** Today's guards, beds and cheeks stand in the way of the terrace; the ramp keeps its own up to the corner. */
export const isOldFront = ({ id, polygon }) => /^library_(balcony_guard|front_(shoulder|cheek|handrail)|forecourt_bed|upper_walk_[12]_guard)_/.test(id)
  || (id.startsWith('library_upper_walk_0_guard_') && polygon.some(({ x, z }) => frontOf(x, z)[1] > -.62));
