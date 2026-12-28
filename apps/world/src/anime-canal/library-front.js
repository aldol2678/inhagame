import { OBSTACLES } from '../campus-layout.js';
import { LIBRARY_ENTRY_HEIGHT } from '../library-route-layout.js';
import { libraryApproachHeight } from '../roadview-layout.js';
import { DECK, fountainHills, fountainLevel, fountainSolids, isFountain, isOldGarden } from './fountain-garden.js';
import { between, DOOR_MOVE, ease, facetted, frontAt, frontOf, HOUSE_MOVE, LIBRARY_RING, mix, thick } from './library-frame.js';

export { frontAt, frontOf, frontRing, LIBRARY_LINE } from './library-frame.js';

// The ground before 정석학술정보관 as it really lies, read from eight aerial photographs: a broad paved terrace some five
// metres above the road. Two flights of stairs climb it on both sides of a rounded wall. To the north-east it goes on as a
// promenade until the road has risen to it, and as a deck beside the house; to the south-west a stepped way leads down to the
// road before 로스쿨관, past the garden.
//
// This gives the hills under it (frontLift) and how high people walk above them (frontWalk); the two together are the
// terrace. Places are in the frame of library-frame.js.

/** The floor before the doors, its edge at the stairs, that of the walls beside them, and the level of the house: the ground that carries today's landing. */
export const TERRACE = Object.freeze({ floor: 2.85, house: 2.85 - LIBRARY_ENTRY_HEIGHT, edge: 4.15, side: 5.7, south: -4.05, north: 73.2 });
/** The basement of the house stands out into the garden: how far, and where it ends. The terrace goes on over its roof. */
export const PODIUM = 4.15;
/** Its front lies along the wall of the house, which stands a little askew; and its far end. */
const corner = k => frontOf(LIBRARY_RING[k].x, LIBRARY_RING[k].z), [side, end] = corner(12), [near, first] = corner(11);
export const PODIUM_END = end + .02, podiumEdge = v => mix(near, side, (v - first) / (end - first)) - PODIUM, BASE = podiumEdge(.1);
/** The rounded wall in the middle, right before the doors. */
export const LOOKOUT = Object.freeze({ middle: 24.95, half: 4.09, bulge: .65 });
/** Both flights: where they begin and end along the front, at the top and at the foot. */
export const FLIGHTS = Object.freeze([[[12.95, 20.86], [9.75, 20.86]], [[29.04, 37.05], [29.04, 38.25]]].map(([top, foot]) => Object.freeze({ top: Object.freeze(top), foot: Object.freeze(foot) })));
export const FLIGHT = Object.freeze({ from: 4.2, to: 8.55, steps: 34, landing: 14, rest: .5 });
/** The stepped way down to the road, and the beds between it and the red strip: the upper one is level with the terrace, those below `step` lie lower. */
export const WAY = Object.freeze({ from: .95, to: 3.05, foot: -24, drops: Object.freeze([[-24, .25], [-21.35, .36], [-21.05, .48], [-19.05, .52], [-18.75, .64], [-16.35, .68], [-16.05, .8], [-8.45, .9], [-6.65, 1.87], [-5.85, 1.87], [-4.05, 2.85]].map(Object.freeze)) });
export const BED = Object.freeze({ south: -11.35, middle: -9.35, step: -5.85, north: -1.55, inner: 3.95, edge: 6, high: 2.88, low: 1.9 });
/** Trees in square beds behind the railing, one in every second field of the paving. */
export const ROW = Object.freeze({ v: 4.78, us: Object.freeze([1.65, 5.71, 9.78, 39.9, 43.85, 47.86, 51.8, 55.8, 59.8, 63.8, 67.8, 71.7]) });

/** The inner edge of the red strip beside the road, and how high the road lies there. */
export const stripEdge = u => between([[-18.5, 9.4], [-13.1, 8.26], [3.7, 8.85], [48.2, 8.62], [80.5, 8.07]], u);
export const roadLevel = u => between([[-25, .25], [-18.5, .1], [-13.1, .05], [3.7, 0], [48.2, 1.15], [49.5, 1.2], [80.5, 2.05]], u);

/** The wall between the stepped way and the garden, with two round holes: its line, where its top drops, and both tops. The steps beside it always stay below them. */
export const PARAPET = Object.freeze([[-8.35, 1], [BASE, .1]].map(Object.freeze));
export const SCREEN = Object.freeze({ drop: -4.55, high: 3.45, low: 2.62 });
/** The side of the way towards the garden: along the wall, then, from `bend` on, level with the lawn. */
export const wayFrom = u => Math.min(WAY.from, between(PARAPET, u)), bend = mix(PARAPET[0][0], PARAPET[1][0], (PARAPET[0][1] - WAY.from) / (PARAPET[0][1] - PARAPET[1][1]));
/** Where the terrace ends above the road: between the outer sides of the stairs, and beside them. */
export const [WEST, EAST] = FLIGHTS.map(({ top }, n) => top[n]), terraceEdge = u => u < WEST || u > EAST ? TERRACE.side : TERRACE.edge + LOOKOUT.bulge * Math.max(0, 1 - ((u - LOOKOUT.middle) / LOOKOUT.half) ** 2);
/** The height of the paving, from the foot of the stepped way to the junction. */
export const pavingLevel = u => u < TERRACE.south ? between(WAY.drops, u) : between([[66, TERRACE.floor], [80, 2.08]], u);

// The hills under the paving. Before the doors it stands as far above them as people climb there today. At the south-western end they
// run on as low as the garden, out of sight, and towards its foot the way lies on them.
const UNDER = [[WAY.foot, .25], [-21.35, .29], [-19.05, .42], [-16.35, .58], [-15.9, .7], [-8.55, .82], [-7.15, .62], [BASE, .55]];
export const promenadeHills = u => u < 12 ? mix(between(UNDER, u), TERRACE.house, ease((u - 3) / 9)) : pavingLevel(u) - LIBRARY_ENTRY_HEIGHT * (1 - ease((u - 44) / 6));
/** The ground at the foot of the walls. */
export const wallFoot = u => u < -8 ? promenadeHills(u) - .12 : between([[-8, promenadeHills(-8) - .12], [-6.6, .75], [-5, 1.07], [6.7, 1.07], [7.8, .75], [8.8, .24], [16.8, .4], [LOOKOUT.middle, roadLevel(LOOKOUT.middle) + .1], [33.8, .78], [38, .94], [40.6, 1], [41.6, 1.8], [42.6, 2.4], [66, 2.5], [TERRACE.north, 2.2], [80, 2.08]], u);
/** The lawn of the garden falls gently towards the road before 로스쿨관. */
export const lawnLevel = u => between([[WAY.foot, .25], [BASE, .55]], u);

/** The hills at a point of the frame. */
function hills(u, v) {
  if (v < 0 && u > (v < -17 ? 37 : 43.4)) return mix(.55, fountainHills(u, v, promenadeHills(u)), ease((u - (v < -17 ? 39.8 : 41.4)) / 2));         // on to the garden with the fountain
  if ((u < near || v < -7.5) && v < wayFrom(u)) return mix(lawnLevel(u), promenadeHills(u), ease((v - wayFrom(u) + 3) / 3));
  // Behind the walls they fall well before the edge; past their end they carry the paving themselves.
  const past = ease((u - TERRACE.north) / 1.6), wide = ease((Math.abs(u - LOOKOUT.middle) - 4.5) / 3), from = 2.3 + 3.15 * past, edge = 4.35 + 1.55 * wide + 1.3 * past, high = promenadeHills(u), foot = Math.min(high + 1, wallFoot(u));
  if (v <= from) return high;
  if (v <= edge) return mix(high, foot, ease((v - from) / (edge - from)));
  // Beside the stairs grass, nearly level, then boulders down to the road; its strip lies flat.
  const t = Math.min(1, (v - edge) / (stripEdge(u) - .9 + .8 * past - edge));
  return mix(foot, roadLevel(u), u < BED.south ? ease(t) : mix(t * (1.35 - .35 * t), Math.max(.38 * t, 1.93 * t - .93), wide * (1 - past)));
}
function isLaid(u, v) {
  if (isFountain(u, v)) return true;
  if (u < -31 || u > 83 || v > (u < -18.5 ? 6.4 : 10)) return false;
  return v >= (u < -25.6 ? -30 : u < near ? -24.8 : u < 43.4 ? -7.5 : -1.6);
}

/** The height of the hills at a place of the campus, or null where other things decide. */
export function frontLift(x, z) {
  const [u, v] = frontOf(x, z);
  return isLaid(u, v) ? hills(u, v) : null;
}

/** The hills as they are drawn. */
export const frontGround = facetted((x, z) => hills(...frontOf(x, z)));

/** The steps of a flight from the top down: where each begins and ends, and which part of the height is left. */
export const TREADS = Object.freeze((() => {
  const { from, to, steps, landing, rest } = FLIGHT, deep = (to - from - rest) / (steps - 1), out = [];
  for (let k = 1, v = from; k < steps; k++) { const end = v + deep + (k === landing ? rest : 0); out.push(Object.freeze([v, end, 1 - k / steps])); v = end; }
  return out;
})());
/** Both sides of a flight: straight as far as the walls beside it reach, then wider towards the foot. */
export const flightSides = ({ top, foot }, v) => { const t = Math.min(1, Math.max(0, (v - TERRACE.side) / (FLIGHT.to - TERRACE.side))); return [mix(top[0], foot[0], t), mix(top[1], foot[1], t)]; };
export const flightFoot = u => roadLevel(u) + .03;
export const flightLevel = (u, v) => { const { from, to } = FLIGHT, tread = TREADS.find(([, end]) => v < end); return mix(flightFoot(u), TERRACE.floor, v < from ? 1 : v >= to || !tread ? 0 : tread[2]); };

/** Whether one of the beds lies there. */
const inBed = (u, v) => u <= BED.north && v <= (u < BED.step ? BED.edge : TERRACE.side) && (u >= BED.middle ? v > WAY.to : u >= BED.south && v >= BED.inner);
/** The height of whatever is raised above the hills at a point of the frame, or null. */
export function raisedLevel(u, v) {
  if (v > TERRACE.edge && v <= FLIGHT.to) for (const flight of FLIGHTS) { const [a, b] = flightSides(flight, v); if (u >= a && u <= b) return flightLevel(u, v); }
  if (inBed(u, v)) return u < BED.step ? BED.low : BED.high;
  if (u < TERRACE.south) return u >= WAY.foot && v >= wayFrom(u) && v <= WAY.to ? pavingLevel(u) : null;
  if (u > TERRACE.north || v > terraceEdge(u)) return null;
  return v >= (u < podiumEdge(v) ? wayFrom(u) : u < near ? PODIUM_END : u < 44.6 ? -7 : u < DECK.side ? DECK.end : .28) ? pavingLevel(u) : null;
}

/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export function frontWalk(x, z) {
  if (x < -50 || x > 30 || z < -50 || z > 62) return null;
  const [u, v] = frontOf(x, z), garden = u > 43 ? fountainLevel(u, v, promenadeHills(u)) : null;
  if (garden !== null) return garden - frontGround(x, z);
  if (v > 8.6 || u < WAY.foot || u > TERRACE.north) return null;
  const level = raisedLevel(u, v);
  if (level !== null) return level - frontGround(x, z);
  // The steps of the rear door stand where the house does.
  if (v < -20 && v > -28 && u > 2 && u < 10) return libraryApproachHeight(x - HOUSE_MOVE[0], z - HOUSE_MOVE[1]);
  return v > TERRACE.edge && u > BED.south ? 0 : null;
}

/** Where the guide leads people: up both flights, along the promenade and the stepped way, to the doors, so near that the game offers to go in wherever it lets go of them. */
export const FRONT_DOOR = Object.freeze([LOOKOUT.middle, -3.3]), AT_DOOR = .85;
export const FRONT_WAYS = Object.freeze([
  [[14.8, 11.75], [14.8, 1.55]], [[34.9, 11.6], [34.9, 1.55]], [[81.7, 7.5], [79.2, 2.2], [66, 2.2], [51, 2.2], [49.9, 1.55], [34.9, 1.55], [LOOKOUT.middle, 1.55], [14.8, 1.55], [TERRACE.south, 2.05], [WAY.foot, 2.05], [-25.6, 2.05]], [[LOOKOUT.middle, 1.55], FRONT_DOOR]
].map(Object.freeze));

// ------------------------------------------------------ what nobody walks through --

/** The covered ways on both sides of the doors: two rows of posts under a beam and a vault of green glass; heights above the floor. */
export const COLONNADE = Object.freeze({
  front: 2.45, back: .65, rows: Object.freeze([[.63, 4.69, 8.77, 12.81, 16.86, 20.91], [28.94, 32.91, 36.89, 40.88, 44.83, 48.87]].map(Object.freeze)), beam: Object.freeze([1.85, 2.58]), rise: .66
});
const RAIL = .5, THIN = .07, POST = COLONNADE.front + .2;
/** The walls and railings as lines in the frame, each with the height it stands on. */
export const WALLS = Object.freeze([
  // Around the beds and the terrace, from the stepped way to the stairs.
  { id: 'bed', line: [[TERRACE.south, WAY.to], [BED.step, WAY.to], [BED.step, TERRACE.side]], level: () => BED.high },
  { id: 'low_bed', line: [[BED.step, WAY.to], [BED.middle, WAY.to], [BED.middle, BED.inner], [BED.south, BED.inner], [BED.south, BED.edge], [BED.step, BED.edge]], level: () => BED.low },
  { id: 'west_wall', line: [[BED.step, TERRACE.side], [WEST, TERRACE.side], [WEST, POST]], level: () => TERRACE.floor },
  { id: 'lookout', line: Array.from({ length: 13 }, (_, k) => { const u = LOOKOUT.middle + LOOKOUT.half * (k / 6 - 1); return [u, terraceEdge(u)]; }), level: pavingLevel },
  { id: 'east_wall', line: [[EAST, POST], [EAST, TERRACE.side], [TERRACE.north, TERRACE.side]], level: pavingLevel },
  // The sides of the stairs.
  ...FLIGHTS.flatMap(({ top, foot }, n) => [0, 1].map(side => ({ id: `stairs_${n}_${side}`, line: [[top[side], n === side ? TERRACE.side : TERRACE.edge], [foot[side], FLIGHT.to]], level: flightLevel }))),
  // Above the garden: the wall with the round holes, the roof of the basement, the promenade.
  { id: 'screen', line: [PARAPET[0], [SCREEN.drop, between(PARAPET, SCREEN.drop)], PARAPET[1]], level: u => (u > SCREEN.drop ? SCREEN.high : SCREEN.low) - RAIL },
  { id: 'podium', line: [PARAPET[1], [podiumEdge(PODIUM_END), PODIUM_END], [side, PODIUM_END]], level: () => TERRACE.floor - .1 },
  { id: 'garden_rail', line: [[44.8, DECK.end], [DECK.side, DECK.end], [DECK.side, .28], [50.45, .28]], level: pavingLevel }
].map(Object.freeze));
/** The canopy between the covered ways, before the doors: half its width, its middle, where it begins and ends before the wall of the house, and how its roof sags between the two edges as [place, height above the floor of the house]. */
export const CANOPY = Object.freeze({ half: 4.4, middle: LOOKOUT.middle, bend: Object.freeze([[.9, 5.6], [2, 5.26], [3.2, 5.18], [4.4, 5.38], [5.3, 5.66], [6.05, 5.98]].map(Object.freeze)), thick: .24, rim: .44, masts: Object.freeze([-2.1, 2.1]) });
/** Low things to walk around: the two beds before the rounded wall, of which the western one leaves room for the people who stand beside the stairs, and the round bench where the promenade meets the road. */
export const SHRUBS = Object.freeze([[[-3.45, 4.6], [-1.9, 4.98], [-2.5, 5.75], [-2.9, 6.55], [-3.45, 6.7]], [[3.62, 4.35], [1.9, 4.98], [2.5, 5.75], [3.12, 6.95], [3.62, 8.3]]].map(ring => Object.freeze(ring.map(([u, v]) => Object.freeze([LOOKOUT.middle + u, v])))));
export const BENCH = Object.freeze({ u: 76.1, v: 4.5, radius: 1.3, high: .24 });
/** Two beds of clipped hedges on the lawn across the road, with a paved half-moon between them. The first begins where the concrete of the road ends. */
export const LAWN_BEDS = Object.freeze([Object.freeze({ from: 10.9, to: 21 }), Object.freeze({ from: 29, to: 39.6 })]);

const outline = points => points.map(([u, v]) => frontAt(u, v));
/** The house, its roofs and the steps of its rear door, which the game has where the open map has the house. */
const isHouse = ({ id }) => /^bldg_jungseok$|^library_(entry_canopy|overhanging_roof|upper_pavilion|rear_side_)/.test(id);
/** They at their real place, with walls, railings and posts, as the obstacles the game knows, and all that stands in the garden with the fountain. */
export function frontSolids() {
  const solids = OBSTACLES.filter(isHouse).map(({ id, polygon, minY, maxY }) => { const [dx, dz] = id.endsWith('canopy') ? DOOR_MOVE : HOUSE_MOVE; return { id: `${id}_placed`, polygon: polygon.map(({ x, z }) => ({ x: x + dx, z: z + dz })), minY, maxY }; }), over = (u, v, level) => { const { x, z } = frontAt(u, v); return level(u, v) - frontGround(x, z); };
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
  // The camera stays below the canopy, as people do.
  const { half, middle, bend } = CANOPY, wall = corner(7)[1], [from, to] = [bend[0], bend.at(-1)].map(([v]) => wall + v);
  solids.push({ id: 'library_front_canopy', polygon: outline([[middle - half, from], [middle + half, from], [middle + half, to], [middle - half, to]]), minY: Math.min(...bend.map(([, y]) => y)) - CANOPY.thick, maxY: Math.max(...bend.map(([, y]) => y)) });
  const low = (id, points, high) => solids.push({ id: `library_front_${id}`, polygon: outline(points), minY: 0, maxY: high });
  SHRUBS.forEach((ring, k) => low(`shrubs_${k}`, ring, .25));
  low('bench', Array.from({ length: 8 }, (_, k) => [BENCH.u + Math.cos(k * Math.PI / 4) * BENCH.radius, BENCH.v + Math.sin(k * Math.PI / 4) * BENCH.radius]), BENCH.high);
  return [...solids, ...fountainSolids((u, v) => { const { x, z } = frontAt(u, v); return frontGround(x, z); }, promenadeHills)];
}
/** Today's guards, beds and cheeks stand in the way of the terrace, and the walls of today's garden in that of the new one. */
export const isOldFront = ({ id }) => /^library_(balcony_guard|front_(shoulder|cheek|handrail)|forecourt_bed|upper_walk_\d_guard)_/.test(id) || isHouse({ id }) || isOldGarden({ id });
