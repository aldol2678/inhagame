import { aircraft, AIRCRAFT } from './aircraft.js';
import { Shell, wallFrom } from './building-shapes.js';
import { GATE_LANE } from './campus-ways.js';
import { canalAt, LAWN_PLANTER, POOL_STONE } from './canal-roads.js';
import { fiveAt, FIVE_BIKES } from './five-front.js';
import { DORM_COURT, DORM_PARAPET, DREAM_FRONT, DREAM_TERRACE, DREAM_YARD, HALLS_YARD, LAW_SIDE, TWO_FRONT, TWO_PATH, TWO_STRIP, WEST_FRONT, WEST_TERRACE } from './house-annexes.js';
import { gateHouse, gateYardSteps } from './house-gate.js';
import { hallsYard } from './house-halls.js';
import { railing } from './house-kit.js';
import { frontAt } from './library-front.js';
import { PAVILION } from './pond-frame.js';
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
function bicycle(s, f, u, v, color) {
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
    } else if (kind === 'pergola') {
      for (const a of [.2, 1.8]) for (const b of [-.65, .65]) s.box(f, [a - .06, a + .06], [b - .06, b + .06], [-.05, 1.5], { color: WOOD, lid: false });
      for (const b of [-.76, .76]) s.box(f, [0, 2], [b - .06, b + .06], [1.5, 1.64], { color: WOOD, under: true });
      for (let k = 0; k < 7; k++) s.box(f, [.1 + k * .28, .17 + k * .28], [-.95, .95], [1.64, 1.72], { color: '#a1805d', under: true });
    } else if (kind === 'planter') s.box(f, [.55, 1.45], [-.45, .45], [-.1, .4], { color: WOOD, lid: { color: '#4b3a30' } }), s.bush(f.at(1), .38, .42, '#6c9440');
    else if (kind === 'cycles') for (let k = 0; k < 4; k++) bicycle(s, f, .2 + k * .42, -.42, k % 2 ? '#4f7fb4' : '#b9c0c2');
    else if (kind === 'railing') { for (let k = 0; k < 5; k++) s.box(f, [k * .5 - .02, k * .5 + .02], [-.02, .02], [-.05, .52], { color: STEEL, lid: false }); for (const y of [.18, .5]) s.box(f, [-.02, 2.02], [-.02, .02], [y, y + .04], { color: STEEL, under: true }); }
  }
}

/** A tub with a round bush. */
function tub(s, f, u, v, color, { radius = .3, high = .42, bush = .42, pot = '#a9785a' } = {}) {
  s.post(f, u, v, [-.05, high], radius, { sides: 8, color: pot, lid: { color: '#4b3a30' } }); s.bush(f.at(u, v), high - .06, bush, color);
}

/** Bicycles along the wall of 로스쿨관, at the end towards the road. */
function lawThings(s) {
  for (let k = 0; k < 10; k++) bicycle(s, LAW_SIDE, LAW_SIDE.length - 1.1 - k * .46 - (k > 5 ? .5 : 0), .5, ['#3f4a55', '#6f4a46', '#8f9a9e', '#34506e', '#59636b'][k * 3 % 5]);
}

/** Before 서호관: the terrace of the shop with its railing and two white parasols, a white bench on the grass. */
function westThings(s) {
  const f = WEST_FRONT, { rails, high } = WEST_TERRACE, white = { color: '#f4f3ee' };
  for (const line of rails) for (let k = 1; k < line.length; k++) {
    const rail = wallFrom(f.at(...line[k - 1]), f.at(...line[k]));
    s.box(rail, [-.04, rail.length + .04], [-.035, .035], [high - .07, high], { ...white, under: true }); s.box(rail, [0, rail.length], [-.02, .02], [.08, high - .16], { ...white, under: true });
  }
  for (const [u, v] of [[29.7, 4.95], [34.2, 5]]) {
    s.post(f, u, v, [-.05, 1.32], .035, { sides: 5, color: STEEL, lid: false });
    s.gable(f, [u - .95, u + .95], [v - .8, v + .8], 1.12, .24, { ...white, over: 0, style: 'plain' }); s.box(f, [u - .95, u + .95], [v - .8, v + .8], [1.06, 1.12], { ...white, under: true });
    s.box(f, [u - .34, u + .34], [v - .28, v + .28], [.36, .4], { color: '#e7e2d6', under: true });
    for (const side of [-1, 1]) s.box(f, [u + side * .66 - .13, u + side * .66 + .13], [v - .15, v + .15], [-.05, .24], { color: '#57514b' });
  }
  s.box(f, [31.6, 32.5], [9, 9.35], [-.05, .24], white);
}

/** In the western court of 제1생활관: tubs with clipped bushes, a glazed well, the white parapet towards the south. */
function dormThings(s) {
  const f = DORM_COURT, { line, high, half } = DORM_PARAPET, DARK = '#4f7d45', PALE = '#a9b34f';
  for (const [u, v, color, bush] of [[4.85, 5.6, DARK, .5], [8.6, 7.25, DARK, .5], [8.6, 3.65, PALE, .46], [5.7, .6, PALE, .5], [2.65, .75, DARK, .52], [4.3, .8, '#a4574a', .3], [10, .75, '#8a7a4a', .4]]) tub(s, f, u, v, color, { bush });
  s.box(f, [5.35, 6.85], [2.4, 3.3], [-.05, .3], { color: '#f1f1ec', lid: { color: '#e9ebe8' } }); s.box(f, [5.5, 6.7], [2.55, 3.15], [.28, .33], { color: '#33484d' });
  for (let k = 1; k < line.length; k++) { const wall = wallFrom(f.at(...line[k - 1]), f.at(...line[k])); s.box(wall, [-half, wall.length + half], [-half, half], [-.3, high], { color: '#eceae4', lid: { color: '#f7f6f1' } }); }
  for (const v of [7.8, 5.4, 3.3]) s.bush(f.at(v === 5.4 ? 12.75 : 11.75, v), .1, .3, DARK);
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
  for (let k = 0; k < 7; k++) bicycle(s, TWO_FRONT, 63.6 + k * .4, -.35, ['#b9c0c2', '#4f7fb4', '#c9574f', '#e3e2dc'][k % 4]);
}

/** A long row of bicycles before the wing of 하이테크센터, along the lawn beside its drive. */
function techThings(s) {
  const f = wallFrom(techAt(-23, -12.5), techAt(-15.6, -12.9));
  for (let k = 0; k < 13; k++) bicycle(s, f, .5 + k * .52, .12, ['#3f4a55', '#8f9a9e', '#5b4038', '#3f4a55', '#4f7fb4'][k * 3 % 5]);
}

/** Small things follow the ground under each of their corners; what is stiff and large stands `at` one place. */
export function* streetSteps() {
  const gate = new Shell(), south = new Shell(), plane = new Shell(), yards = new Shell(), lawns = new Shell(), north = new Shell(), water = new Shell(), halls = new Shell(), tech = new Shell();
  gateBarrier(gate); gateHouse(gate); yield;
  yield* gateYardSteps(yards);
  board(south, frontAt(-24.72, 19.2), frontAt(-30, 24), { wide: .5, low: .8, high: 1.2, color: '#48606f' });
  board(south, frontAt(-23.75, -7.05), frontAt(-27, -7.05));
  yield;
  aircraft(plane); lawnThings(lawns); lawThings(lawns); yield;
  northThings(north); westThings(north); laneThings(north); dormThings(yards); dreamThings(yards); yield;
  pavilion(water); pavilionBridge(lawns); yield;
  hallsThings(halls); techThings(tech); yield;
  return [{ id: 'street_gate', shell: gate }, { id: 'street_lawns', shell: lawns }, { id: 'street_yards', shell: yards }, { id: 'street_south', shell: south }, { id: 'street_north', shell: north }, { id: 'street_aircraft', shell: plane, at: AIRCRAFT.wheels }, { id: 'street_pavilion', shell: water, at: PAVILION }, { id: 'street_halls', shell: halls, at: HALLS_YARD.at(HALLS_YARD.length / 2, -8) }, { id: 'street_tech', shell: tech }];
}
