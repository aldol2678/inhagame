import { between, ease, frontAt, mix, thick } from './library-frame.js';

// The garden north-east of 정석학술정보관 as it really lies, five metres below the promenade: a paved floor with ginkgos in
// square planters, a fountain, a half-round stage under seats of stone, a yard with wooden tables beside the library. A stair
// and a ramp that turns once lead down from the promenade. Measured in one aerial photograph; what lies close to the
// promenade is hidden there and filled in.
//
// Places are in the frame of library-frame.js, heights count from the lawns of the canal. The game has a flat garden here,
// `SUNK` below the ground around it. This gives the hills (fountainHills) and how high people walk (fountainLevel).

const freeze = list => Object.freeze(list.map(Object.freeze));
/** The road of the game beside it runs nearer than the real one; towards it the measured places move together. */
const near = (...points) => freeze(points.map(([u, v]) => [u - Math.min(1, Math.max(0, (u - 58) / 22)) * (1.7 - .064 * v), v]));
const square = ([u, v], half) => near([u - half, v - half], [u + half, v - half], [u + half, v + half], [u - half, v + half]);
const turn = ([u, v], radius, from, to, steps) => Array.from({ length: steps + 1 }, (_, k) => { const a = (from + (to - from) * k / steps) * Math.PI / 180; return [u + Math.cos(a) * radius, v + Math.sin(a) * radius]; });

export const FLOOR = .5;
const SUNK = .6;
// The outline of the garden in the open map, where the game's floor drops.
export const west = v => 45.59 + (v + 28.63) * .0444;
const north = u => -28.63 - (u - 45.59) * .007;
export const east = v => 73.01 + (v + 27.77) * .0758;
/** The roads around it: how high they lie, and the edge of the pavement beside the one to the east. */
const lowRoad = u => between([[45, .83], [56.57, .9], [65.93, 1.2], [78.54, 1.6]], u), eastRoad = v => between([[-26.47, 1.6], [1.74, 2]], v);
export const eastKerb = v => 78.55 + v * .0727;
export const LOW_KERB = -29.2;

// --------------------------------------------------------------- the levels --

/** Beside the library the terrace runs on as a deck along its northern wall, up to this side and this end; below it one sees as far as `under` and `back`. How it comes down to the road behind the house is hidden in all photographs; here a railing closes it. */
export const DECK = Object.freeze({ side: 48.4, end: -22.4, under: 47.48, back: -21.88 });
/** The planted terrace along the road to the stadium, held by a wall that leaps once. */
export const BANK_WALL = freeze([[55, -28.5], [55, -22.8], [58.2, -22.8], [58.2, -21.3], [65.2, -21.3], [65.2, -26.4]]);
export const bankTop = u => lowRoad(u) + .2;
/** From that road down: a short lane, a landing, and five low steps. */
export const WAY_DOWN = Object.freeze({ sides: Object.freeze([53.2, 54.95]), stairs: Object.freeze([53.25, 54.35]), lane: -25.5, top: -22, foot: -19, high: .87, steps: 5 });
/** The great stair from the promenade. */
export const STAIR = Object.freeze({ sides: Object.freeze([58.72, 61.08]), top: -.1, foot: -4.69, high: 2.85, steps: 28 });
/** The ramp at the junction: down along the outer wall, around the turn, and back on the inside. The middles of its three walls, by `v`. */
export const RAMPS = Object.freeze({ outer: v => 76.75 + (v - .1) * .067, middle: v => 75.2 + (v - .1) * .0722, inner: v => 73.6 + (v + 4.7) * .0714, turn: -8.9, end: -10.35, foot: -2.6, high: 1.25, half: .28 });
/** Where the planted bank below the promenade ends in a wall, and the narrow bed beyond it. */
export const BANK_SIDE = 71.8, PROMENADE_BED = -1.25;

export const stairLevel = v => { const { top, foot, high, steps } = STAIR; return v >= top ? high : v <= foot ? FLOOR : mix(high, FLOOR, Math.ceil((top - v) / (top - foot) * (steps - 1) + 1e-9) / steps); };
export const wayLevel = v => {
  const { lane, top, foot, high, steps } = WAY_DOWN;
  return v <= lane ? mix(high, lowRoad(54), Math.min(1, (lane - v) / 3.2)) : v <= top ? high : v >= foot ? FLOOR : mix(high, FLOOR, Math.ceil((v - top) / (foot - top) * (steps - 1) + 1e-9) / steps);
};
export const outerRun = (v, top) => between([[RAMPS.turn, RAMPS.high], [0, top]], v);
export const innerRun = v => between([[RAMPS.turn, RAMPS.high], [RAMPS.foot, FLOOR]], v);

function toLine(u, v, line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], du = b[0] - a[0], dv = b[1] - a[1], t = Math.min(1, Math.max(0, ((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv)));
    best = Math.min(best, Math.hypot(u - a[0] - du * t, v - a[1] - dv * t));
  }
  return best;
}
/** Behind a wall the hills rise unseen, under a floor that is laid across. */
const behind = far => ease((far - .15) / 1.2);
const inTerrace = (u, v) => u > 55 && u < 65.2 && v < (u < 58.2 ? -22.8 : -21.3);
const yard = (u, v) => mix(FLOOR, lowRoad(u), Math.min(1, Math.max(0, (-25.4 - v) / 3.6))), slope = (u, v) => mix(FLOOR, bankTop(u), ease((-22.4 - v) / 4.4));
/** The wood climbs to the eastern road; before the ramp it ends. */
const wooded = v => 1 - ease((v + 10.6) / 1.6), wood = (u, v) => mix(FLOOR, eastRoad(v), ease((u - 71.9) / (eastKerb(v) - 71.9)));
const rise = v => ease((v + 4.9) / 4.6), brow = v => ease((v + 1.25) / 1.15);

/** How far the game's own floor lies below the drawn one: all of it within, nothing at those edges where the ground goes on level. */
function sunk(u, v) {
  const x = u - west(v);
  if (x <= 0 || u >= east(v) || v <= north(u) || v >= 0) return 0;
  return SUNK * ease((x - 1) / 2) * ease((v - north(u) - 1) / 2) * mix(1, ease((east(v) - u - 1) / 1.9), wooded(v));
}
/** The floor of the planted terrace along the road, and the ground without such floors that are laid across behind walls; `top` is the ground of the promenade. */
export const terraceLevel = (u, v) => mix(bankTop(u), lowRoad(u), ease((-28.3 - v) / .9));
export function gardenGround(u, v, top) {
  let y = FLOOR;
  if (v < -21) {
    y = inTerrace(u, v) ? mix(u < 56.6 ? yard(55, v) : u > 63.6 ? slope(65.2, v) : FLOOR, bankTop(u), behind(toLine(u, v, BANK_WALL))) : u <= 55 ? yard(u, v) : u >= 65.2 ? slope(u, v) : FLOOR;
    if (u > 55) y = mix(y, lowRoad(u), ease((-28.3 - v) / .9));
  }
  const trees = wooded(v), x = u - east(v);
  if (u > 71.9 && trees > 0) y = Math.max(y, mix(FLOOR, wood(u, v), trees));
  if (x > 0 && trees < 1) y = mix(y, mix(FLOOR + SUNK, eastRoad(v), ease((u - RAMPS.outer(v) - .1) / 1.5)), 1 - trees);        // low under the ramp, up beyond its wall
  return mix(y, top - sunk(u, v), Math.max(brow(v), u < BANK_SIDE ? rise(v) * behind(BANK_SIDE - .3 - u) : 0));
}

/** The planted bank below the promenade; at its end a wall holds it. */
export const bankLevel = (u, v, top) => mix(FLOOR, top - sunk(u, v), rise(v));
/** Where this garden decides about the hills. */
export const isFountain = (u, v) => v < 0 && v > -29.3 && u > (v < -17.9 ? 41 : 43.4) && u < eastKerb(v) - .2;
export const fountainHills = (u, v, top) => gardenGround(u, v, top) + sunk(u, v);

/** How high the ground, the steps and the ramps lie at a point of the garden; null outside, and where one walks on the hills themselves. */
export function fountainLevel(u, v, top) {
  const { sides: [s0, s1] } = STAIR;
  if (u >= s0 && u <= s1 && v < .28 && v >= STAIR.foot) return stairLevel(v);
  if (u < (v > DECK.end ? DECK.side : 43.4) || !isFountain(u, v)) return null;
  const { sides: [w0, w1], stairs, top: landing, foot } = WAY_DOWN;
  if (u >= w0 && u <= w1 && v < landing) return wayLevel(v);
  if (u >= stairs[0] && u <= stairs[1] && v < foot && v >= landing) return wayLevel(v);
  if (inTerrace(u, v)) return terraceLevel(u, v);
  if (v > RAMPS.end && u > RAMPS.inner(Math.min(v, RAMPS.foot)) - .1) {
    const middle = RAMPS.middle(v), outer = RAMPS.outer(v);
    if (u >= outer) return null;
    if (v < RAMPS.turn) return RAMPS.high;
    if (u >= middle) return outerRun(v, top);
    if (v <= RAMPS.foot) return innerRun(v);
  }
  if (u > BANK_SIDE && u < east(v) + .3 && v > PROMENADE_BED) return top - .12;
  if (u > east(v) + .28) return null;
  if (u <= BANK_SIDE && v > -4.9) return bankLevel(u, v, top);
  return gardenGround(u, v, top);
}

// ------------------------------------------------------------ on the ground --

/** Square planters with one ginkgo each: their middles; the fourth is a bed without a frame. */
export const PLANTERS = Object.freeze([[59.65, -20.05], [66.2, -17.4], [70.5, -20.5]].map(place => Object.freeze({ outer: square(place, .84), inner: square(place, .6), high: .3 })));
export const GINKGO_BED = square([63.6, -8.8], .8);
export const FOUNTAIN = Object.freeze({ at: near([66.85, -12.35])[0], radius: .92, high: .3 });
/** The stage: its flat side along the main way, seats around a good quarter of it. Angles in degrees from the direction along the front. */
export const STAGE = Object.freeze({ middle: near([69.05, -12.1])[0], floor: 3.36, rows: 3, deep: .33, step: .2, from: -92, to: 17 });
export const stageFloor = () => turn(STAGE.middle, STAGE.floor, -90, 90, 14);
/** The main way with a band of brick towards the stage, and the brick path from the great stair. */
export const MAIN_WAY = near([67.05, -20.6], [68.75, -20.6], [68.75, -15.6], [69, -5.4], [67.35, -5.4], [67, -10.6]), BRICK_BAND = near([68.72, -15.7], [69.05, -15.7], [69.15, -7.4], [68.82, -7.4]);
export const BRICK_PATH = freeze([[59.2, -16.5], [60.6, -16.5], [60.6, -4.7], [59.2, -4.7]]);
/** Lawns: under the maple beside the brick path, beside the fountain, behind the seats, before the western bed, and one of dry turf below the ramp. */
export const LAWNS = Object.freeze([
  near([60.9, -14.9], [63.7, -14.9], [63.9, -9.9], [60.9, -9.9]), near([64.65, -14.9], [66.8, -14.9], [66.95, -6.9], [64.75, -6.9]),
  near([69.3, -18.05], [72.5, -17.9], [74.9, -14.6], [73.7, -13.2], [72.6, -15.3], [70.8, -16.6], [69.15, -16.75]), freeze([[55, -17.6], [57.5, -17.6], [57.5, -14.6], [55, -14.6]]), near([72.8, -8.6], [75.2, -8.5], [75.3, -5.6], [72.9, -5.6]),
  // Two more in the half that is hidden in the photograph.
  freeze([[48.9, -13], [50.6, -13], [50.6, -6.2], [48.9, -6.2]]), freeze([[52.7, -13.2], [57.3, -13.2], [57.3, -6.2], [52.7, -6.2]])
]);
/** The bed with pale kerbs beside the end of the stage, a block of clipped hedge with one tree beside the ramp, and the paved places. */
export const OLIVE_BED = near([69.2, -8.5], [71.3, -8.6], [72.2, -7.6], [72.3, -6], [69.35, -6]), HEDGE_SQUARE = freeze([[72.62, -5.05], [73.4, -5.05], [73.54, -3.05], [72.62, -3.05]]);
export const UPPER_PLACE = near([67.9, -21.7], [72.2, -21.7], [72.2, -18.6], [67.9, -18.6]);
export const FRAMED_BED = freeze([[55.25, -22], [57, -22], [57, -19], [55.25, -19]]), SHRUB_SQUARE = near([62, -21], [64, -21], [64, -19.4], [62, -19.4]);
/** The yard beside the library, with its long wooden tables. */
export const YARD = freeze([[46.2, -25.42], [53, -25.2], [53, -18.6], [52.4, -17.9], [51.6, -17.6], [DECK.under, -17.6], [DECK.under, DECK.back], [46.2, DECK.back]]);
export const TABLES = freeze([[49.7, -21.6], [51.5, -21.6]]);
/** Long benches of reddish wood behind the seats of the stage, [from, to, v]. The four benches of the game stand where they always stood. */
export const LONG_BENCHES = freeze([[67.9, 68.9, -18.3], [69.15, 70.15, -18.3]]);
export const TABLET = near([68.7, -22.4])[0], TABLET_BED = near([68.1, -23], [69.3, -23], [69.3, -21.9], [68.1, -21.9]);
export const LAMPS = Object.freeze([...near([57.4, -17.8], [58.9, -15.4], [64.5, -17.6], [65.1, -12.9], [68, -23.1], [72.9, -17.4]), Object.freeze([48.9, -15.6]), Object.freeze([51.35, -7.3])]);
/** Where the guide leads people: down the great stair and through the garden to its other ways in, from the lower road and over the ramp. */
export const FOUNTAIN_WAYS = Object.freeze([
  [[59.9, 2.2], [59.9, -5.6], [59.9, -17.6], [54, -17.6], [53.8, -18.6], [53.8, -22], [54.2, -31.4]], [[59.9, -5.6], [67.1, -5.9], [66.9, -9.5], [68.4, -10.3], [68.4, -13.2], [66.9, -15], [66.9, -18.9], [63.3, -18.95], [59.9, -17.6]],
  [[67.1, -5.9], [71.2, -5.3], [72.27, -5.25], [72.27, -2.1], [74.3, -2.1], [73.83, -8.9], [73.83, -9.6], [75.4, -9.6], [76, -.2], [76.6, 2.2]]
].map(freeze));

// ---------------------------------------------------- what nobody walks through --

const RAIL = .5;
/** Walls and railings: lines, half their thickness, and the height of the ground they hold. */
export const FOUNTAIN_WALLS = Object.freeze([
  { id: 'bank', line: BANK_WALL, half: .11, level: u => bankTop(u) },
  { id: 'way', line: [[53.12, -28.3], [53.12, -19]], half: .08, level: (u, v) => wayLevel(v) },
  { id: 'yard', line: [[53.12, -19], [53.03, -18.3], [52.6, -17.72], [51.9, -17.42], [50.6, -17.32]], half: .08, level: () => FLOOR },
  { id: 'slant', line: [[54.67, -21.9], [54.67, -18.7]], half: .28, level: () => FLOOR }, { id: 'landing', line: [[54.97, -22.9], [54.97, -21.85]], half: .08, level: (u, v) => wayLevel(Math.min(v, WAY_DOWN.top)) },
  ...STAIR.sides.map((u, k) => ({ id: `stair_${k}`, line: [[u + (k ? .07 : -.07), .2], [u + (k ? .07 : -.07), -4.75]], half: .1, level: (_, v) => stairLevel(v) })),
  { id: 'parapet_0', line: [[50.3, .12], [58.7, .12]], half: .16, level: (u, v, top) => top }, { id: 'parapet_1', line: [[61.1, .12], [75.45, .12]], half: .16, level: (u, v, top) => top },
  { id: 'side', line: [[BANK_SIDE, .1], [BANK_SIDE, -4.9]], half: .1, level: (u, v, top) => fountainLevel(BANK_SIDE - .05, Math.min(-.01, v), top) },
  { id: 'bed', line: [[BANK_SIDE, PROMENADE_BED], [75, PROMENADE_BED]], half: .1, level: (u, v, top) => top - .12 },
  { id: 'ramp_middle', line: [[RAMPS.middle(.1), .1], [RAMPS.middle(-4.4), -4.4], [RAMPS.middle(RAMPS.turn), RAMPS.turn]], half: RAMPS.half, level: (u, v, top) => outerRun(v, top) },
  { id: 'ramp_inner', line: [[RAMPS.inner(RAMPS.foot), RAMPS.foot], [RAMPS.inner(RAMPS.turn), RAMPS.turn], [73.2, RAMPS.end], [RAMPS.outer(RAMPS.end), RAMPS.end]], half: .1, level: (u, v) => innerRun(v) },
  { id: 'ramp_outer', line: [[RAMPS.outer(RAMPS.end), RAMPS.end], [RAMPS.outer(-5), -5], [RAMPS.outer(.1), .1]], half: .19, level: (u, v, top) => Math.max(eastRoad(v), outerRun(v, top)) }
].map(Object.freeze));

/** One row of the seats as pieces of a ring: four corners each, the first two on the outside. */
export function seatPieces(row, least = 13) {
  const { middle, floor, deep, from, to } = STAGE, steps = Math.round((to - from) / least), inner = turn(middle, floor + deep * row, from, to, steps), outer = turn(middle, floor + deep * (row + 1), from, to, steps);
  return Array.from({ length: steps }, (_, k) => [outer[k], outer[k + 1], inner[k + 1], inner[k]]);
}
const box = ([u0, u1], [v0, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/** Everything that stands in the garden, as the obstacles the game knows; `ground(u, v)` gives the hills as they are drawn, `topAt(u)` the promenade. */
export function fountainSolids(ground, topAt) {
  const solids = [], outline = points => points.map(([u, v]) => frontAt(u, v)), put = (id, points, maxY) => solids.push({ id: `library_fountain_${id}`, polygon: outline(points), minY: -1, maxY });
  for (const { id, line, half, level } of FOUNTAIN_WALLS) for (let i = 1, n = 0; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]), parts = Math.max(1, Math.ceil(long / 1.2)), at = t => [mix(p[0], q[0], t), mix(p[1], q[1], t)], over = ([u, v]) => level(u, v, topAt(u)) - ground(u, v);
    for (let k = 0; k < parts; k++, n++) {
      const a = at(k / parts), b = at((k + 1) / parts);
      put(`${id}_${n}`, thick(at(k / parts - .02 / long), at((k + 1) / parts + .02 / long), half), Math.max(over(a), over(b)) + RAIL);
    }
  }
  const middle = ring => [0, 1].map(k => ring.reduce((sum, p) => sum + p[k], 0) / ring.length), low = (id, ring, high) => put(id, ring, FLOOR + high - ground(...middle(ring)));
  PLANTERS.forEach(({ outer, high }, k) => low(`planter_${k}`, outer, high));
  low('basin', turn(FOUNTAIN.at, FOUNTAIN.radius, 0, 315, 7), 1.4);
  for (let row = 0; row < STAGE.rows; row++) seatPieces(row, 22).forEach((piece, k) => low(`seat_${row}_${k}`, piece, STAGE.step * (row + 1)));
  TABLES.forEach(([u, v], k) => low(`table_${k}`, box([u - .55, u + .55], [v - 1.15, v + 1.15]), .4));
  LONG_BENCHES.forEach(([from, to, v], k) => low(`bench_${k}`, box([from, to], [v - .15, v + .15]), .3));
  low('tablet', box([TABLET[0] - .3, TABLET[0] + .3], [TABLET[1] - .08, TABLET[1] + .08]), .45);
  return solids;
}
/** Today's walls, stairs, beds and the one tree of the flat garden; its benches stay. */
export const isOldGarden = ({ id }) => /^library_garden_(wall_|entry_)|^library_bed_|^library_garden_tree_0$/.test(id);
