import { campusReliefHeight } from '../campus-relief.js';
import { HALL_LANE } from './campus-ways.js';
import { between, facetted, mix, thick } from './library-frame.js';
import { within } from './real-map.js';
import { ANNEXE, COLUMNS, CORNER, DOOR_PILLARS, EAST, END, FIFTH, FOURTH, LANDINGS, PIERS, PILLARS, PINK, SHAFT, THIRD, TIER, TOP, WALLS, WEST, WING, endRing, hallAt, hallOf, landingRing, shaftEnd, spiralAt, spiralOf } from './student-hall.js';
import { gallerySolids, YARD_FLOORS, yardHigh } from './student-yard.js';

// Before 학생회관, read from the same photographs as the house. A pale curved band at the
// edge of the square leads down seven low steps to the shops, whose dark glass stands half
// a storey deep behind beige piers and under the edge of the terrace; beside the steps a
// ramp winds down between low walls. The broad stair climbs from the square over a landing
// to the terrace, and that landing goes on around the tip of the pink wall as a court in
// front of the wing, with its own low steps towards the pond and a fan of steps up to the
// terrace. A narrow stair in the south-west leads up beside the tall end. The yard before the
// wing, beyond the passage, is planned in student-yard.js.
//
// Places are metres in the frame of the building (student-hall.js). Heights count here from
// the lawns beside the canal. The square of the look lies as high as it always did; the
// rooms of the game lie half a unit lower than that, which is as deep as the shops can lie
// without new floors: really it is a third deeper. How high people walk is given as slopes
// over the middle of the treads.

const P = spiralAt, clamp = t => Math.min(1, Math.max(0, t)), freeze = rows => Object.freeze(rows.map(Object.freeze));
/** The floor of the rooms, the square, the court at the stair and the terrace. */
export const FLOOR = 2.8, SQUARE = 3.3, COURT = 3.8, DECK = FLOOR + TIER.terrace[1];
/** Before the shops people stand level with the slabs of the rooms behind them. */
export const SUNK = FLOOR + .04;

/** A line through some points with rounded corners, `parts` pieces between two of them. */
const smooth = (points, parts = 2) => points.flatMap((p, i) => {
  const next = points[i + 1];
  if (!next) return [p];
  const before = points[i - 1] ?? p, after = points[i + 2] ?? next;
  return Array.from({ length: parts }, (_, k) => { const t = k / parts; return [0, 1].map(n => .5 * (2 * p[n] + (next[n] - before[n]) * t + (2 * before[n] - 5 * p[n] + 4 * next[n] - after[n]) * t * t + (3 * p[n] - before[n] - 3 * next[n] + after[n]) * t ** 3)); });
});
/** How far a place lies from a line of points. */
const awayFrom = (line, x, z) => Math.min(...line.slice(1).map(([c, d], i) => {
  const [a, b] = line[i], dx = c - a, dz = d - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a - dx * t, z - b - dz * t);
}));

// ------------------------------------------------------------- the terrace --

/** The edge of the terrace with its parapet, from the head of the broad stair along it and round to the stair in the south-west. */
export const EDGE = freeze([P(1.4, 8.25), P(8.6, 8.25), [-14.8, 25.4], [-14.5, 18.5], [-19.1, 10], [-28.1, 5.8], [-35.35, 5], [-35.35, -2.3]]);
/** The broad stair: its two sides, the first riser at the square, its landing, the last riser at the terrace. */
export const STAIR = Object.freeze({ sides: Object.freeze([.4, 8.25]), low: 6.2, rest: 5, head: 1.7, flight: Object.freeze({ many: 12, run: .3 }) });
/** The upper edge of the court, which carries on the lower flight of that stair, and its risers. */
export const COURT_EDGE = freeze([P(STAIR.low, 8.25), P(STAIR.low, .4), [6, 31], [26.6, 31], [28.2, 29.7], [34.2, 29.7], [36.9, 27.6]]);
export const COURT_STEPS = Object.freeze({ many: 8, run: .29 });
/** That edge moved out by `by` metres. */
export const courtLine = by => COURT_EDGE.map((p, i) => {
  const dirs = [[i - 1, i], [i, i + 1]].filter(([a, b]) => a >= 0 && b < COURT_EDGE.length).map(([a, b]) => { const [x, z] = COURT_EDGE[a], [u, v] = COURT_EDGE[b], long = Math.hypot(u - x, v - z); return [-(v - z) / long, (u - x) / long]; });
  const [nx, nz] = dirs.length > 1 ? [dirs[0][0] + dirs[1][0], dirs[0][1] + dirs[1][1]] : dirs[0], reach = dirs.length > 1 ? by * 2 / (nx * nx + nz * nz) : by;
  return [p[0] + nx * reach, p[1] + nz * reach];
});
/** The fan of steps from the court up to the terrace on the other side of the pink wall, from its lowest riser to the highest one. */
export const FAN = Object.freeze({ low: freeze([[8.6, 28.2], [11.2, 29.7], [19.6, 29.7], [23.7, 26.4]]), high: freeze([[11.7, 24.8], [12.5, 25.7], [17.6, 25.9], [18.66, 24.8]]), many: 13 });
/** The terrace on that side, and the opening in the pink wall between both sides. */
export const PLATFORM = [P(-3.75, -.4), ...FAN.high, [16.2, 22.4], [16.05, 17]], GATE = Object.freeze([-12.3, -5.5]);
/** The stair in the south-west: from side to side, the first riser, how it climbs, where its landing ends. */
export const SIDE_STAIR = Object.freeze({ xs: Object.freeze([-38.2, -35.6]), foot: 3.1, flight: Object.freeze({ many: 18, run: .3 }), back: -3.9 });

// --------------------------------------------------------- the sunken front --

/** The curved steps: the outer edge of the pale band before them, the first riser and the last one, all from the ramp to the wall at the southern end. */
export const BAND = smooth([[-19.3, 23.3], [-20.3, 19.6], [-22.6, 15.1], [-26, 12.2], [-29.5, 10.4], [-33.1, 9.3], [-35.3, 9.1]]);
export const CURVE = Object.freeze({
  high: smooth([[-17.4, 23.3], [-18.1, 20.2], [-19.6, 16.7], [-21.7, 13.2], [-24.9, 10.7], [-28.3, 8.8], [-31.8, 7.7], [-35.3, 7.2]]),
  low: smooth([[-15.75, 23.3], [-16.4, 19.6], [-17.9, 15.8], [-20.3, 12], [-23.9, 9.3], [-27.6, 7.3], [-31.5, 6.1], [-35.3, 5.6]]), many: 7
});
/** One riser of these steps: 0 is the first below the square. */
export const curveLine = k => CURVE.high.map(([x, z], i) => { const [u, v] = CURVE.low[i], t = k / (CURVE.many - 1); return [mix(x, u, t), mix(z, v, t)]; });
/** The wall that closes the sunken walk in the south, as high above the square as the walls of the ramp. */
export const END_WALL = freeze([[-35.35, 2.8], [-35.35, 9.1]]), LOW_WALL = .45;
/** The ramp: its outer wall, the one between its two lanes and round their western end, the wall under the terrace and how it goes on beyond it. */
export const RAMP = Object.freeze({
  outer: freeze([[-5.5, 25.8], [-9.4, 29.1], [-18.3, 29.2]]), middle: freeze([[-10.4, 27.6], [-18.2, 27.4], [-19.5, 26.8], [-20.1, 25.4], [-19.6, 24], [-18.3, 23.45], [-15.6, 23.45]]),
  inner: freeze([[-8.4, 25.75], [-14.75, 25.75]]), tail: freeze([[-14.75, 25.75], [-17.8, 25.75]]),
  bed: freeze([[-6.1, 25.95], [-8.3, 26.1], [-8.4, 27.9]])
});
/** Where the ramp lies half way: at the end of the outer lane, and of the inner one. */
const TURN = 3.07, BEND = 2.9;
/** The glass of the shops with the door between its second and third place, in the middle of two of the piers before it. */
export const GLASS = freeze([[-12.5, 25.6], [-12.35, 17.8], [-15.66, 11.7], [-16.77, 9.64], [-17.5, 8.3], [-27.5, 3.65], [-35.25, 2.77]]), GLASS_DOOR = 2;
export const SHOP_PIERS = freeze([[-13.1, 21.7], [-13.7, 17.3], [-16.2, 13.3], [-19.1, 9.6], [-22.4, 6.8], [-26.6, 4.9], [-31, 3.9]]);
/** Under the round part of the terrace the ground is closed. */
export const CLOSED = [[-12.35, 11.45], [-12.35, 17.8], [-12.5, 25.6], P(8.6, 8.4), P(1.2, 8.4), P(1.2, .3), P(-12.6, .3), [16, 11.45]];

/** A window beside the room in the corner of the terrace, papered from inside. */
export const PAPERED = freeze([[-4, 17.8], [-5.76, 14.9]]);

// ----------------------------------------------------------------- the hills --

/** The passage under the wing falls from the court to the doors of the rooms and climbs again behind them. */
export const PASSAGE = Object.freeze({ xs: Object.freeze([28.6, 38.2]), from: 26.8, laid: 15.5 });
export const passage = z => between([[-4.5, FLOOR], [11.5, FLOOR], [PASSAGE.from, COURT]], z);
/** The court ends towards the yard in a low wall that goes on beside this passage until the yard is as high; its corners and its top. */
export const YARD_WALL = Object.freeze([[36.9, 27.6], [38.2, 26.8], [38.2, 22.5], [38.2, 18.5]].map(at => Object.freeze({ at, high: passage(at[1]) + .4 })));
/** Where the hills carry the rooms, as far around them as one square of the hills reaches. */
const ROOMS = [[-34, 4.6], [-28.3, 5.2], [-18.9, 9.6], [-16.5, 12.4], [29.5, 12.4], [29.5, -25.3], [16.9, -25.3], [16.9, -27.9], [-20.9, -27.9], [-20.9, -23.4], [-34, -23.4]];
const FRONT = [[-41.5, -7.5], [-41.5, 8.5], [-36, 13.5], [-30, 15.5], [-26.3, 19], [-24.5, 23], [-24.5, 29], [-21, 32.2], [-9, 32.6], [-4, 36.2], [35.4, 36.2], [37.6, 39.2], [44, 40.4], [77, 40.4], [77, -1.2], [41, -1.2], [41, -4.5], [-33, -4.5], [-33, -7.5]];
/** The yard behind the wing, at the passage as low as that and the rooms, and beyond C호관 as high as the way beside the wing; towards that house it reaches as far into it as the hills need to climb unseen. */
const YARD = [[29.5, -4.5], [41, -4.5], [41, 1], [77, 1], [77, -6.4], [65.6, -7], [62.4, -10.7], [60, -10.6], [45.9, -10.1], [33.5, -23.5], [29.5, -25.3]];
const boxOf = ring => [0, 1].flatMap(n => [Math.min, Math.max].map(pick => pick(...ring.map(p => p[n]))));
const FAR = 90, MIDDLE_AT = hallAt(0, 0), farOff = (x, z) => Math.hypot(x - MIDDLE_AT.x, z - MIDDLE_AT.z) > FAR / 2;
/** The lane behind the house: its heights at parts of its way, and where its last and longest part begins; two aerial photographs show where it runs, the heights are drawn between those of the streets at both ends. */
export const LANE_HEIGHTS = freeze([[0, 3.5], [.325, 3.45], [.55, 3.75], [1, 5.35]]);
const [LANE_FROM, LANE_TO] = HALL_LANE.slice(-2).map(place => hallOf(...place)), LANE_HALF = 2.9, BANK_ENDS = [-34, 29.5];
/** Behind the corner of C호관 the bank goes on until it is as high as the bed along that house: where this ends, the back of the house, and the heights of the bed there. */
const BED = Object.freeze({ to: 33, behind: -26.2, heights: freeze([[-33.2, 5.52], [-30, 5.45], [-29, 5.2], [-28, 4.8], [-26.2, 3.9]]) });
/** Behind the tall end, whose floor lies as high as the square, the ground falls evenly to that of the rooms; its heights where that begins. */
const SIDE = freeze([[-34, -18.6], [-38.6, -18.6], [-38.6, -25.5], [-34, -27.5]]), SIDE_HEIGHTS = freeze([[-26, 3.36], [-24, 3.32], [-22, SQUARE]]);
/** Metres from a place behind the rooms to the edge of that lane, and the height of the lane there. */
const toLane = (u, v) => { const t = (u - LANE_FROM[0]) / (LANE_TO[0] - LANE_FROM[0]); return [v - mix(LANE_FROM[1], LANE_TO[1], t) - LANE_HALF, between(LANE_HEIGHTS, mix(.325, 1, t))]; };
/** The bank between the rooms and that lane rises evenly. */
const onBank = (u, v) => v < -4.5 && u > BANK_ENDS[0] && (u < BANK_ENDS[1] || u < BED.to && v < BED.behind) && !within([u, v], ROOMS) && toLane(u, v)[0] > 0;
/** Is it here that the ground before the house, under its rooms or behind them is planned? */
export const atHall = (x, z) => { if (farOff(x, z)) return false; const p = hallOf(x, z); return within(p, FRONT) || within(p, ROOMS) || within(p, YARD) || within(p, SIDE) || onBank(...p); };
function level(x, z) {
  if (within([x, z], SIDE)) return mix(level(BANK_ENDS[0] + .01, z), between(SIDE_HEIGHTS, z), (BANK_ENDS[0] - x) / (SIDE[0][0] - SIDE[1][0]));
  if (onBank(x, z)) { const [far, high] = toLane(x, z), near = awayFrom([...ROOMS, ROOMS[0]], x, z); return mix(mix(FLOOR, high, near / (near + far)), between(BED.heights, z), clamp((x - BANK_ENDS[1]) / (BED.to - BANK_ENDS[1]))); }
  if (x > 47) return FLOOR + yardHigh(x);
  // The step from the square down to the passage lies inside the closed wall beside it.
  if (x > 29.5 || x > 26 && z > 12.4 && z < PASSAGE.from) return Math.min(SQUARE, mix(passage(z), SQUARE, clamp((x - PASSAGE.xs[1]) / 6)));
  return within([x, z], ROOMS) ? FLOOR : SQUARE;
}
/** Behind the rooms and beside them, up to the wing, the house does not hold the ground at the height of the square. */
export const behindRooms = (x, z) => { if (farOff(x, z)) return false; const [u, v] = hallOf(x, z); return v < -4.5 && u > BANK_ENDS[0] && u < 41.6; };
/** The hills under it all; what the game's own low humps add is taken off. */
const hills = (x, z) => level(...hallOf(x, z)) - campusReliefHeight(x, z);
/** The height of the hills at a place of the campus, or null where other things decide. */
export const hallLift = (x, z) => atHall(x, z) ? hills(x, z) : null;
/** The hills as they are drawn. */
export const hallGround = facetted(hills);

// ------------------------------------------------------- where people walk --

/** The height on a flight `d` metres after its first riser. */
const climb = (d, { many, run }, low, high) => mix(low, high, clamp((d + run / 2) / (run * many)));
/** How far a place lies on the way from one line to another, 0 to 1. */
const share = (from, to, x, z) => { const a = awayFrom(from, x, z), b = awayFrom(to, x, z); return a / (a + b || 1); };
const { sides: [near, far], low: LOW, rest, head } = STAIR, REACH = COURT_STEPS.run * COURT_STEPS.many - COURT_STEPS.run / 2, [west, east] = SIDE_STAIR.xs;
const floors = rows => Object.freeze(Object.fromEntries(Object.entries(rows).map(([name, [ring, at]]) => [name, Object.freeze({ ring, box: boxOf(ring), at })])));
/** Every floor before the house: its ring and the height at a place of it. Those of the stairs are slopes. */
export const FLOORS = floors({
  sunk: [[...CURVE.low, [-35.35, 0], [-26.5, 1], [-15.8, 6], [-14.4, 8.4], [28.6, 8.4], [28.6, 11.5], [-12.3, 11.5], [-12.45, 25.7], [-15.5, 25.7], [-15.5, 23.3]], () => SUNK],
  curve: [[...CURVE.high, ...[...CURVE.low].reverse()], (x, z) => mix(SQUARE, SUNK, share(CURVE.high, CURVE.low, x, z))],
  outer: [[[-18.3, 27.4], [-18.3, 29.2], [-9.4, 29.1], [-10.4, 27.6]], x => mix(SQUARE, TURN, clamp((x + 18.3) / 7.9))],
  turn: [[[-10.4, 25.7], [-10.4, 27.6], [-9.4, 29.1], [-5.5, 25.8]], () => TURN],
  inner: [[[-10.4, 25.7], [-10.4, 27.6], [-18, 27.4], [-18, 25.7]], x => mix(BEND, TURN, clamp((x + 18) / 7.6))],
  bend: [[[-18, 27.4], [-19.5, 26.8], [-20.1, 25.4], [-19.6, 24], [-18.3, 23.4], [-15.5, 23.4], [-15.5, 25.7], [-18, 25.7]], x => mix(SUNK, BEND, clamp((-15.5 - x) / 2.5))],
  court: [[P(LOW, far), P(LOW, near), ...COURT_EDGE.slice(2), [38.2, 26.8], [28.6, 26.8], [28.6, 24], [23.7, 24], ...[...FAN.low].reverse(), P(.6, -.4), P(rest, -.4), P(rest, near), P(rest, far)], () => COURT],
  courtSteps: [[...COURT_EDGE, ...courtLine(REACH).reverse()], (x, z) => climb(awayFrom(COURT_EDGE, x, z), COURT_STEPS, COURT, SQUARE)],
  stair: [[P(rest, far), P(rest, near), P(head, near), P(head, far)], (x, z) => climb(rest - spiralOf(x, z)[0], STAIR.flight, COURT, DECK)],
  fan: [[...FAN.low, ...[...FAN.high].reverse()], (x, z) => mix(COURT, DECK, (share(FAN.low, FAN.high, x, z) * (FAN.many - 1) + .5) / FAN.many)],
  terrace: [[P(head, near), P(head, far), P(8.6, 8.25), ...EDGE.slice(2, 7), [EDGE[7][0], SIDE_STAIR.back], [-29.6, SIDE_STAIR.back], [-29.6, -1.9], [-14.4, -1.9], [-14.4, -1.5], [28.6, -1.5], [28.6, -.1], [31, -.1], [31, 12.35], [16.05, 12.35], P(-12.6, near)], () => DECK],
  platform: [PLATFORM, () => DECK], gate: [[P(GATE[0], -.5), P(GATE[0], .5), P(GATE[1], .5), P(GATE[1], -.5)], () => DECK],
  side: [[[west, SIDE_STAIR.foot], [east, SIDE_STAIR.foot], [east, SIDE_STAIR.back], [west, SIDE_STAIR.back]], (x, z) => climb(SIDE_STAIR.foot - z, SIDE_STAIR.flight, SQUARE, DECK)],
  sill: [[[east - .1, SIDE_STAIR.foot - 5.3], [EDGE[7][0] + .1, SIDE_STAIR.foot - 5.3], [EDGE[7][0] + .1, SIDE_STAIR.back], [east - .1, SIDE_STAIR.back]], () => DECK],
  // Its lower part has no slabs of its own; listed here so that nobody who walks there under the terrace is taken for standing on that.
  passage: [[[28.6, -.2], [28.6, PASSAGE.from], [38.2, PASSAGE.from], [38.2, -.2]], (x, z) => passage(z)],
  ...Object.fromEntries(Object.entries(YARD_FLOORS).map(([name, [ring, high]]) => [name, [ring, (x, z) => FLOOR + high(x, z)]]))
});
const ALL_FLOORS = Object.values(FLOORS);
/** Nobody climbs more than this with one step. */
const STEP = .35;
/** How high people walk here above the flat ground plan of the game, or null: on the highest floor they can step on, else on the lowest one. `feet()` tells how high they stand. */
export function hallWalk(x, z, feet = () => -Infinity) {
  if (farOff(x, z)) return null;
  const [u, v] = hallOf(x, z);
  let low = Infinity, high = -Infinity, reach = null;
  for (const { ring, box: [a, b, c, d], at } of ALL_FLOORS) {
    if (u < a || u > b || v < c || v > d || !within([u, v], ring)) continue;
    const y = at(u, v);
    low = Math.min(low, y);
    if (y > high && y <= (reach ??= feet() + STEP)) high = y;
  }
  return low === Infinity ? null : (high > -Infinity ? high : low) - hallGround(x, z);
}
/** Behind the rooms of the game and beside their round end no door leads in: there they end before the walls of the look, half a metre from them. */
const noDoor = (u, v) => u < (v > -3.4 ? -30.7 : -29.1) || v < (u > 14.3 ? -20.2 : u < -18.3 ? -19.5 : -24.7);
/**
 * The rooms, the cafeteria and the doors between them keep the walk of the game (student-center-runtime.js), which knows nothing of the
 * walls that stand here. Everything around them is decided here: whether it is, at a place of the campus, for feet that stand so high above the ground plan of the game.
 */
export function beforeRooms(x, z, feet) {
  const [u, v] = hallOf(x, z);
  if (v > 9.5 || u < east) return true;
  if (feet < 1.3) return noDoor(u, v) || v > between([[-36, 1.4], [-27.1, 2.5], [-16.6, 7.4], [-15.4, 9.5]], u);
  return v > (u < -29.6 ? -4.2 : u < -14.5 ? -1.8 : 2.45);
}

// ------------------------------------------------------ what nobody walks through --

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], square = ([x, z], half) => rect(x - half, x + half, z - half, z + half);
/** Tube rails on posts, with the height each post stands at: two down the curved steps, one in the middle of the broad stair, one up the fan. */
export const RAIL = .46, RAILS = freeze([
  [[[-16.7, 16.1], SUNK], [[-19.5, 17.4], SQUARE]], [[[-24.7, 8.4], SUNK], [[-26.3, 10.6], SQUARE]],
  [[P(rest + .3, 4.4), COURT], [P(rest, 4.4), COURT + .09], [P(head, 4.4), DECK], [P(head - .3, 4.4), DECK]], [[[15.1, 29.9], COURT], [[15.2, 25.7], DECK]]
]);
/** Tables with four chairs on the boards along the parapet, each with its turn; and where a chair stands, from one side of its seat to the other. */
export const TABLES = freeze([[-11.6, 20.7, .1], [-13.1, 15.8, .5], [-16.1, 11.7, .5], [-19, 8.1, .35], [-25.2, 5.2, .15]]);
export const seatOf = ([x, z, turn], k) => { const a = turn + k * Math.PI / 2, c = Math.cos(a), n = Math.sin(a); return [[x + c * 1.15 - n * .22, z + n * 1.15 + c * .22], [x + c * 1.15 + n * .22, z + n * 1.15 - c * .22]]; };
/** Slim lamps along the parapet, a round pillar before the passage to the stair in the south-west, two bollards and a box before the ramp. */
export const LAMPS = freeze([[-13.9, 24.6], [-13.8, 19], [-16, 14.8], [-18.7, 9.8], [-23.2, 7.6], [-27.9, 5.3], [-34.7, 4.4]]), PILLAR = Object.freeze([-33.9, -1.8]), BOLLARDS = freeze([[-9.4, 29.75], [-10.4, 29.8]]), BOX = Object.freeze([-8.7, -7.9, 29.7, 30.3]);
/** The terrace ends over the passage under the wing in a parapet, which turns the corner to the block beside the stair. */
export const TERRACE_ENDS = freeze([[30.75, 31.1, 1, 12.3], [28.6, 30.75, 12, 12.3]]);
/** Its outline on the maps: every floor and the terrace people walk on, without the stairs before it. */
const OUTLINE = [
  [-45, 1.4], [-38.4, 1.4], [-38.2, 3.1], [-35.35, 3.1], [-35.35, 5], ...EDGE.slice(2, 6).reverse(), P(8.6, 8.25), P(1.4, 8.25), P(1.4, 3.2), P(5.2, 3.2), P(7.5, 2.2), P(8.35, 0), P(7.5, -2.2), P(5.2, -3.2), P(1, -3.2), ...FAN.high, [20.8, 27], [37.8, 27.1], [48.1, 37.6], [67.2, 37.6], [66.9, 26.1], [72.9, 26.1], [72.6, 19.3], [66.2, 19.3],
  [66.2, -1.9], [41.6, -1.7], [41.6, -4.5], [30.3, -4.5], [30.3, -20.3], [25.3, -20.3], [25.3, -26.8], [22.9, -26.8], [22.9, -29], [-19.9, -29], [-19.9, -20.6], [-29.6, -20.6], [-29.6, -18.6], [-38.2, -18.6], [-38.2, -20.9], [-44.5, -21.3]
];
export const studentOutline = () => OUTLINE.map(([x, z]) => hallAt(x, z));
/** The planter before the cafeteria, shorter than that of the game: the wall behind the terrace begins beside it. */
export const PLANTER = Object.freeze({ xs: Object.freeze([-14.4, -.9]), zs: Object.freeze([-.1, 2.3]) });

/** What stands in the way, as the obstacles the game knows. The hills under it are half a unit higher before the rooms than below them. */
export function studentSolids({ hills = true } = {}) {
  const solids = [], put = (id, ring, minY, maxY) => solids.push({ id: `student_hall_${id}`, polygon: ring.map(place => hallAt(...place)), minY, maxY });
  const { terrace, third, fourth, fifth, top, wing } = TIER, line = (id, points, half, minY, maxY) => points.slice(1).forEach((q, k) => put(`${id}_${k}`, thick(points[k], q, half), minY, maxY));
  if (hills) front(put, line);
  put('west', WEST, 0, third[0]); put('end', endRing(8), 0, END.low); put('east', EAST, 0, wing[0]);
  put('middle_side', [[16, 11.45], [16.2, 22.4], [20.8, 26.9], [23.7, 26.85], [23.7, 11.45]], -.5, wing[0]); put('middle', [[23.7, 11.45], [23.7, 24], [28.6, 24], [28.6, 11.45]], -.5, wing[0]);
  // The decks, and the rooms between them behind their walls.
  put('third', THIRD.ring, third[0], third[1]); put('fourth', FOURTH.ring, fourth[0], fourth[1]); put('fifth', FIFTH.ring, fifth[0], fifth[1]); put('top', TOP, top[0], top[1]); put('wing', WING, wing[0], wing[1]);
  put('rooms_third', [...WALLS.third, [-38.4, -18], [30, -18], [30, 6], [16.2, 6]], third[1], fourth[0]); put('rooms_fourth', [...WALLS.fourth, [-38.4, -14], [34, 1.6], [33.7, 6.8], [17.4, 6.2]], fourth[1], fifth[0]); put('rooms_top', TOP, fourth[1] + 1, top[0]);
  // The stair around the pink wall is one body from the underside of its lowest landing on; its lowest flight stands on the ground.
  const [lowest] = LANDINGS, { half, inner, high, tips } = PINK, wall = (s0, s1) => [P(s0, half), P(s0, -half), P(s1, -half), P(s1, half)];
  put('stair', [P(-4.8, -3.1), ...landingRing(lowest, 0, 6), P(-4.2, 3.1)], lowest.under - .5, LANDINGS[2].top);
  put('stair_foot', [P(2.6, -3.05), P(2.6, -half), P(-3.75, -half), P(-3.75, -3.05)], -.5, lowest.top);
  put('pink', wall(GATE[1], tips[0][2]), -.6, high); put('pink_gate', wall(GATE[0], GATE[1]), third[0] - .5, high); put('pink_foot', wall(GATE[0], GATE[1]), -.6, 1.45); put('pink_inner', wall(inner, GATE[0]), -.6, high);
  put('shaft', [...SHAFT.body, ...shaftEnd(0, 180, 4).reverse()], third[1], SHAFT.high); put('shaft_foot', shaftEnd(30, 150, 4), 0, third[1]);
  put('core', rect(23, 30, -13.5, -6.5), 0, third[0]); put('back', rect(-19.9, 22.9, -29, -25.2), 0, third[0]); gallerySolids(put, { hills });
  put('annexe', ANNEXE.tall, 0, ANNEXE.heights[0]); put('annexe_low', ANNEXE.low, 0, ANNEXE.heights[1]);
  TERRACE_ENDS.forEach((sides, k) => put(`terrace_end_${k}`, rect(...sides), terrace[0], terrace[2])); DOOR_PILLARS.forEach((place, k) => put(`door_pillar_${k}`, square(place, .28), 0, terrace[0]));
  PILLARS.slice(5).forEach((place, k) => put(`pillar_${k}`, square(place, .3), 0, wing[0])); COLUMNS.forEach((place, k) => put(`column_${k}`, square(place, .3), 0, wing[0]));
  return solids;
}
/** Whoever stands on the terrace has the feet 1.52 or 2.02 above the ground plan, as the hills under it are high or low, or anything between where they climb; before the shops the feet are at -.46 or .04. These spans hold on all of it. */
const BELOW = [-.6, 1.45], SLAB = [1, 1.5], ON_DECK = [1.47, 2.3];
function front(put, line) {
  const under = TIER.third[0] - .02;
  // Under the terrace: the closed block, the glass with its door, the piers, the ceiling.
  put('closed', CLOSED, ...BELOW); GLASS.slice(1).forEach((q, k) => { if (k !== GLASS_DOOR) put(`glass_${k}`, thick(GLASS[k], q, .12), ...BELOW); });
  SHOP_PIERS.forEach((place, k) => put(`shop_pier_${k}`, square(place, .34), ...BELOW));
  put('slab_round', [[-12.4, 11.4], [-12.5, 25.6], [-14.8, 25.4], [-14.5, 18.5], [-19.1, 10], [-15.6, 8]], ...SLAB); put('slab_south', [[-15.6, 8], [-19.1, 10], [-28.1, 5.8], [-35.3, 5], [-35.3, -3.8], [-30.6, -3.8], [-30.6, .2], [-27.1, .9], [-17.6, 5.4]], ...SLAB);
  put('slab_front', [[-15.6, 8], [-14.3, 9.3], [31, 9.3], [31, 11.4], [-12.4, 11.4]], ...SLAB); put('slab_inner', [[-30.6, -1.6], [31, -1.6], [31, 9.3], [-14.3, 9.3], [-17.6, 5.4], [-27.1, .9], [-30.6, .2]], TIER.terrace[0], 1.95);
  // On the terrace: its parapet, the closed walls behind it and the room in the corner, two piers, the planter.
  EDGE.slice(1).forEach((q, k) => put(`parapet_${k}`, thick(EDGE[k], q, .16), ...ON_DECK));
  line('wall', [[WALLS.terrace[0][0], .8], ...WALLS.terrace], .1, ON_DECK[0], under); put('corner', CORNER, ON_DECK[0], under); PIERS.forEach((place, k) => put(`pier_${k}`, square(place, .4), ON_DECK[0], under));
  put('planter', rect(...PLANTER.xs, ...PLANTER.zs), 2.03, 2.66);
  // What stands about, as high as it is drawn, whatever the hills do under it.
  const thing = (id, ring, y0, y1) => { const grounds = ring.map(place => { const { x, z } = hallAt(...place); return hallGround(x, z); }); put(id, ring, y0 - Math.max(...grounds), y1 - Math.min(...grounds)); };
  RAILS.forEach((rail, i) => rail.slice(1).forEach(([q, high], k) => {
    const [p, low] = rail[k], parts = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.2), at = t => [mix(p[0], q[0], t), mix(p[1], q[1], t)], y = t => mix(low, high, t);
    for (let n = 0; n < parts; n++) { const [t0, t1] = [n / parts, (n + 1) / parts]; thing(`rail_${i}_${k}_${n}`, thick(at(t0), at(t1), .04), y(t0) - .3, y(t1) + RAIL); }
  }));
  TABLES.forEach((table, i) => { thing(`table_${i}`, square(table, .5), DECK, DECK + .4); for (let k = 0; k < 4; k++) thing(`chair_${i}_${k}`, thick(...seatOf(table, k), .2), DECK, DECK + .5); });
  LAMPS.forEach((place, k) => thing(`lamp_${k}`, square(place, .1), DECK, DECK + 1.14)); thing('pillar', square(PILLAR, .38), DECK, under + FLOOR);
  BOLLARDS.forEach((place, k) => thing(`bollard_${k}`, square(place, .27), SQUARE, SQUARE + .5)); thing('box', rect(...BOX), SQUARE, SQUARE + .55);
  put('papered', thick(...PAPERED, .1), ON_DECK[0], under); YARD_WALL.slice(1).forEach((q, k) => thing(`yard_wall_${k}`, thick(YARD_WALL[k].at, q.at, .12), FLOOR - .5, YARD_WALL[k].high));
  // The stair beside the tall end: cheeks that climb with it, a closed pocket between it and the shops, the wall behind its landing.
  const { foot, flight: { many, run }, back } = SIDE_STAIR, parts = 6, long = many * run;
  for (let k = 0; k < parts; k++) { const from = foot - long * k / parts, to = foot - long * (k + 1) / parts; put(`cheek_${k}`, rect(west - .2, west, to, from), -.1, DECK - SQUARE - (DECK - SQUARE) * (1 - (k + 1) / parts) + .35); }
  put('cheek_end', rect(west - .2, west, back, foot - long), -.1, 2); put('pocket', rect(east, -31.2, -4, foot), ...BELOW); put('side_wall', rect(east, EDGE[7][0] + .16, EDGE[7][1], foot), -.1, ON_DECK[1]); line('side', [[west, back], [east + .3, back]], .1, -.1, under);
  // The ramp and the end of the sunken walk.
  const wall = LOW_WALL + .02; line('ramp_outer', RAMP.outer, .13, -.5, wall); line('ramp_middle', RAMP.middle, .13, -.5, wall); line('ramp_inner', RAMP.inner, .1, -.5, 1.02); line('ramp_tail', RAMP.tail, .13, -.5, wall); put('ramp_bed', RAMP.bed, -.5, .5); line('end_wall', END_WALL, .15, -.5, wall);
}

/** Today's upper floors and today's wing, which stand elsewhere here; and with the hills today's front, from the columns before the lobby to the stairs. */
const UPPER = /^student:(exterior:\d+:(SC[3-6]_|Terrace[3-5]Lip|ShadowLine|Rail_[34]F)|PondLeftWing(Upper|Lower)|RoofService|Candidate(RedCore|CoreB))/, HIGH = /^student:exterior:\d+:(SC2_MainMass|RoundedCoreTower):/;
export const OLD_FRONT = /^(ExtStep\d|StairCheek|TerraceRail|Rail_2F|PlazaCurveTread|SC1Entry|Pilotis|SC2_TERRACE$|EntryApron$)/;
const NAMED = /^student:(?:(?:exterior|interior\d|connector):\d+:)?([^:]+)/;
/** Of the parts that stay today's: the thin plates under the rooms, whose edge only the walk of the game steps up; and in the south-western half the planter and the ceiling of the round room, over which the hills climb here to the square. */
const OLD_SLAB = (name, minY, maxY, polygon) => maxY < .05 || name === 'SC1_RoundedCulture' && minY > 1 || name === 'HorizontalBand' && polygon.every(({ x, z }) => hallOf(x, z)[0] < 0);
export const isOldStudent = ({ id, minY, maxY, polygon }, { hills = true } = {}) => {
  if (UPPER.test(id) || minY > 3 && HIGH.test(id)) return true;
  if (!hills || !id.startsWith('student:')) return false;
  const [, name] = NAMED.exec(id);
  return OLD_FRONT.test(name) || OLD_SLAB(name, minY, maxY, polygon);
};
