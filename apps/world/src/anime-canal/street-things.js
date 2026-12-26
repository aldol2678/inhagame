import { aircraft, AIRCRAFT } from './aircraft.js';
import { Shell, wallFrom } from './building-shapes.js';
import { GATE_LANE } from './campus-ways.js';
import { canalAt, LAWN_PLANTER, POOL_STONE } from './canal-roads.js';
import { BIKES, EAST_LINE, eastAt, farWall, SHELTER_HIGH, SHELTERS } from './five-east.js';
import { fiveAt, FIVE_BIKES } from './five-front.js';
import { DORM_COURT, DORM_PARAPET, DREAM_FRONT, DREAM_TERRACE, DREAM_YARD, HALLS_YARD, LAW_SIDE, TWO_FRONT, TWO_PATH, TWO_STRIP, WEST_COURT, WEST_FRONT, WEST_TERRACE } from './house-annexes.js';
import { gateHouse, gateYardSteps } from './house-gate.js';
import { hallsYard } from './house-halls.js';
import { railing } from './house-kit.js';
import { northGateHouse, northGateThings } from './house-north-gate.js';
import { frontAt } from './library-front.js';
import { northAt } from './north-gate.js';
import { standAt } from './north-stand.js';
import { BENCHES, ROUND, TABLES } from './plane-avenue.js';
import { PAVILION } from './pond-frame.js';
import { PARASOLS, sideAt, SLOPE_WALL } from './side-lane.js';
import { schoolYard } from './side-yard.js';
import { inStadium, side } from './sports-ground.js';
import { ROCKS } from './stadium-west.js';
import { pavilion, pavilionBridge } from './pond-pavilion.js';
import { techAt } from './tech-square.js';
import { WALKWAY_PROPS, WALKWAY_WALL_PROPS } from '../north-walkway-layout.js';

// Small things beside the roads that belong to no house. Heights count from the
// ground under each of them; people walk past them and, where they stand in the
// way of a route, through them.

const point = ([x, z]) => ({ x, z });
const WHITE = '#e8ecec', STEEL = '#cfd6d8', PANEL = '#4a76b8', GLASS = '#4c9dbb', BOWL = '#d6ccb6', RED = ['#7a3b35', '#8a463a', '#6b3431'];

/** The island between the two lanes at the barrier, on the last stretch of GATE_LANE: from, to along it, and its sides. */
export const GATE_ISLAND = Object.freeze({ from: 4.7, to: 9.1, sides: Object.freeze([-.05, .65]) });

/** The barrier on the way to the main gate: a curved roof of blue glass over the island and the lane beside the wood, ticket machines, an arm that stands open. */
function gateBarrier(s) {
  const f = wallFrom(point(GATE_LANE[3]), point(GATE_LANE[4])), [left, right] = GATE_ISLAND.sides, middle = (left + right) / 2;
  for (const u of [5.9, 8.05]) for (const v of [middle - .1, 1.72]) s.post(f, u, v, [-.05, 2.42], .035, { sides: 5, color: STEEL, lid: false });
  const across = wallFrom(f.at(5.6, -.2), f.at(5.6, 1.95)), bow = Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [t * across.length, 2.3 + .32 * (1 - (2 * t - 1) ** 2)]; });
  s.plate(across, bow, .025, [-2.75, 0], { top: { color: GLASS, style: 'roof' }, under: { color: '#7fb9cd', open: .8 }, rim: { color: WHITE } });
  // Machines: white boxes with a blue front; one more stands across the lane.
  for (const [u, v] of [[5.75, middle], [7.75, middle], [6.9, 2.12]]) {
    s.box(f, [u - .16, u + .16], [v - .13, v + .13], [-.05, 1.06], { color: WHITE });
    s.box(f, [u - .175, u + .175], [v - .09, v + .09], [.34, .98], { color: PANEL, lid: false });
  }
  const arm = wallFrom(f.at(6.6, middle), f.at(6.6, middle - 1)), tip = k => [.1 + k * .11, .55 + k * .34];
  s.box(f, [6.5, 6.7], [middle - .1, middle + .1], [-.05, .62], { color: '#e9c03e' });
  for (let k = 0; k < 5; k++) s.plate(arm, [tip(k), tip(k + 1)], .03, [-.02, .02], { top: { color: k % 2 ? '#c9483f' : WHITE }, under: { color: k % 2 ? '#c9483f' : WHITE }, rim: { color: k % 2 ? '#c9483f' : WHITE } });
  // Beside the lawns: a white post, and the yellow box with sand for the winter.
  s.box(f, [5.56, 5.74], [-2.28, -2.12], [-.05, .84], { color: WHITE });
  s.box(f, [4.9, 5.28], [-2.86, -2.56], [-.05, .3], { color: '#f0b62f', lid: { color: '#f6c64b' } });
}

/** A board on two legs, its face towards the place it is read from. */
function board(s, at, from, { wide = .7, low = .62, high = 1.12, color = '#2f6fa8' } = {}) {
  const dx = from.x - at.x, dz = from.z - at.z, long = Math.hypot(dx, dz), side = { x: -dz / long * wide / 2, z: dx / long * wide / 2 };
  const ends = [{ x: at.x - side.x, z: at.z - side.z }, { x: at.x + side.x, z: at.z + side.z }], one = wallFrom(...ends), wall = (one.out.x * dx + one.out.z * dz) > 0 ? one : wallFrom(ends[1], ends[0]);
  for (const u of [.05, wide - .05]) s.post(wall, u, 0, [-.05, high + .04], .025, { sides: 4, color: STEEL, lid: false });
  s.box(wall, [0, wide], [-.02, .02], [low, high], { color: '#5d6b74', under: true });
  s.shape(wall, [[.04, low + .04], [wide - .04, low + .04], [wide - .04, high - .04], [.04, high - .04]], { color, out: .024 });
}

/** On the lawns of the canal: a great round bowl of dark red shrubs where the western lane begins, and the low stone between the pool and the main gate, with a dark plate let into it. */
function lawnThings(s) {
  const { x, z, radius, high } = LAWN_PLANTER, turn = (r, many, shift = .5) => Array.from({ length: many }, (_, k) => { const a = (k + shift) / many * 2 * Math.PI; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; });
  const [outside, inside] = [turn(radius, 16), turn(radius - .17, 16)];
  s.around(outside, -.12, high, { color: BOWL, open: [.74, .74, .97, .97] }); s.around(inside, high - .2, high, { color: BOWL, open: .7 }, { hole: true });
  s.strip(outside, inside, high, high, () => [0, 1, 0], { color: '#efe9db' }); s.level([inside], high - .16, { color: '#4b3a30', open: .8 });
  for (const [k, place] of [{ x, z }, ...turn(radius * .56, 6, .2)].entries()) s.bush(place, high - .2, k ? .43 : .52, RED[k % RED.length]);
  const { a, b, half, long, high: top } = POOL_STONE, f = wallFrom(point(canalAt(a - long, b)), point(canalAt(a + long, b)));
  s.box(f, [0, long * 2], [-half, half], [-.1, top], { color: '#dcd8cc', lid: { color: '#ece9df' } }); s.box(f, [.3, 1.02], [-.2, .2], [top - .02, top + .035], { color: '#46525c' });
}

const TYRE = '#3a4045', WOOD = '#8d6b4c';
/** A bicycle that stands in the frame of a wall at `u`, its front wheel towards the wall, from `v` outwards. */
export function bicycle(s, f, u, v, color) {
  const side = wallFrom(f.at(u, v + .84), f.at(u, v)), back = wallFrom(f.at(u, v), f.at(u, v + .84));
  const both = (points, look) => { s.shape(side, points, look); s.shape(back, points.map(([a, y]) => [.84 - a, y]).reverse(), look); };
  const disc = (middle, radius) => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 4 * Math.PI; return [middle + Math.cos(a) * radius, .165 + Math.sin(a) * radius]; });
  const tube = ([a, b], [c, d], wide) => { const long = Math.hypot(c - a, d - b) / wide * 2, [x, y] = [(b - d) / long, (c - a) / long]; both([[a - x, b - y], [c - x, d - y], [c + x, d + y], [a + x, b + y]], { color, out: .012 }); };
  for (const middle of [.17, .67]) { both(disc(middle, .165), { color: TYRE }); both(disc(middle, .12), { color: '#aeb6b9', out: .006 }); }
  tube([.17, .17], [.23, .47], .035); tube([.21, .4], [.44, .16], .075); tube([.44, .15], [.6, .42], .05); tube([.44, .16], [.67, .18], .045);
  s.box(f, [u - .05, u + .05], [v + .52, v + .67], [.4, .45], { color: TYRE });              // the saddle, the handlebar and the basket before it
  s.box(f, [u - .15, u + .15], [v + .17, v + .21], [.48, .52], { color: TYRE }); s.box(f, [u - .09, u + .09], [v + .02, v + .16], [.31, .46], { color });
}

/** The yard between 6호관 and 9호관, and the bicycles that stand before it beside 6호관. */
function hallsThings(s) {
  hallsYard(s);
  const front = wallFrom(HALLS_YARD.at(HALLS_YARD.length, 0), HALLS_YARD.at(0, 0));
  for (let k = 0; k < 8; k++) bicycle(s, front, .8 + k * .72, 1, ['#3d4650', '#59636b', '#7d3b34', '#4d5a4a'][k % 4]);
}

/** The bicycles before 5호관; and along the walk between it and 60주년기념관 lamps with one globe each, a pergola, a wooden tub, some more bicycles and a rail. Today's game sets these up on level ground. */
function northThings(s) {
  const front = wallFrom(point(fiveAt(0, 0)), point(fiveAt(44, 0)));
  for (const [from, to, v, color] of FIVE_BIKES) for (let u = from; u <= to; u += .39) bicycle(s, front, u, -v, color);
  for (const { kind, frame, u, out } of [...WALKWAY_PROPS, ...WALKWAY_WALL_PROPS]) {
    const f = wallFrom(frame.at(u - 1, out), frame.at(u + 1, out));
    if (kind === 'globe') {
      s.post(f, 1, 0, [-.05, 2.6], .045, { sides: 5, color: '#5d676b', lid: false });
      s.bush(f.at(1), 2.58, .19, '#f3f1e6');
    } else if (kind === 'cycles') for (let k = 0; k < 4; k++) bicycle(s, f, .2 + k * .42, -.42, k % 2 ? '#4f7fb4' : '#b9c0c2');
  }
}

/** Between 5호관 and 60주년기념관 (five-east.js), in place of the game's one pergola and tub: benches and a white tub in the yard, yellow bicycles before it, two posts at the end of the way, five shelters, and a rail along the glass with bicycles and scooters. */
function eastThings(s) {
  const f = EAST_LINE, line = (from, to) => wallFrom(point(eastAt(...from)), point(eastAt(...to))), dark = { color: '#4b4846' }, SLAT = '#8d5443', DECK = '#a4624c';
  for (const [u, v] of [[8.55, .9], [8.55, 3.45], [3.95, 1], [3.95, 3.4]]) bench(s, u > 5 ? line([u, v], [u, v + 1]) : line([u, v + 1], [u, v]), { long: 1 });
  tub(s, f, 8.35, 5.75, '#73a041', { radius: .55, high: .34, bush: .6, pot: '#eceae4' });
  for (let u = BIKES.from; u <= BIKES.to; u += .45) bicycle(s, f, u, BIKES.v, '#eeb72c');
  for (const v of [7.35, 9.05]) s.post(f, 11.9, v, [-.05, .42], .07, { color: '#4a4d51', sides: 6 });
  for (const [u0, u1, v0, v1] of SHELTERS) {
    const small = u1 - u0 < 2, deep = v1 - v0;
    for (const u of small ? [u0, u1] : [u0, (u0 + u1) / 2, u1]) for (const v of [v0, v1]) s.box(f, [u - .06, u + .06], [v - .06, v + .06], [-.1, SHELTER_HIGH - .08], { ...dark, lid: false });
    s.box(f, [u0 - .14, u1 + .14], [v0 - .14, v1 + .14], [SHELTER_HIGH - .08, SHELTER_HIGH + .03], { ...dark, under: { color: '#d9c3a4', open: .8 }, lid: { color: '#ddcda9', style: 'slabs', size: [.24, 9] } });
    // Upright slats close both ends for two thirds, and one side in the middle; a bench runs along that side, before it a table.
    for (const u of [u0, u1]) for (let k = 0; k < 5; k++) { const v = v0 + .16 + k * deep * .13; s.box(f, [u - .025, u + .025], [v, v + .12], [.08, SHELTER_HIGH - .14], { color: SLAT, lid: false }); }
    if (!small) for (let k = 0; k < 6; k++) { const u = (u0 + u1) / 2 - .62 + k * .22; s.box(f, [u, u + .13], [v0 - .025, v0 + .025], [.3, SHELTER_HIGH - .14], { color: SLAT, lid: false }); }
    s.box(f, [u0 + .16, u1 - .16], [v0 + .14, v0 + .5], [.2, .26], { color: DECK, under: true }); for (const u of [u0 + .3, u1 - .4]) s.box(f, [u, u + .1], [v0 + .18, v0 + .46], [-.06, .2], { ...dark, lid: false });
    if (!small) for (const u of [u0 + .95, u1 - .95]) { s.box(f, [u - .42, u + .42], [v0 + .78, v0 + 1.16], [.34, .39], { color: DECK, under: true }); s.box(f, [u - .05, u + .05], [v0 + .92, v0 + 1.02], [-.05, .34], { ...dark, lid: false }); }
  }
  const stations = [54, 49.6, 45.2, 40.8, 36.4], beside = u => [u, farWall(u) - .55];
  stations.slice(1).forEach((u, k) => {
    const rail = line(beside(stations[k]), beside(u));
    for (const y of [.2, .36, .52]) s.box(rail, [0, rail.length], [-.014, .014], [y - .028, y], { color: STEEL });
    for (let n = k ? 1 : 0; n < 4; n++) s.post(rail, n * rail.length / 3, 0, [-.05, .54], .028, { color: STEEL, sides: 4 });
  });
  const rack = line(beside(54), beside(36.4));
  for (const [u, color] of [[2.2, '#3b4147'], [6.4, '#c94f86'], [6.85, '#5d6b9a'], [7.3, '#8f9a9e'], [9.6, '#3f4a55']]) bicycle(s, rack, u, .1, color);
  for (const u of [3.5, 7.9, 8.2, 8.5]) scooter(s, rack, u, .1, '#4f62c8');
}

/** A tub with a round bush. */
function tub(s, f, u, v, color, { radius = .3, high = .42, bush = .42, pot = '#a9785a' } = {}) {
  s.post(f, u, v, [-.05, high], radius, { sides: 8, color: pot, lid: { color: '#4b3a30' } }); s.bush(f.at(u, v), high - .06, bush, color);
}

/** Bicycles along the wall of 로스쿨관, at the end towards the road. */
function lawThings(s) {
  for (let k = 0; k < 10; k++) bicycle(s, LAW_SIDE, LAW_SIDE.length - 1.1 - k * .46 - (k > 5 ? .5 : 0), .5, ['#3f4a55', '#6f4a46', '#8f9a9e', '#34506e', '#59636b'][k * 3 % 5]);
}

const RED_WOOD = '#cf5b38', LEG = '#5c5f63';
/** A board of red wood on a bench or a table, in the frame of a wall. */
const boardOf = (s, f, u, long, v, wide, y) => s.box(f, [u, u + long], [v, v + wide], [y - .04, y], { color: RED_WOOD, under: true });
/** A bench along a wall, `long` from its left end; with a back it is looked at from the front of the wall. */
function bench(s, f, { long = .95, back = false } = {}) {
  boardOf(s, f, 0, long, 0, .2, .22);
  for (const u of [.1, long - .18]) s.box(f, [u, u + .08], [.03, .17], [-.04, .18], { color: LEG });
  if (back) { s.box(f, [0, long], [-.06, -.02], [.27, .44], { color: RED_WOOD, under: true }); for (const u of [.12, long - .16]) s.box(f, [u, u + .04], [-.05, -.02], [.18, .27], { color: LEG, lid: false }); }
}
/** A kick scooter in the frame of a wall, its handlebar towards the wall. */
function scooter(s, f, u, v, color) {
  s.box(f, [u - .075, u + .075], [v + .06, v + .56], [.08, .14], { color, under: true }); s.box(f, [u - .03, u + .03], [v + .02, v + .08], [.05, .56], { color, lid: false });
  s.box(f, [u - .11, u + .11], [v + .02, v + .06], [.54, .58], { color: '#33373d' });
  for (const w of [0, .54]) s.box(f, [u - .025, u + .025], [v + w, v + w + .13], [0, .13], { color: '#33373d' });
}

/** Before 서호관: the terrace of the shop with its white railing, dark tables and two parasols, one of them folded; benches in the garden, bollards, bicycles and scooters round the forecourt. */
function westThings(s) {
  const f = WEST_FRONT, { rails, high } = WEST_TERRACE, { bollards, garden } = WEST_COURT, white = { color: '#f4f3ee' }, DARK = '#4d4a4a';
  for (const line of rails) for (let k = 1; k < line.length; k++) {
    const rail = wallFrom(f.at(...line[k - 1]), f.at(...line[k])), many = Math.max(1, Math.round(rail.length / .92));
    for (const y of [.13, .25, .37, high]) s.box(rail, [0, rail.length], [-.014, .014], [y - .03, y], white);
    for (let n = k > 1 ? 1 : 0; n <= many; n++) s.post(rail, n * rail.length / many, 0, [-.05, high + .03], .035, { ...white, sides: 4 });
  }
  for (const [u, v] of [[28.75, 4.7], [30.55, 4.65], [31.75, 4.75], [32.9, 4.65]]) {
    s.box(f, [u - .2, u + .2], [v - .2, v + .2], [.35, .38], { color: DARK, under: true }); s.box(f, [u - .03, u + .03], [v - .03, v + .03], [-.05, .35], { color: DARK, lid: false });
    for (const side of [-1, 1]) { s.box(f, [u + side * .4 - .1, u + side * .4 + .1], [v - .1, v + .1], [.18, .21], { color: DARK, under: true }); s.box(f, [u + side * .5 - .015, u + side * .5 + .015], [v - .1, v + .1], [0, .44], { color: DARK }); }
  }
  // An open parasol over the second table, a folded one beside the way in.
  s.post(f, 30.55, 4.65, [.38, 1.3], .025, { sides: 4, color: STEEL, lid: false });
  s.gable(f, [29.75, 31.35], [3.95, 5.35], 1.04, .3, { ...white, over: 0, style: 'plain' }); s.level([[[29.75, 5.35], [31.35, 5.35], [31.35, 3.95], [29.75, 3.95]].map(p => f.at(...p))], 1.04, { ...white, up: false, open: .85 });
  s.post(f, 29.4, 4.35, [-.05, 1.35], .025, { sides: 4, color: STEEL, lid: false }); s.post(f, 29.4, 4.35, [.55, 1.28], .08, { ...white, sides: 6 });
  // In the garden: a long bench beside the strip of pavement, three with backs round the trodden place.
  const along = (from, to, more) => { const line = wallFrom(f.at(...from), f.at(...to)); bench(s, line, { long: line.length, ...more }); };
  along([24.55, 7.55], [25.55, 7.68]); for (const [u, v, lean] of [[25.05, 9.15, .12], [24.95, 10.6, 0], [24.6, 12.05, -.25]]) along([u + lean / 2, v + .5], [u - lean / 2, v - .5], { back: true });
  for (const [u, v] of bollards) { s.post(f, u, v, [-.05, .44], .05, { color: '#4f7fae', sides: 6 }); s.post(f, u, v, [.3, .37], .056, { color: '#eef2f4', sides: 6, lid: false }); }
  // Bicycles stand along the southern edge of the stones, two yellow ones among them.
  const rows = [[garden[1], garden[0], 4], [garden[3], garden[2], 4], [garden[4], garden[3], 3]], paints = ['#3f4a55', '#8f9a9e', '#6f4a46', '#3f4a55', '#eab92e', '#34506e', '#eab92e', '#59636b', '#3f4a55', '#7d8a90', '#5a4a58'];
  let next = 0;
  for (const [p, q, many] of rows) { const edge = wallFrom(f.at(...p), f.at(...q)); for (let k = 0; k < many; k++) bicycle(s, edge, (k + .5) * edge.length / many, .12, paints[next++ % paints.length]); }
  const porch = wallFrom(f.at(38.8, 2.75), f.at(41, 2.75));
  for (let k = 0; k < 7; k++) scooter(s, porch, .15 + k * .32, .1, k < 5 ? '#7a6fc4' : '#dd6b3f');
}

/** In the western court of 제1생활관: tubs with clipped bushes, a glazed well, the white parapet towards the south. */
function dormThings(s) {
  const f = DORM_COURT, { line, high, half } = DORM_PARAPET, DARK = '#4f7d45', PALE = '#a9b34f';
  for (const [u, v, color, bush] of [[4.85, 5.6, DARK, .5], [8.6, 7.25, DARK, .5], [8.6, 3.65, PALE, .46], [5.7, .6, PALE, .5], [2.65, .75, DARK, .52], [4.3, .8, '#a4574a', .3], [10, .75, '#8a7a4a', .4]]) tub(s, f, u, v, color, { bush });
  s.box(f, [5.35, 6.85], [2.4, 3.3], [-.05, .3], { color: '#f1f1ec', lid: { color: '#e9ebe8' } }); s.box(f, [5.5, 6.7], [2.55, 3.15], [.28, .33], { color: '#33484d' });
  for (let k = 1; k < line.length; k++) { const wall = wallFrom(f.at(...line[k - 1]), f.at(...line[k])); s.box(wall, [-half, wall.length + half], [-half, half], [-.3, high], { color: '#eceae4', lid: { color: '#f7f6f1' } }); }
  for (const v of [7.8, 5.4, 3.3]) s.bush(f.at(v === 5.4 ? 12.75 : 11.75, v), .1, .3, DARK);
}

/** Square parasols of light blue over tables, where the lanes of the college meet. */
function collegeThings(s) {
  for (const [x, z] of PARASOLS) {
    const f = wallFrom({ x, z }, { x: x + SLOPE_WALL.along.x, z: z + SLOPE_WALL.along.z }), [a, b, c, d] = [[-.78, .78], [.78, .78], [.78, -.78], [-.78, -.78]].map(([u, v]) => f.at(u, v)), low = 1.12, high = 1.46;
    s.post(f, 0, 0, [-.05, high], .03, { sides: 4, color: STEEL, lid: false }); s.level([[a, b, c, d]], low, { color: '#8fdcec', up: false, open: 1 });
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) { const m = { x: (p.x + q.x) / 2 - x, z: (p.z + q.z) / 2 - z }, l = Math.hypot(m.x, m.z); s.face([[p.x, low, p.z], [q.x, low, q.z], [x, high, z]], [m.x / l * .4, .917, m.z / l * .4], { color: '#79d3e8' }); }
    s.box(f, [-.32, .32], [-.32, .32], [.34, .38], { color: '#ecebe5', under: true }); for (const side of [-1, 1]) s.box(f, [side * .62 - .13, side * .62 + .13], [-.13, .13], [0, .22], { color: '#d9d6cc' });
  }
}

/** Before 드림센터 1관 the low white wall at the end of its slabs, behind it bicycles beside the other door. */
function dreamThings(s) {
  const { low, out } = DREAM_TERRACE;
  for (const [k, u] of [8.6, 9, 9.4, 9.8, 11.9, 12.3, 12.7, 13.1].entries()) bicycle(s, DREAM_YARD, u, k < 4 ? 2.2 : 1.35, ['#4a5661', '#b9c0c2', '#6f4a46', '#4f7fb4'][k % 4]);
  for (const v of [out - .1, out + .28]) s.box(DREAM_FRONT, low, [v, v + .1], [-.2, .2], { color: '#efece4' });
}

/** Behind 2호관: timber steps down the bank of 인경호, bicycles beside the stair tower. */
function laneThings(s) {
  const { u, half, from, to } = TWO_PATH;
  for (let v = from; v < to; v += .39) s.box(TWO_FRONT, [u - half + .08, u + half - .08], [v, v + .11], [-.05, .13], { color: '#8b6a4c' });
  // Before the corner of the house: the stair under its blue cover, a slim pillar on a white foot, bollards, a rail at the end of the bays.
  const { cover, pillar: [pu, pv], posts } = TWO_STRIP, pale = { color: '#e9ebe8' }, place = (a, b) => TWO_FRONT.at(a, b);
  s.box(TWO_FRONT, cover.us, cover.vs, [-.1, cover.high - .1], { ...pale, lid: { color: '#3f78b8' } }); railing(s, [place(cover.us[0], cover.vs[1]), place(cover.us[1], cover.vs[1]), place(cover.us[1], 0)], cover.high - .1, { high: .36, step: .7, color: '#eef0f1' });
  s.box(TWO_FRONT, [pu - .3, pu + .3], [pv - .3, pv + .3], [-.1, .1], pale); s.box(TWO_FRONT, [pu - .14, pu + .14], [pv - .14, pv + .14], [.1, 1.3], { color: '#aebba4', style: 'slabs', lid: { color: '#dfe4e2' } });
  for (const [a, b] of posts) { s.post(TWO_FRONT, a, b, [-.05, .42], .055, { color: '#f0f0ec', sides: 6 }); s.post(TWO_FRONT, a, b, [.24, .32], .062, { color: '#4a4f52', sides: 6 }); }
  railing(s, [place(13.95, 6.1), place(13.95, 7.2)], 0, { high: .5, step: .55, color: '#dcdccf' });
  for (let k = 0; k < 7; k++) bicycle(s, TWO_FRONT, 66.7 + k * .42, .2, ['#b9c0c2', '#4f7fb4', '#c9574f', '#e3e2dc'][k % 4]);
  // Others beside the booth of the back gate.
  const booth = wallFrom(point(northAt(9.7, -4.2)), point(northAt(8, -4.2)));
  for (let k = 0; k < 3; k++) bicycle(s, booth, .3 + k * .46, -.4, ['#4a5661', '#b9c0c2', '#4f7fb4'][k]);
}

/** A long row of bicycles before the wing of 하이테크센터, along the lawn beside its drive. */
function techThings(s) {
  const f = wallFrom(techAt(-23, -12.5), techAt(-15.6, -12.9));
  for (let k = 0; k < 13; k++) bicycle(s, f, .5 + k * .52, .12, ['#3f4a55', '#8f9a9e', '#5b4038', '#3f4a55', '#4f7fb4'][k * 3 % 5]);
}

/** Along the avenue above the stadium: red benches behind the hedge, tables in the park, and benches round its paved place. */
function avenueThings(s) {
  const seat = (...args) => boardOf(s, ...args);
  for (const a of BENCHES) bench(s, wallFrom(point(standAt(a + .475, 10.1)), point(standAt(a - .475, 10.1))));
  for (const [a, out] of TABLES) {
    const f = wallFrom(point(standAt(a - .42, out)), point(standAt(a + .42, out)));
    seat(f, 0, .84, -.19, .38, .38);
    for (const v of [-.43, .3]) seat(f, .02, .8, v, .13, .23);
    for (const u of [.16, .6]) { s.box(f, [u, u + .08], [-.12, .12], [-.04, .34], { color: LEG }); s.box(f, [u, u + .08], [-.4, .4], [.13, .18], { color: LEG, under: true }); }
  }
  const [a, out] = ROUND.at;
  for (const turn of [-.35, .65, 1.57, 2.5, 3.5]) {
    const at = [a + Math.cos(turn) * 1.32, out + Math.sin(turn) * 1.32], side = [Math.sin(turn) * .475, -Math.cos(turn) * .475];
    bench(s, wallFrom(point(standAt(at[0] - side[0], at[1] - side[1])), point(standAt(at[0] + side[0], at[1] + side[1]))));
  }
}
/** Pale rocks between 비룡주차장 and the avenue above it, on both sides of the ramp, and two white posts beside it. */
function lotThings(s) {
  const { low, high } = ROCKS, any = k => { const v = Math.sin(k * 91.7) * 43758.5453; return v - Math.floor(v); }, spot = (u, v) => point(inStadium(u, v));
  const heap = (u, v, size, k) => s.rock(spot(u + (any(k) - .5) * .5, v + (any(k + 50) - .5) * .7), -.05, size * (.8 + any(k + 90) * .5), ['#efe6d3', '#e2d6bf', '#f6efe0'][k % 3], k);
  for (let i = 0, k = 0; i < low.length - 1; i++) {
    const [[a, b], [c, d], [e, f], [g, h]] = [low[i], low[i + 1], high[i], high[i + 1]], long = Math.hypot(c - a, d - b), wide = Math.hypot((e + g - a - c) / 2, (f + h - b - d) / 2), many = Math.max(1, Math.round(long / 1.5)), deep = Math.max(1, Math.round(wide / 1.25));
    for (let m = 0; m < many; m++) for (let n = 0; n < deep; n++, k++) { const t = (m + .5) / many, w = (n + .5) / deep, mix = (p, q, r) => p + (q - p) * r; heap(mix(mix(a, c, t), mix(e, g, t), w), mix(mix(b, d, t), mix(f, h, t), w), .62, k); }
  }
  for (const [k, [u, v]] of [[82.9, 97.1], [84.2, 97.5], [84.9, 98]].entries()) heap(u, v, .5, 200 + k);
  for (const [u, v] of [[83, 91.4], [85.2, 90.8]]) s.post(side(inStadium(u, v), inStadium(u + 1, v)), 0, 0, [-.1, .62], .06, { color: WHITE, sides: 6 });
}
/** Small things follow the ground under each of their corners; what is stiff and large stands `at` one place. */
export function* streetSteps() {
  const gate = new Shell(), south = new Shell(), plane = new Shell(), yards = new Shell(), lawns = new Shell(), north = new Shell(), west = new Shell(), water = new Shell(), halls = new Shell(), tech = new Shell(), school = new Shell(), back = new Shell(), behind = new Shell();
  gateBarrier(gate); gateHouse(gate); yield;
  yield* gateYardSteps(yards);
  board(south, frontAt(-24.72, 19.2), frontAt(-30, 24), { wide: .5, low: .8, high: 1.2, color: '#48606f' });
  board(south, frontAt(-23.75, -7.05), frontAt(-27, -7.05));
  yield;
  aircraft(plane); lawnThings(lawns); lawThings(lawns); yield;
  northThings(north); eastThings(north); westThings(west); avenueThings(west); lotThings(west); laneThings(behind); dormThings(yards); dreamThings(yards); yield;
  pavilion(water); pavilionBridge(lawns); yield;
  hallsThings(halls); techThings(tech); schoolYard(school); collegeThings(yards); yield;
  northGateHouse(back); northGateThings(behind); yield;
  return [{ id: 'street_gate', shell: gate }, { id: 'street_lawns', shell: lawns }, { id: 'street_yards', shell: yards }, { id: 'street_south', shell: south }, { id: 'street_north', shell: north }, { id: 'street_west', shell: west }, { id: 'street_aircraft', shell: plane, at: AIRCRAFT.wheels }, { id: 'street_pavilion', shell: water, at: PAVILION }, { id: 'street_halls', shell: halls, at: HALLS_YARD.at(HALLS_YARD.length / 2, -8) }, { id: 'street_tech', shell: tech }, { id: 'street_school', shell: school, at: point(sideAt(-4, 17)) }, { id: 'street_back', shell: back, at: point(northAt(1, -2.4)) }, { id: 'street_behind', shell: behind }];
}
