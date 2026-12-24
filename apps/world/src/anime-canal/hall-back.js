import { MAIN_HALL_APPROACH, hallPoint } from '../main-hall-approach.js';
import { between, ease, facetted, mix, thick } from './library-frame.js';

// The ground behind 본관 as it really lies, read from aerial photographs. A road
// runs along the foot of a bank, with cars on both sides. Between it and the house
// lie two paved terraces half a floor above the road; between these the great hall
// stands out to the rear. A bridge leads from the square before 2호관 into the upper
// floor of that hall, and below the bridge people walk through. On the western side
// a lane with parked cars goes down beside the house, on the eastern one a path,
// which climbs back to the road over a stair beside the lawn of 우남호 (aircraft.js).
// The house is a little deeper in the open map than in the photographs, so the
// terraces begin further back here and are not quite as wide.
//
// `u` runs along the front of the house from its middle, `b` backwards from it.
// Heights count from the lawns beside the canal. One unit is about two metres.
//
// In the flat game all of this is one plane. This module gives the hills (backLift,
// baked by scripts/bake-anime-lift.mjs) and how high people walk above them
// (backWalk) while the look is shown; the two together are the terraces.

const { frame } = MAIN_HALL_APPROACH;
export const backAt = (u, b) => hallPoint(u, -b);
export const backOf = (x, z) => { const { u, out } = frame.local({ x, z }); return [u - frame.length / 2, -out]; };
/** Rings in this frame as [x, z] pairs. */
export const backRing = points => points.map(([u, b]) => { const { x, z } = backAt(u, b); return [x, z]; });
const from0 = (u, b) => { const p = backAt(u, b), o = backAt(0, 0); return Object.freeze({ x: p.x - o.x, z: p.z - o.z }); };
/** The frame in the form of a wall, for things that stand in it. It is mirrored, its outside lies on the left: nothing may turn its corners round. */
export const BACK_LINE = Object.freeze({ at: backAt, along: from0(1, 0), out: from0(0, 1) });

/** The floor of both terraces, the yard and lane beside the house, the pits before its basement, and the square at the head of the bridge. */
export const FLOOR = 3.2, LANE = 1.85, PIT = 2.3, SQUARE = 5.3;
/** How high the road at the foot of the bank lies, from the junction to the lane past 인경호. */
export const lowerRoad = u => between([[-58, 2], [-47.8, 2.1], [-36, 2.2], [21, 2.25], [40.5, 2.65], [46, 2.72]], u);

/** The great hall as it is drawn, wider and deeper than the game has it: its sides and its front; the ledge along its walls and the raised middle of its roof; the roof before its doors, from side to side, to its edge, and from its underside to its top; the white box on it; and where the glass beside it ends. */
export const REAR = Object.freeze({ sides: Object.freeze([-9.1, 6.4]), front: 21, ledge: 8.6, raised: Object.freeze([-7.2, 4.75]), roof: 9.3, cover: Object.freeze([-7.8, 4.6]), edge: 22.85, porch: Object.freeze([8.1, 9.05]), box: Object.freeze({ us: Object.freeze([-3, 1.9]), bs: Object.freeze([20.5, 22.6]), top: 10.7 }), glass: 8.1 });
/** Where the terraces end: at the road, to both sides, at the pits along the house; `bed` is cut out of the eastern one. */
export const EDGE = 23.2;
export const WEST = Object.freeze({ side: -28.7, end: REAR.sides[0], pit: 12.85, corner: -13.5 });
export const EAST = Object.freeze({ side: 25.6, end: REAR.glass, pit: 12.85, corner: 14.6, recess: 11.1, bed: 21.2 });
/** Three stairs lead down to the road, over the edge of the terraces. */
export const STAIRS = Object.freeze([[-24.6, -22.7], [8.1, 10.5], [20.1, 22.4]].map(Object.freeze));
export const CLIMB = Object.freeze({ top: 22.1, foot: 23.6, steps: 12 });
export const TERRACES = Object.freeze({
  west: [[WEST.side, WEST.pit], [WEST.corner, WEST.pit], [WEST.corner, 9.56], [WEST.end, 9.56], [WEST.end, EDGE], [STAIRS[0][1], EDGE], [STAIRS[0][1], CLIMB.top], [STAIRS[0][0], CLIMB.top], [STAIRS[0][0], EDGE], [WEST.side, EDGE]],
  east: [[EAST.end, EAST.recess], [EAST.corner, EAST.recess], [EAST.corner, EAST.pit], [EAST.side, EAST.pit], [EAST.side, EAST.bed], [STAIRS[2][1], EAST.bed], [STAIRS[2][1], CLIMB.top], [STAIRS[2][0], CLIMB.top], [STAIRS[2][0], EDGE], [STAIRS[1][1], EDGE], [STAIRS[1][1], CLIMB.top], [EAST.end, CLIMB.top]]
});
/** Light falls into the basement through pits along the house; convex rings. */
export const PITS = Object.freeze([
  [[-27.2, 11.4], [WEST.corner - .1, 11.4], [WEST.corner - .1, WEST.pit - .08], [-27.2, WEST.pit - .08]], [[-15.27, 9.55], [WEST.corner - .1, 9.55], [WEST.corner - .1, 11.42], [-15.27, 11.42]],
  [[14.76, 11.66], [EAST.side - .08, 11.66], [EAST.side - .08, EAST.pit - .08], [14.76, EAST.pit - .08]], [[REAR.sides[1] - .1, 9.69], [14.8, 9.69], [14.8, EAST.recess - .08], [REAR.sides[1] - .1, EAST.recess - .08]]
].map(Object.freeze));

/** The bridge: its sides, the height of its floor, its underside and its walls; where it leaves the house, comes to rest, ends and meets the square; the sunken ramp between its last steps. */
export const BRIDGE = Object.freeze({ sides: Object.freeze([-4, 1.46]), deck: 4.85, under: 4.5, top: 5.22, house: 21, pier: 28.6, end: 32, head: 33.1, steps: 6, ramp: Object.freeze([-1.7, -.1]), out: 36.3 });
/** Four pillars carry the roof over its doors. */
export const PILLARS = Object.freeze({ at: Object.freeze([-7.44, -3.55, .35, 4.24]), b: 22.49, half: .36 });
/** The glass porch at the end of the bridge. */
export const DOORS = Object.freeze({ sides: Object.freeze([-3.1, -.1]), b: 22.1, high: 2.35 });

/** The path along the eastern side of the house and the stair at its end. */
export const PATH = Object.freeze({ line: Object.freeze([[28.35, -5], [28.35, 11.2], [27.4, 13.6], [27.4, 20.7]].map(Object.freeze)), half: .82, sides: Object.freeze([26.5, 28.3]), foot: 20.7, head: 23.2, low: 1.4, steps: 14 });
const pathLevel = b => between([[-5, 2.82], [-2, 2.55], [6, 1.9], [13, 1.5], [PATH.foot, PATH.low]], b);
/** The lane on the western side comes down from the road before the house. */
const laneLevel = b => mix(2.05, LANE, ease((b + 1.2) / 4));

// ----------------------------------------------------------------- the hills --

/** The ground beside the terraces: the road, and at their ends the lane and the path that climb up to it. */
function around(u, b) {
  const road = lowerRoad(u);
  if (u < -25.8) return mix(road, b < 20.6 ? laneLevel(b) : mix(LANE, road, ease((b - 20.6) / 2.2)), ease((-25.8 - u) / 1.6));
  if (u > 22.6) return mix(road, b < PATH.foot ? pathLevel(b) : mix(PATH.low, road, Math.min(1, (b - PATH.foot) / (PATH.head - PATH.foot))), ease((u - 22.6) / 1.6));
  return road;
}
/** Beside the bridge the bank starts at the road, under it behind the pier, and it ends at the square. */
const bankFoot = u => between([[-9, 29.9], [-8.2, 29.2], [-4.4, 29.2], [-3.8, 30.2], [1.3, 30.2], [1.9, 29.2], [5.9, 29.2], [6.4, 29.9]], u);
// The edge of the square is measured west of the bridge; east of it trees hide it, and it is taken to be the same.
export const SQUARE_EDGE = Object.freeze([[-7.2, 38.45], [-6.1, 37.7], [-5.1, 36.8], [-4.5, 35.4], [-4.3, 34.2], [-4.02, 33], [1.48, 33], [1.75, 34.2], [1.95, 35.4], [2.55, 36.8], [3.55, 37.7], [4.65, 38.45]].map(Object.freeze));
const bankHead = u => between([[-9, 38.6], [-7.8, 38.4], [-6.6, 37.5], [-5.6, 36.6], [-5, 35.2], [-4.6, 33.1], [2.05, 33.1], [2.45, 35.2], [3.05, 36.6], [4.05, 37.5], [5.25, 38.4], [8, 38.4]], u);
const nearBridge = u => u > -9 && u < 8;
function hills(u, b) {
  if (nearBridge(u) && b > bankFoot(u)) { const t = Math.min(1, (b - bankFoot(u)) / (bankHead(u) - bankFoot(u))); return mix(lowerRoad(u), SQUARE, mix(t, ease(t), .15)); }
  // The terraces lie on the hills; behind their walls these fall away, out of sight.
  return mix(FLOOR, around(u, b), Math.max(ease((b - 18.9) / 1.6), ease((u - 22.6) / 1.6), ease((-25.8 - u) / 1.6)));
}
function isBack(u, b) {
  if (u < -50 || u > 29.2) return false;
  if (u < -36.6) return b > 22 && b < 27.4;
  if (u < -27.3) return b > -1.2 && b < 30.4;
  if (u > 25.4) return b > -5 && b < 30.4;
  return b > 9.2 && b < (nearBridge(u) ? 38.6 : 30.4);
}
/** The height of the hills at a place of the campus, or null where other things decide. */
export function backLift(x, z) {
  const [u, b] = backOf(x, z);
  return isBack(u, b) ? hills(u, b) : null;
}
/** The hills as they are drawn. */
export const backGround = facetted((x, z) => hills(...backOf(x, z)));
const ground = (u, b) => { const { x, z } = backAt(u, b); return backGround(x, z); };

// ------------------------------------------------------- where people walk --

const within = (at, [low, high]) => at >= low && at <= high, slope = ([from, high], [to, low], at) => mix(high, low, Math.min(1, Math.max(0, (at - from) / (to - from))));
/** Steps are walked as slopes; what is drawn has the slope in the middle of every tread. */
export const stairLevel = (u, b) => slope([CLIMB.top, FLOOR], [CLIMB.foot, lowerRoad(u)], b);
export const bridgeLevel = (u, b) => slope([BRIDGE.end, BRIDGE.deck], [within(u, BRIDGE.ramp) ? BRIDGE.out : BRIDGE.head, SQUARE], b);
export const gardenStairs = (u, b) => slope([PATH.foot, PATH.low], [PATH.head, lowerRoad(u)], b);
const onBridge = (u, b) => within(u, BRIDGE.sides) && b > BRIDGE.house && b < (within(u, BRIDGE.ramp) ? BRIDGE.out : BRIDGE.head);
const STEP = .6;                       // whoever stands this little below the bridge stands on it
/** The height of whatever is raised above the hills, or null. Below the bridge people walk on the ground: `feet()` tells how high they are. */
export function backLevel(u, b, feet = () => 0) {
  if (onBridge(u, b) && (b > BRIDGE.pier || feet() > BRIDGE.deck - STEP)) return bridgeLevel(u, b);
  if (within(u, PATH.sides) && b > PATH.foot && b < PATH.head) return gardenStairs(u, b);
  if (b < 9.5 || b > CLIMB.foot || u < WEST.side || u > EAST.side) return null;
  if (b > CLIMB.top && STAIRS.some(sides => within(u, sides))) return stairLevel(u, b);
  if (b > EDGE || (u > WEST.end && u < EAST.end) || (u > STAIRS[2][1] && b > EAST.bed)) return null;
  return b > (u < WEST.corner ? WEST.pit : u < 0 ? 9.5 : u < EAST.corner ? EAST.recess : EAST.pit) ? FLOOR : null;
}
/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export function backWalk(x, z, feet) {
  const [u, b] = backOf(x, z);
  if (u < WEST.side || u > PATH.sides[1] || b < 9.5 || b > BRIDGE.out) return null;
  const level = backLevel(u, b, feet);
  return level === null ? null : level - backGround(x, z);
}

// ------------------------------------------------------ what nobody walks through --

const RAIL = .5, THIN = .07, TALL = 1.7;
const sides = ([u0, u1], from, to) => [[[u0, from], [u0, to]], [[u1, from], [u1, to]]];
/** Walls and railings as lines, each with the height it stands on. Those along the pits hold back whoever jumps. */
export const WALLS = Object.freeze([
  { id: 'west_pit', line: [[WEST.side, WEST.pit], [WEST.corner, WEST.pit], [WEST.corner, 9.6]], high: TALL },
  { id: 'west_end', line: [[-27.25, 11.35], [-27.25, WEST.pit]] }, { id: 'west_side', line: [[WEST.side, WEST.pit], [WEST.side, EDGE], [STAIRS[0][0], EDGE]] }, { id: 'west_front', line: [[STAIRS[0][1], EDGE], [WEST.end, EDGE], [WEST.end, REAR.front]] },
  { id: 'east_pit', line: [[EAST.end, EAST.recess], [EAST.corner, EAST.recess], [EAST.corner, EAST.pit], [EAST.side, EAST.pit]], high: TALL },
  { id: 'east_side', line: [[EAST.side, EAST.pit], [EAST.side, EAST.bed], [STAIRS[2][1], EAST.bed], [STAIRS[2][1], CLIMB.top]] }, { id: 'east_front', line: [[STAIRS[1][1], EDGE], [STAIRS[2][0], EDGE]] },
  { id: 'east_end', line: [[EAST.end, EAST.recess], [EAST.end, CLIMB.top]] }, { id: 'east_shut', line: [[EAST.side, 11.55], [EAST.side, EAST.pit]] },
  ...STAIRS.flatMap((pair, n) => sides(pair, CLIMB.top, CLIMB.foot).map((line, k) => ({ id: `stairs_${n}_${k}`, line, level: stairLevel }))),
  ...sides(PATH.sides, PATH.foot, PATH.head).map((line, k) => ({ id: `garden_${k}`, line, level: gardenStairs })),
  // Along the bridge to the square, and beside the ramp in it.
  ...sides(BRIDGE.sides, BRIDGE.pier, BRIDGE.head).map((line, k) => ({ id: `bank_${k}`, line, level: bridgeLevel })),
  ...sides(BRIDGE.ramp, BRIDGE.end, BRIDGE.out).map((line, k) => ({ id: `ramp_${k}`, line, level: () => SQUARE, high: .35 }))
].map(wall => Object.freeze({ level: () => FLOOR, high: RAIL, ...wall })));

const square = ([u, b], half) => [[u - half, b - half], [u + half, b - half], [u + half, b + half], [u - half, b + half]], rect = ([u0, u1], [b0, b1]) => [[u0, b0], [u1, b0], [u1, b1], [u0, b1]];
/** What stands on the terraces, in rectangles [from, to] along both ways, with its height above the floor. */
export const TABLES = Object.freeze({ high: .38, radius: .36, at: Object.freeze([[11.2, 15.6], [14.2, 16.4], [16.6, 17.3], [19.6, 17.2]].map(Object.freeze)) });
export const BENCHES = Object.freeze([[[12.3, 14.1], [19.35, 19.85]], [[16.2, 18], [19.55, 20.05]], [[-16.2, -13.7], [13.5, 13.95]]].map(Object.freeze));
/** Pergolas: a roof of slats on four posts, seats below. `side` tells its colour. */
export const PERGOLAS = Object.freeze([{ us: [10.25, 13.7], bs: [11.7, 13.95], red: false }, { us: [15.3, 17.5], bs: [13.4, 15.5], red: true }, { us: [19, 22.4], bs: [13.5, 15.4], red: false }].map(Object.freeze));
export const SKYLIGHT = Object.freeze({ us: Object.freeze([-18.4, -14.8]), bs: Object.freeze([15.1, 18.6]), kerb: .32, high: 1.15 });
export const BLOCK = Object.freeze({ us: Object.freeze([-26.5, -24.2]), bs: Object.freeze([15.9, 18]), high: 1 });
/** Long troughs with clipped shrubs along the edge, the covers of slats behind them, and beds outside the walls. */
export const TROUGHS = Object.freeze([[[-28.55, -25], [21.95, 23.1]], [[-22.3, -10.8], [21.75, 23.1]], [[11, 19.5], [21.6, 23.1]]].map(Object.freeze)), COVERS = Object.freeze([[[-20, -13.5], [20.9, 21.75]], [[11, 19.5], [21.05, 21.6]]].map(Object.freeze));
export const CORNER_BED = Object.freeze({ us: Object.freeze([STAIRS[2][1] + .1, 26.2]), bs: Object.freeze([EAST.bed + .06, 23.3]), top: 2.95 }), LANE_BED = Object.freeze({ us: Object.freeze([-34.6, -30.6]), bs: Object.freeze([20.8, 22.5]), top: 2.6 });
/** A cooling unit in the corner between the house, the terrace and the lane. */
export const UNIT = Object.freeze({ us: Object.freeze([-28.5, -27.6]), bs: Object.freeze([11.7, 12.55]), top: 2.75 });

/** How high the earth in the troughs and beds lies above the hills, for the plants in them; null everywhere else. */
export function backSoil(x, z) {
  const [u, b] = backOf(x, z), lies = ({ us, bs }) => within(u, us) && within(b, bs), bed = [CORNER_BED, LANE_BED].find(lies);
  return bed ? bed.top - .1 - backGround(x, z) : TROUGHS.some(([us, bs]) => lies({ us, bs })) ? FLOOR + .2 - backGround(x, z) : null;
}

const solid = (id, ring, low, high) => ({ id: `hall_back_${id}`, polygon: ring.map(([u, b]) => backAt(u, b)), minY: low, maxY: high }), TALL_HOUSE = 9;
/** The outline of the great hall as it is drawn. */
export const REAR_RING = Object.freeze(rect(REAR.sides, [9.56, REAR.front]).map(([u, b]) => Object.freeze(backAt(u, b))));
/** The outline of the whole house with it, for the maps; `ring` is that of the game. */
export const hallOutline = ring => [...ring.slice(0, 14), ...REAR_RING.slice(1), REAR_RING[0], ...ring.slice(18)];
/** It stands out further than in the game, on flat ground too. */
export const rearSolids = () => [
  solid('hall_west', rect([REAR.sides[0], -5.3], [9.5, REAR.front]), 0, TALL_HOUSE), solid('hall_front', rect([-5.4, REAR.sides[1]], [19.5, REAR.front]), 0, TALL_HOUSE),
  ...PILLARS.at.map((u, k) => solid(`pillar_${k}`, square([u, PILLARS.b], PILLARS.half), 0, TALL_HOUSE))
];

/** Everything else that is solid, as the obstacles the game knows: heights above the hills under it. */
export function backSolids() {
  const solids = [], add = (...one) => solids.push(solid(...one));
  /** Up to a height above the lawns; from the ground, or from another height where one can pass below. */
  const stands = (id, ring, top, foot = null) => { const under = ring.map(([u, b]) => ground(u, b)); add(id, ring, foot === null ? 0 : foot - Math.max(...under), top - Math.min(...under)); };
  for (const { id, line, level, high } of WALLS) for (let i = 1, n = 0; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]), parts = Math.max(1, Math.ceil(long / 1.2)), at = t => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    for (let k = 0; k < parts; k++, n++) { const a = at(Math.max(0, k / parts - .02 / long)), c = at(Math.min(1, (k + 1) / parts + .02 / long)); stands(`${id}_${n}`, thick(a, c, THIN), Math.max(level(...a), level(...c)) + high); }
  }
  // Between the great hall and the terrace lies a slope of glass.
  const w1 = REAR.sides[1], [d0, d1] = BRIDGE.sides;
  stands('hall_glass', rect([w1 - .12, EAST.end], [EAST.recess, 19.5]), 5.1); stands('hall_corner', rect([w1 - .12, EAST.end], [19.4, REAR.front]), 4.2);
  // The bridge: its floor overhead, its walls, the glass at its end, and the pier it rests on.
  stands('deck', rect([d0, d1], [REAR.front, BRIDGE.pier + .1]), BRIDGE.deck - .05, BRIDGE.under); stands('pier', rect([d0, d1], [BRIDGE.pier, BRIDGE.pier + .4]), BRIDGE.under);
  stands('doors', rect(DOORS.sides, [REAR.front, DOORS.b]), BRIDGE.deck + DOORS.high, BRIDGE.deck);
  for (const [k, u] of [d0 + THIN, d1 - THIN].entries()) for (let n = 0, long = (BRIDGE.pier - REAR.front) / 6; n < 6; n++) stands(`parapet_${k}_${n}`, thick([u, REAR.front + n * long], [u, REAR.front + (n + 1) * long + .02], THIN), BRIDGE.deck + RAIL, BRIDGE.under);
  // On the terraces.
  const on = (id, ring, high) => stands(id, ring, FLOOR + high);
  TABLES.at.forEach((p, k) => on(`table_${k}`, square(p, TABLES.radius), TABLES.high)); BENCHES.forEach(([us, bs], k) => on(`bench_${k}`, rect(us, bs), .22));
  PERGOLAS.forEach(({ us, bs }, k) => { us.flatMap(u => bs.map(b => [u + Math.sign(us[0] + us[1] - 2 * u) * .12, b + Math.sign(bs[0] + bs[1] - 2 * b) * .12])).forEach((p, n) => on(`pergola_${k}_${n}`, square(p, .07), 1.3)); });
  on('skylight', rect(SKYLIGHT.us, SKYLIGHT.bs), SKYLIGHT.high); on('block', rect(BLOCK.us, BLOCK.bs), BLOCK.high);
  TROUGHS.forEach(([us, bs], k) => on(`trough_${k}`, rect(us, bs), .3)); COVERS.forEach(([us, bs], k) => on(`cover_${k}`, rect(us, bs), .45));
  stands('corner_bed', rect(CORNER_BED.us, CORNER_BED.bs), CORNER_BED.top + .5); stands('lane_bed', rect(LANE_BED.us, LANE_BED.bs), LANE_BED.top); stands('unit', rect(UNIT.us, UNIT.bs), UNIT.top);
  return solids;
}

/** The open map, and the game with it, have the lower road closer to the house. Its corners there and where they really lie; the first of the ways below replaces the long line from the junction to the first of them. */
export const ROAD_MOVES = Object.freeze([[[-6.01, 23.94], [-6, 25.7]], [[5.01, 24.01], [5, 25.7]], [[40.49, 25.05], [40.5, 25.4]]].map(Object.freeze));
const WRONG_WAY = Object.freeze([[-47.77, 21.49], [-6.01, 23.94]]);
/** The pink path through the grove at the junction, where the game has a short road up to 2호관. */
export const GROVE_PATH = Object.freeze([[-46.8, 26.3], [-44.7, 29.3], [-43.5, 32.6], [-42.5, 35.6], [-41.4, 38.6], [-39.6, 40.4], [-35.6, 41]].map(Object.freeze));
/** A way of natural stone between the short road to 2호관 and the pond. */
export const POND_PATH = Object.freeze([[40.5, 28.8], [39.9, 31.4], [39.1, 34.6], [38, 38], [37.2, 41]].map(Object.freeze));
/** Where the guide leads people here; lines of the game that are no ways any more. */
export const NO_WAYS = Object.freeze([WRONG_WAY, Object.freeze([[-47.77, 21.49], [-35.4, 40.96]])]);
export const BACK_WAYS = Object.freeze([
  [[-47.77, 21.49], [-46.5, 24.2], [-42, 25.3], [-36, 25.7], [-6, 25.7]], [[-47.77, 21.49], ...GROVE_PATH, [-35.4, 40.96]], [[-23.65, 25.7], [-23.65, 21.4], [-23.65, 19.6]], [[9.3, 25.7], [9.3, 21], [9.3, 18.6], [21.25, 18.6], [21.25, 25.7]],
  [[27.4, 25.7], [27.4, 17], [28.35, 11.2], [28.35, -5], [28.35, -9.62]]
].map(Object.freeze));

/** A road of the open map as it really runs behind the house; every other line is left as it is. */
export function rightWay(line) {
  const [old, real] = [0, 1].map(k => ROAD_MOVES.map(move => move[k])), [from, to] = WRONG_WAY, way = backRing(BACK_WAYS[0]).slice(1, -1);
  const near = (p, [u, b]) => { const [pu, pb] = backOf(...p); return Math.hypot(pu - u, pb - b) < .3; };
  return line.flatMap((p, i) => {
    const before = line[i - 1], [u, b] = backOf(...p), along = !i ? [] : near(before, from) && near(p, to) ? way : near(before, to) && near(p, from) ? [...way].reverse() : [];
    return [...along, u > old[0][0] - .2 && u < old[2][0] + .2 && Math.abs(b - between(old, u)) < .3 ? backRing([[u, between(real, u)]])[0] : p];
  });
}
