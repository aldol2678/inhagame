import {
  BANK_SIDE, bankLevel, BRICK_BAND, BRICK_PATH, east, eastKerb, FLOOR, FOUNTAIN, FRAMED_BED, gardenGround, GINKGO_BED, HEDGE_SQUARE, innerRun, LAWNS, LOW_KERB, MAIN_WAY, OLIVE_BED,
  outerRun, PLANTERS, PROMENADE_BED, RAMPS, SHRUB_SQUARE, STAGE, stageFloor, STAIR, TABLET_BED, terraceLevel, UPPER_PLACE, WAY_DOWN, wayLevel, west, YARD
} from './fountain-garden.js';
import { frontAt, frontOf, frontRing, promenadeHills } from './library-front.js';
import { LEVEL, PAINT, along, rounded } from './road-tools.js';

// The ground of the garden with the fountain, north-east of 정석학술정보관, and the
// marks on the two roads beside it. Its floor lies a little above the hills the
// picture has there, so its sheets are laid as a raised floor; the bank below the
// promenade is the hill itself.

const SUNK = -.6;                      // the game's own floor in this garden
const pair = ({ x, z }) => [x, z];
/** Places between two values, no further than `gap` apart. */
const stops = (from, to, gap) => { const parts = Math.ceil((to - from) / gap); return Array.from({ length: parts + 1 }, (_, k) => from + (to - from) * k / parts); };

export function fountainGarden(s) {
  const lay = (paint, corners, y = LEVEL.paving) => s.area(paint, frontRing(corners), y), top = promenadeHills;
  /** A sheet in small fields that follows a height; `us` may be lines that lean with `v`. */
  const fields = (paint, us, vs, level, y = LEVEL.lot) => s.raised(place => level(...frontOf(...place)), () => {
    const at = (u, v) => [typeof u === 'function' ? u(v) : u, v];
    for (let i = 1; i < us.length; i++) for (let j = 1; j < vs.length; j++) lay(paint, [at(us[i - 1], vs[j - 1]), at(us[i], vs[j - 1]), at(us[i], vs[j]), at(us[i - 1], vs[j])], y);
  });
  const land = (u, v) => gardenGround(u, v, top(u)), floor = work => s.raised(() => FLOOR, work);

  // The paved floor, and what lies on it.
  const { inner, middle, outer, turn, end, foot, high } = RAMPS;
  floor(() => {
    lay(PAINT.clay, [[46.2, -25.42], [53.2, -25.42], [53.2, WAY_DOWN.foot], [54.4, WAY_DOWN.foot], [54.4, -21.95], [55, -21.95], [55, -22.8], [58.2, -22.8], [58.2, -21.3], [65.2, -21.3], [65.2, -22.38], [71.92, -22.38], [71.92, -9], [inner(-9), -9], [inner(foot), foot], [middle(foot), foot], [middle(PROMENADE_BED), PROMENADE_BED], [BANK_SIDE, PROMENADE_BED], [BANK_SIDE, -4.92], [46.2, -4.92]], LEVEL.lot);
    lay(PAINT.cobble, YARD); lay(PAINT.cobble, UPPER_PLACE, LEVEL.bed);
    lay(PAINT.blush, MAIN_WAY); lay(PAINT.blush, [[59, -4.94], [59, -6.1], [MAIN_WAY[4][0] + .02, -6.1], [MAIN_WAY[4][0] + .02, -5.4], [71.7, -5.4], [71.7, -4.94]]); lay(PAINT.brick, BRICK_BAND, LEVEL.fill); lay(PAINT.brick, BRICK_PATH, LEVEL.bed);
    lay(PAINT.rose, [[71.9, -2.8], [74.9, -2.8], [75, -1.3], [71.9, -1.3]]);
    lay(PAINT.umber, stageFloor(), LEVEL.bed);
    for (const angle of [-54, -18, 18, 54]) { const a = angle * Math.PI / 180, at = r => pair(frontAt(STAGE.middle[0] + Math.cos(a) * r, STAGE.middle[1] + Math.sin(a) * r)); s.line([at(.2), at(STAGE.floor)], { paint: PAINT.edge, width: .05, y: LEVEL.fill }); }
    const ring = (r, from, to) => Array.from({ length: 9 }, (_, k) => { const a = (from + (to - from) * k / 8) * Math.PI / 180; return [FOUNTAIN.at[0] + Math.cos(a) * r, FOUNTAIN.at[1] + Math.sin(a) * r]; });
    lay(PAINT.brick, [...ring(FOUNTAIN.radius + .46, -100, 100), ...ring(FOUNTAIN.radius - .1, 100, -100)], LEVEL.fill);
    for (const lawn of LAWNS) s.bed(rounded(frontRing(lawn), .5), PAINT.lawn, .1);
    s.bed(frontRing(OLIVE_BED), PAINT.litter, .2); s.bed(frontRing(HEDGE_SQUARE), PAINT.litter, .12); s.bed(rounded(frontRing(GINKGO_BED), .3), PAINT.litter, .12); s.bed(frontRing(SHRUB_SQUARE), PAINT.litter, .1); s.bed(frontRing(TABLET_BED), PAINT.litter, .12);
    s.bed(frontRing([[58.7, -16.5], [59.22, -16.5], [59.22, -6.5], [58.7, -6.5]]), PAINT.litter, .06);
    s.bed(frontRing(FRAMED_BED), PAINT.lawn, .16); lay(PAINT.rose, [FRAMED_BED[0], FRAMED_BED[1], [57, -21], [55.25, -21]], LEVEL.fill);
    for (const { outer: square } of PLANTERS) lay(PAINT.umber, square, LEVEL.fill);
  });

  // Beside the library: slabs from the foot of the ramp to the garden, and the asphalt that comes in from the road.
  lay(PAINT.cobble, [[41.4, -17.6], [43.4, -17.6], [43.4, -25.44], [46.24, -25.44], [46.24, -4.94], [43.4, -4.94], [43.4, -6.2], [41.4, -7]]);
  lay(PAINT.lot, [[41.5, -30.5], [45.9, -30.5], [45.9, -25.4], [43.38, -25.4], [43.38, -26.4], [41.5, -27.2]], LEVEL.lot);
  fields(PAINT.lot, [45.5, 49, 53.2], [LOW_KERB - .05, -29, -25.4], land);
  s.raised(place => land(...frontOf(...place)), () => s.bays(...frontRing([[53, -26.35], [50.45, -26.35]]), { deep: 2.6, blue: [1] }));
  const { sides: [w0, w1], lane, top: landing } = WAY_DOWN;
  fields(PAINT.umber, [w0 - .02, w1], [LOW_KERB - .05, lane, landing], (u, v) => wayLevel(v)); fields(PAINT.sandstone, [w0, w0 + .2], [LOW_KERB, lane, landing], (u, v) => wayLevel(v), LEVEL.bed); fields(PAINT.sandstone, [w1 - .2, w1], [LOW_KERB, lane, landing], (u, v) => wayLevel(v), LEVEL.bed);

  // The banks: below the promenade, behind the wall along the lower road, and the wood that climbs to the upper one.
  const bank = [-4.95, -4, -3, -2, -1.2, -.5, -.005];
  lay(PAINT.litter, [[41.45, -5], [46.75, -5], [46.9, .24], [41.45, .24]]); lay(PAINT.litter, [[46.8, 0], [51, 0], [51, .24], [46.8, .24]]);
  fields(PAINT.litter, [v => west(v) - .1, 47.6, 48.4, 49.2, 50], bank, land); lay(PAINT.litter, [[49.9, -4.95], [69.9, -4.95], [69.9, -.005], [49.9, -.005]], SUNK + LEVEL.paving);
  for (const [u0, u1] of [STAIR.sides, [RAMPS.middle(0) - .4, 75.5]]) lay(PAINT.slab, [[u0 - .1, -.004], [u1 + .1, -.004], [u1 + .1, .3], [u0 - .1, .3]]);
  fields(PAINT.litter, [69.8, 70.4, 71.1, BANK_SIDE], bank, (u, v) => bankLevel(u, v, top(u)));
  fields(PAINT.litter, [BANK_SIDE, 73.4, v => middle(v)], [PROMENADE_BED, .1], u => top(u) - .12);
  for (const [u0, u1, v1] of [[55, 56.57, -22.8], [56.57, 58.2, -22.8], [58.2, 61.7, -21.3], [61.7, 65.2, -21.3]]) fields(PAINT.soil, [u0, u1], [LOW_KERB - .05, -28.9, -28.6, -28.3, v1], terraceLevel);
  fields(PAINT.soil, stops(65.2, 71.9, 1.15), stops(LOW_KERB - .05, -22.35, 1), land);
  fields(PAINT.soil, [0, 1, 2, 3].map(k => v => 71.88 + (east(v) - 71.6) * k / 3), stops(LOW_KERB - .05, end - .02, 1.05), land); fields(PAINT.soil, [71.88, 72.5, 73.2], [end - .02, -9.6, -8.95], land);
  const kerb = v => [eastKerb(v), v];
  lay(PAINT.soil, [[east(LOW_KERB) - .3, LOW_KERB - .05], kerb(LOW_KERB - .05), kerb(end), [east(end) - .3, end]]); lay(PAINT.lawn, [[outer(end), end], kerb(end), kerb(0), [outer(0), 0]]);

  // The ramp at the junction: along the outer wall, around, and back on the inner side.
  fields(PAINT.slab, [middle, outer], [turn, -4.4, .02], (u, v) => outerRun(v, top(u)));
  fields(PAINT.slab, [inner, middle], [turn, foot], (u, v) => innerRun(v)); fields(PAINT.slab, [v => inner(Math.max(v, turn)) - .05, outer], [end, turn], () => high);
  lay(PAINT.slab, [[middle(.1), -.02], [outer(.1), -.02], [outer(.1), .3], [middle(.1), .3]]);
}

/** The roads around that garden: they are wider than the game has them, and say how fast one may drive. */
export function fountainRoads(s) {
  const place = (u, v) => pair(frontAt(u, v));
  // The lower one, between the courts and the garden.
  s.area(PAINT.road, frontRing([[41.6, -30.9], [41.6, -30.3], [45.6, LOW_KERB], [75.3, LOW_KERB], [76.2, -29], [76.75, -28.4], [76.95, -27.6], [78, -27.6], [78, -30.6]]));
  s.clear(frontRing([[41.5, -29], [41.5, -31.2], [79, -31.2], [79, -29]]), [PAINT.white]);
  const yellow = { paint: PAINT.yellow, dash: 1.15, gap: 1.35 }, west = -32.85, eastward = -30.2;
  s.dashes(place(43.6, -31.5), place(54.9, -31.5), yellow); s.dashes(place(58, -31.5), place(73.2, -31.5), yellow);
  s.limit(20, place(65.3, west), place(50, west), { radius: .8 }); s.word('천천히', place(63.7, west), place(50, west), { size: .6 });
  s.limit(20, place(46.6, eastward), place(60, eastward), { radius: .8 }); s.word('천천히', place(48.3, eastward), place(60, eastward), { size: .6 });
  s.hump(place(74.4, -33.9), place(74.4, LOW_KERB), 1.6);
  // The upper one, along the plane trees; `r` runs away from the junction, plus is the side of the trees.
  const r = along(place(80.84, 1.74), place(78.79, -26.47)), up = .88, down = -.88, u = v => (1.74 - v) * r.length / 28.21;
  s.limit(20, r.at(u(-.3), up), r.at(u(-20), up), { radius: .8 }); s.word('천천히', r.at(u(-1.95), up), r.at(u(-20), up), { size: .5 });
  s.limit(20, r.at(u(-7.4), down), r.at(u(0), down), { radius: .8 }); s.word('천천히', r.at(u(-5.8), down), r.at(u(0), down), { size: .5 });
  s.hump(r.at(u(-3.8), -1.7), r.at(u(-3.8), 1.7), 1.6); s.hump(r.at(u(-23.9), -1.7), r.at(u(-23.9), 1.7), 1.2);
  s.arrow(r.at(u(-20.2), up), r.at(u(-22.6), up)); s.zebra(r.at(u(-28.5), -1.7), r.at(u(-28.5), 1.7), 1.3);
}
