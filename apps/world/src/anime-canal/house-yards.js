import { courtAt, EVENING_EDGE, eveningAt, nabiAt, NORTH_END, NORTH_FRONT, TWO_PATH, TWO_STEPS, TWO_STRIP, twoAt, WEST_TERRACE, westAt } from './house-annexes.js';
import { LEVEL, PAINT, rounded } from './road-tools.js';

// The ground around some houses, where the game has a bare plaza or a plain lane:
// the paved forecourt of 서호관 with the lane and the car park between it, 나빌레관
// and the road; the court of 제1생활관; the lane between 2호관 and 인경호. Read off
// one to three aerial photographs each; what the crowns of the trees hide is a guess.

const ring = (at, places) => places.map(([u, v]) => at(u, v));

/** 서호관: [along its front from the north-western corner, out in front of it]. */
export function westLot(s) {
  const at = westAt, lay = (paint, places, y) => s.area(paint, ring(at, places), y);
  // Grass west of the car park and in the wood towards the road, fallen leaves along the kerb.
  lay(PAINT.wild, [[-4.3, 8.3], [1.1, 8.3], [1.1, 16.85], [.6, 16.9], [-3, 17.6], [-4.3, 16.9]]); lay(PAINT.wild, [[-.3, .05], [4.9, .05], [4.9, 1.35], [-.3, 1.35]]);
  const corner = [[36.8, 9.8], [32.3, 9.95], [31.6, 8.3], [29.9, 7.9], [28.9, 8.2], [28.2, 8.9]], lane = [[28.2, 8.9], [23.4, 7.9], [20, 6.9], [13.4, 5.6], [10, 5.3]];
  s.area(PAINT.wild, [[-82, 93.95], [-71.2, 89.55], [-64.9, 91.7], [-62.9, 93.6], ...ring(at, [...corner, ...lane.slice(1), [10, 16.8], [12.6, 17.5], [24, 17.6]])]);
  s.area(PAINT.litter, [[-104.4, 105], [-82, 93.95], ...ring(at, [[24, 17.6], [12.6, 17.5], [10, 16.8], [1.1, 16.85], [.6, 16.9], [-3, 17.6]])]);
  // The asphalt: along the front, round the island with the cedar into the car park, and on between the two houses.
  lay(PAINT.lot, [[27.5, 3.95], [22.4, 3.95], [20.1, 1.35], [-.3, 1.35], [-.3, -1.6], [-4.1, -1.3], [-4.2, 2.6], [-4.2, 8.3], [1.1, 8.3], [1.1, 16.8], [10, 16.8], ...[...lane].reverse(), [28.2, 7.4]], LEVEL.lot);
  s.bed(rounded(ring(at, [[2.5, 3.6], [8.7, 3.6], [8.7, 5.3], [2.5, 5.3]]), .7), PAINT.soil, .12);
  s.bed(ring(at, [[11.2, 2], [18.2, 2], [18.2, 3.5], [11.2, 3.5]]), PAINT.soil, .1);
  // The planter at the foot of the wall.
  s.bed(ring(at, [[4.9, .05], [18.6, .05], [19.4, 1.1], [4.9, 1.1]]), PAINT.wild, .16);
  s.bays(at(1.15, 16.3), at(1.15, 7.1), { deep: 2.5, pitch: 1.15, blue: [2, 3], share: 1 });
  s.bays(at(9.95, 8.8), at(9.95, 15.7), { deep: 2.5, pitch: 1.15, share: 1 });
  s.park(ring(at, [[-4.1, 7.4], [-4.1, 6.1], [-1.7, 6.1], [-1.7, 7.4]]), 1);
  s.park(ring(at, [[4.8, 3.1], [4.8, 1.9], [7.2, 1.9], [7.2, 3.1]]), 1);

  // Brownish slabs before the hall in dark-edged rows; the grass of the wood reaches in at one corner.
  const court = [[27.5, 3.95], [38.3, 3.95], [37.9, .05], [40.5, .05], [41.3, 5], [43.2, 9.4], [43.5, 10.1], ...corner, [28.2, 7.4]];
  lay(PAINT.loam, court, LEVEL.lot); s.hatch(ring(at, court), at(34, 9), at(35.2, 6.9), { step: .92, width: .12, paint: PAINT.walkway, y: LEVEL.bed });
  const [from, to] = WEST_TERRACE.us; lay(PAINT.walkway, [[from, 3.95], [to, 3.95], [to, WEST_TERRACE.out], [from, WEST_TERRACE.out]], LEVEL.line);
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
  // Cars stand under the ginkgos along its edge towards the pond in the southern half, along the wall in the northern one.
  lay(PAINT.road, [[13.5, 6.2], [14.3, 7.4], [35.2, 7.1], [36, 6]]); for (const u of [15.7, 18.7, 21.7, 30.7, 33.7]) kerbside(u, 7.2, 6.15);
  lay(PAINT.road, [[36.9, 3.6], [37.7, 1.9], [52.6, 1.9], [53.4, 3.4]]); for (const u of [39.1, 42.1, 45, 47.9, 50.9]) kerbside(u, 2, 3.05);
  // At the corner of the house bays with white lines on both sides of the lane; a forecourt, a strip of lawn with a path to the
  // wall, and a pale ramp that goes down beside it.
  lay(PAINT.road, [[6.4, 1.95], [24.1, 1.95], [24.1, 3.4], [6.4, 3.4]]); s.bays(at(6.7, 2.02), at(23.8, 2.02), { deep: 1.03, pitch: 2.85, front: true, share: .84 });
  lay(PAINT.road, [[1.7, 5.9], [13.8, 5.9], [13.8, 7.18], [1.7, 7.18]]); s.bays(at(13.6, 7.12), at(2, 7.12), { deep: 1.03, pitch: 2.9, front: true, share: .92 });
  s.dashes(at(-1.4, 4.62), at(45.8, 4.5), { dash: 1, gap: 1.05, width: .1, paint: PAINT.yellow });
  const { out, path, ramp } = TWO_STRIP; lay(PAINT.road, [[2.3, 1.3], [6.4, 1.3], [6.4, 3.4], [2.3, 3.4]]);
  lay(PAINT.concrete, [[path[0], .04], [path[1], .04], [path[1], out], [path[0], out]]); lay(PAINT.concrete, [[ramp[0], 1.12], [ramp[1], 1.12], [ramp[1], out], [ramp[0], out]]);
  lay(PAINT.edge, [[ramp[0] + .35, 1.8], [ramp[0] + .45, 1.56], [ramp[1] - .2, 1.8]], LEVEL.bed); s.strip(PAINT.kerb, [at(ramp[0], .04), at(ramp[0], out)], -.08, .08, LEVEL.bed);
  // The landing before the entrance; trodden ground before and behind the timber steps down to the walk along the shore.
  const [from, to] = TWO_STEPS.us; lay(PAINT.concrete, [[from - .6, .05], [to + .6, .05], [to + .6, 3.6], [from - .6, 3.6]]);
  for (const [from, to] of [[6.4, TWO_PATH.from + .1], [TWO_PATH.to - .1, TWO_PATH.to + .3]]) lay(PAINT.loam, [[TWO_PATH.u - TWO_PATH.half, from], [TWO_PATH.u + TWO_PATH.half, from], [TWO_PATH.u + TWO_PATH.half, to], [TWO_PATH.u - TWO_PATH.half, to]]);
  // The place of the fire brigade, four bays towards the pond, and two hatched bands from there to the back gate.
  s.fire(ring(at, [[46.3, 3.25], [52.2, 3.25], [52.2, 6.05], [46.3, 6.05]]), at(49.25, -9), { size: .6, high: .78, band: .36, number: '' });
  lay(PAINT.road, [[46.4, 5.9], [46.4, 8.9], [52.8, 8.9], [52.8, 5.8]]); s.bays(at(46.6, 6.35), at(52.6, 6.35), { deep: 2.4, pitch: 1.5, blue: [3], share: .4 });
  for (const [near, far] of [[3, 3.42], [5.35, 5.77]]) s.hatch(ring(at, [[53.2, near], [66, near], [66, far], [53.2, far]]), at(53.2, near), at(53.55, far), { step: .4, width: .15, paint: PAINT.yellow });
  s.dashes(at(54, 4.4), at(65.6, 4.4), { dash: .8, gap: .5, width: .09, paint: PAINT.yellow });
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
}
