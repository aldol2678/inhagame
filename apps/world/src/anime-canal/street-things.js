import { aircraft, AIRCRAFT } from './aircraft.js';
import { Shell, wallFrom } from './building-shapes.js';
import { GATE_LANE } from './campus-ways.js';
import { canalAt, LAWN_PLANTER, POOL_STONE } from './canal-roads.js';
import { gateHouse, gateYardSteps } from './house-gate.js';
import { frontAt } from './library-front.js';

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

/** Small things follow the ground under each of their corners; what is stiff and large stands `at` one place. */
export function* streetSteps() {
  const gate = new Shell(), south = new Shell(), plane = new Shell(), yards = new Shell(), lawns = new Shell();
  gateBarrier(gate); gateHouse(gate); yield;
  yield* gateYardSteps(yards);
  board(south, frontAt(-24.72, 19.2), frontAt(-30, 24), { wide: .5, low: .8, high: 1.2, color: '#48606f' });
  board(south, frontAt(-23.75, -7.05), frontAt(-27, -7.05));
  yield;
  aircraft(plane); lawnThings(lawns); yield;
  return [{ id: 'street_gate', shell: gate }, { id: 'street_lawns', shell: lawns }, { id: 'street_yards', shell: yards }, { id: 'street_south', shell: south }, { id: 'street_aircraft', shell: plane, at: AIRCRAFT.wheels }];
}
