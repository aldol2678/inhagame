import { fiveAt } from './five-front.js';
import { courtAt, EVENING_EDGE, eveningAt, nabiAt, NORTH_END, NORTH_FRONT, TWO_PATH, TWO_STEPS, TWO_STRIP, twoAt, WEST_COURT, WEST_STONES, WEST_TERRACE, westAt } from './house-annexes.js';
import { KIND } from './ground-kinds.js';
import { LEVEL, PAINT, rounded } from './road-tools.js';
import { within } from './real-map.js';

// The ground around some houses, where the game has a bare plaza or a plain lane:
// the paved forecourt of 서호관 with the lane and the car park between it, 나빌레관
// and the road; the court of 제1생활관; the lane between 2호관 and 인경호. Read off
// one to three aerial photographs each; what the crowns of the trees hide is a guess.

const ring = (at, places) => places.map(([u, v]) => at(u, v));
/** Before 서호관: reddish fields between the stones, steps of red stone and the shade below them, the boards of the terrace. */
const BLUSH = Object.freeze({ kind: KIND.setts, paint: '#c79a8c' }), STEP = Object.freeze({ kind: KIND.setts, paint: '#bf8d7a' }), RISE = Object.freeze({ kind: KIND.marking, paint: '#6b4a44' }), DECK = Object.freeze({ kind: KIND.marking, paint: '#87514a' });

/** 서호관: [along its front from the north-western corner, out in front of it]. */
export function westLot(s) {
  const at = westAt, lay = (paint, places, y) => s.area(paint, ring(at, places), y), { steps, garden, strip, bollards, lawn, mouth } = WEST_COURT, back = places => [...places].reverse();
  // Grass west of the car park and in the wood towards the road, fallen leaves along the kerb.
  lay(PAINT.wild, [[-4.3, 8.3], [1.1, 8.3], [1.1, 16.85], [.6, 16.9], [-3, 17.6], [-4.3, 16.9]]); lay(PAINT.wild, [[-.3, .05], [4.9, .05], [4.9, 1.35], [-.3, 1.35]]);
  s.area(PAINT.wild, [[-82, 93.95], [-71.2, 89.55], [-64.9, 91.7], [-62.9, 93.6], ...ring(at, [[41.2, 8.9], ...back(garden), ...back(steps), ...back(strip), [13.4, 5.6], [10, 5.3], [10, 16.8], [12.6, 17.5], [24, 17.6]])]);
  s.area(PAINT.litter, [[-104.4, 105], [-82, 93.95], ...ring(at, [[24, 17.6], [12.6, 17.5], [10, 16.8], [1.1, 16.85], [.6, 16.9], [-3, 17.6]])]);
  // The asphalt: along the front, round the island with the cedar into the car park; and between the forecourt and the lane before 5호관.
  lay(PAINT.lot, [mouth[1], [20.1, 1.35], [-.3, 1.35], [-.3, -1.6], [-4.1, -1.3], [-4.2, 2.6], [-4.2, 8.3], [1.1, 8.3], [1.1, 16.8], [10, 16.8], [10, 5.3], [13.4, 5.6], mouth[0]], LEVEL.lot);
  s.area(PAINT.road, [...ring(at, [bollards[0], [41.55, 5.2], [42.8, 4.4]]), [-58.1, 98.45], [-58.1, 97.8], fiveAt(-36.2, -1.3), fiveAt(-36.2, -6.5), ...ring(at, [[42.5, 10.4], [41.2, 8.9], garden.at(-1), ...back(bollards).slice(0, -1)])]);
  s.bed(rounded(ring(at, [[2.5, 3.6], [8.7, 3.6], [8.7, 5.3], [2.5, 5.3]]), .7), PAINT.soil, .12);
  s.bed(ring(at, [[11.2, 2], [18.2, 2], [18.2, 3.5], [11.2, 3.5]]), PAINT.soil, .1);
  // The planter at the foot of the wall.
  s.bed(ring(at, [[4.9, .05], [18.6, .05], [19.4, 1.1], [4.9, 1.1]]), PAINT.wild, .16);
  s.bays(at(1.15, 16.3), at(1.15, 7.1), { deep: 2.5, pitch: 1.15, blue: [2, 3], share: 1 });
  s.bays(at(9.95, 8.8), at(9.95, 15.7), { deep: 2.5, pitch: 1.15, share: 1 });
  s.park(ring(at, [[-4.1, 7.4], [-4.1, 6.1], [-1.7, 6.1], [-1.7, 7.4]]), 1);
  s.park(ring(at, [[4.8, 3.1], [4.8, 1.9], [7.2, 1.9], [7.2, 3.1]]), 1);

  // The forecourt: grey-beige stones with reddish fields in staggered rows, the same along the terrace; a low kerb towards the grass.
  const [from, to] = WEST_TERRACE.us, { out } = WEST_TERRACE, court = WEST_STONES, edge = { paint: PAINT.kerb, width: .14, y: LEVEL.fill };
  lay(PAINT.setts, court, LEVEL.lot); s.line(ring(at, mouth), edge); s.line(ring(at, [...strip, steps[0]]), edge); s.line(ring(at, [...back(garden), steps.at(-1)]), edge);
  for (let row = 0; row < 5; row++) for (let k = 0; k < 17; k++) {
    const u = 28 + (k + row % 2 / 2) * .82, v = 5.6 + row * 1.4 + (u > 34.2 && !row ? .1 : 0), field = [[u - .2, v - .4], [u + .2, v - .4], [u + .2, v + .4], [u - .2, v + .4]];
    if (field.every(([a, b]) => within([a, b + (b > v ? .12 : -.05)], court) && !(a < to + .15 && b < out + .1))) lay(BLUSH, field, LEVEL.bed);
  }
  // Two low steps lead down to the garden, a path of slate goes on from them to the avenue (avenue-plan.js).
  for (const [a, b, paint] of [[-.02, .34, STEP], [.34, .42, RISE], [.42, .74, STEP], [.74, .82, RISE]]) s.strip(paint, ring(at, steps), a, b, LEVEL.paving);
  // The deck of the terrace, trodden earth between the benches in the garden, the grass with the scooters.
  lay(DECK, [[from, 3.95], [to, 3.95], [to, out], [from, out]], LEVEL.line);
  s.area(PAINT.sand, rounded(ring(at, [[22.4, 8.4], [24.6, 8.1], [24.7, 12.7], [22.9, 13.1], [21.7, 10.8]]), .8), LEVEL.paving);
  s.bed(ring(at, lawn), PAINT.lawn, .1);
}

/** The court of 나빌레관 and the ground between it and the avenue: [along the gallery of its western wing from the south, out from it]. */
export function nabiCourt(s) {
  const path = places => ring(nabiAt, places);
  s.area(PAINT.setts, path([[-1.6, -6.4], [-1.6, 10.7], [.45, 10.6], [6.1, 11], [6.1, 6], [13.4, 6], [13.4, 0], [0, 0], [0, -6.4]]), LEVEL.lot);
  s.area(PAINT.litter, path([[-4, -10.6], [-3.68, 15.55], [-.33, 11.95], [.45, 10.6], [-1.6, 10.7], [-1.6, -10.6]]));
  // Yellow tiles to feel before the first step of the stair.
  s.area(PAINT.amber, path([[7.1, 1.95], [7.1, 2.75], [7.25, 2.75], [7.25, 1.95]]), LEVEL.line);
}

/** The western court of 제1생활관: [from the middle wing's inner corner to the south, out from that wing]. */
export function dormCourt(s) {
  const at = courtAt, lay = (paint, places, y) => s.area(paint, ring(at, places), y);
  lay(PAINT.ochre, [[1.5, 0], [1.5, 7.7], [.05, 7.7], [.05, 10.35], [12.15, 10.35], [12.15, 6.95], [13.15, 6.95], [13.15, 4.35], [12.15, 4.35], [12.15, 0]], LEVEL.paving);
  lay(PAINT.pebbles, [[1.5, .05], [1.5, 1.5], [12.15, 1.5], [12.15, .05]], LEVEL.bed);
  s.line([at(1.6, 1.55), at(12.1, 1.55)], { paint: PAINT.rubber, width: .1, y: LEVEL.fill });
  for (const u of [4, 6.1, 8.2, 10.2]) s.line([at(u, 1.65), at(u, 10.3)], { paint: PAINT.joint, width: .08, y: LEVEL.fill });
  for (const out of [4.4, 7.3]) s.line([at(1.6, out), at(12.1, out)], { paint: PAINT.joint, width: .05, y: LEVEL.fill });
}

/** The lane behind 2호관: [along the front of its wing from the street, out in front of it]. */
export function twoLane(s) {
  const at = twoAt, lay = (paint, places, y) => s.area(paint, ring(at, places), y), kerbside = (u, near, far) => s.park(ring(at, [[u - 1.3, near], [u + 1.3, near], [u + 1.3, far], [u - 1.3, far]]), .92);
  // Cars stand under the ginkgos along its edge towards the pond in the southern half; along the wall in the northern one there are ten bays (November 2026).
  lay(PAINT.road, [[13.5, 6.2], [14.3, 7.4], [35.2, 7.1], [36, 6]]); for (const u of [15.7, 18.7, 21.7, 30.7, 33.7]) kerbside(u, 7.2, 6.15);
  lay(PAINT.road, [[39.4, 3.6], [40.3, 1.25], [71, 1.25], [71, 3.6]]); s.bays(at(41, 1.32), at(64.6, 1.32), { deep: 1.23, pitch: 2.36, front: true, share: .95 });
  // At the corner of the house bays with white lines on both sides of the lane; a forecourt, a strip of lawn with a path to the
  // wall, and a pale ramp that goes down beside it.
  lay(PAINT.road, [[6.4, 1.95], [24.1, 1.95], [24.1, 3.4], [6.4, 3.4]]); s.bays(at(6.7, 2.02), at(23.8, 2.02), { deep: 1.03, pitch: 2.85, front: true, share: .84 });
  lay(PAINT.road, [[1.7, 5.9], [13.8, 5.9], [13.8, 7.18], [1.7, 7.18]]); s.bays(at(13.6, 7.12), at(2, 7.12), { deep: 1.03, pitch: 2.9, front: true, share: .92 });
  s.dashes(at(-1.4, 4.62), at(41, 4.5), { dash: 1, gap: 1.05, width: .1, paint: PAINT.yellow });
  const { out, path, ramp } = TWO_STRIP; lay(PAINT.road, [[2.3, 1.3], [6.4, 1.3], [6.4, 3.4], [2.3, 3.4]]);
  lay(PAINT.concrete, [[path[0], .04], [path[1], .04], [path[1], out], [path[0], out]]); lay(PAINT.concrete, [[ramp[0], 1.12], [ramp[1], 1.12], [ramp[1], out], [ramp[0], out]]);
  lay(PAINT.edge, [[ramp[0] + .35, 1.8], [ramp[0] + .45, 1.56], [ramp[1] - .2, 1.8]], LEVEL.bed); s.strip(PAINT.kerb, [at(ramp[0], .04), at(ramp[0], out)], -.08, .08, LEVEL.bed);
  // The landing before the entrance; trodden ground before and behind the timber steps down to the walk along the shore.
  const [from, to] = TWO_STEPS.us; lay(PAINT.concrete, [[from - .6, .05], [to + .6, .05], [to + .6, 3.6], [from - .6, 3.6]]);
  for (const [from, to] of [[6.4, TWO_PATH.from + .1], [TWO_PATH.to - .1, TWO_PATH.to + .3]]) lay(PAINT.loam, [[TWO_PATH.u - TWO_PATH.half, from], [TWO_PATH.u + TWO_PATH.half, from], [TWO_PATH.u + TWO_PATH.half, to], [TWO_PATH.u - TWO_PATH.half, to]]);
  // The place of the fire brigade, and four bays towards the pond.
  s.fire(ring(at, [[41.6, 2.85], [46.9, 2.85], [46.9, 5.9], [41.6, 5.9]]), at(44.25, -9), { size: .56, high: .78, band: .36, number: '' });
  lay(PAINT.road, [[46.4, 5.9], [46.4, 8.9], [52.8, 8.9], [52.8, 5.8]]); s.bays(at(46.6, 6.35), at(52.6, 6.35), { deep: 2.4, pitch: 1.5, blue: [3], share: .4 });
  s.dashes(at(47.6, 4.25), at(70.4, 4.05), { dash: 1, gap: 1.05, width: .1, paint: PAINT.yellow });
  // A bed with a maple in the small yard behind the wing.
  s.bed(ring(at, [[14.2, -11.8], [16.6, -11.8], [16.6, -9.4], [14.2, -9.4]]), PAINT.leaves, .14);
  // Across the yard: the bed with clipped balls before 북관, and the strip for a hedge along its canopy.
  const north = (wall, places) => places.map(([u, v]) => { const { x, z } = wall.at(u, v); return [x, z]; });
  s.bed(north(NORTH_FRONT, [[8, 1.35], [24.4, 1.35], [24.4, 2.3], [8, 2.3]]), PAINT.soil, .1);
  s.strip(PAINT.soil, north(NORTH_END, [[-.8, 2.2], [10.4, 2.2]]), -.68, .68, LEVEL.bed);
}

/** The lot before 평생교육관, reached over a crossing from the ring road: three rows of cars, a few more beside the wood in the west. */
export function eveningLot(s) {
  const at = eveningAt, path = places => ring(at, places);
  s.area(PAINT.lot, [[46.3, -94.5], [46.5, -93.8], [46.5, -90.65], [49.2, -90.65], [49.2, -93.9], ...path([[4.6, 23], [5.9, 25.4], [19.2, 25.4], [20.1, 11.3], [16, 8]]), ...[...EVENING_EDGE].reverse()]);
  s.zebra([46.6, -92.6], [49.1, -92.6], 1.1, { bar: .23, step: .42 });
  s.bays(at(19.1, 22.95), at(6.2, 22.95), { deep: 2.4, pitch: 1.24, blue: [-1], share: .92 });
  s.bays(at(19, 17.45), at(-1.6, 17.45), { deep: 2.4, pitch: 1.22, share: .95 }); s.bays(at(-2.6, 16.55), at(19, 16.55), { deep: 2.4, pitch: 1.22, share: .92 });
  s.bed(rounded(path([[-2.4, 16.68], [-2.4, 17.32], [19.2, 17.32], [19.2, 16.68]]), .2), PAINT.soil, .1);
  s.bays(at(-8.2, 12.5), at(-6.8, 19), { deep: 2.4, pitch: 1.3, share: .9 });
  s.fire(path([[6.4, 14], [12.2, 14], [12.2, 12], [6.4, 12]]), at(20, 13), { size: .5, high: .7, band: .34 });
  s.bed(path([[19.4, 23], [19.4, 23.9], [20.3, 23.9], [20.3, 23]]), PAINT.litter, .08);       // the pit of the great plane at the corner
}
