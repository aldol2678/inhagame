// What grows where in the anime look, as rows, groves and single plants. Read by
// bake-anime-plants.mjs, which moves or drops every plant that would stand on a
// road, a path, a doorstep, a bench or too close to a wall.
//
// Kinds, colours and rough places follow aerial and field photos of November
// 2026 and 2025. They are read by eye: no tree was measured. Around the campus
// trees stand where satellite pictures are green and along the large streets;
// which kinds they are is made up.
import { AIRCRAFT } from '../src/anime-canal/aircraft.js';
import { DREAM_TERRACE, DREAM_YARD, dreamAt, EVENING_HEDGE, NABI_TREE, nabiAt, NORTH_END, NORTH_FRONT, twoAt, westAt } from '../src/anime-canal/house-annexes.js';
import { LAW_AISLE, LAW_ROAD, PLANE_WALK, SHORE_WALK, YARD_BED } from '../src/anime-canal/campus-ways.js';
import { canalAt, LAWN_KERB } from '../src/anime-canal/canal-roads.js';
import { fiveAt } from '../src/anime-canal/five-front.js';
import { LAWN_TIP, PLANTERS as GATE_TROUGHS, streetAt } from '../src/anime-canal/gate-front.js';
import { eastKerb, GINKGO_BED, HEDGE_SQUARE, LAWNS as GARDEN_LAWNS, PLANTERS, SHRUB_SQUARE } from '../src/anime-canal/fountain-garden.js';
import { backAt, CORNER_BED, LANE_BED, TROUGHS } from '../src/anime-canal/hall-back.js';
import { BENCH, frontAt, LAWN_BEDS } from '../src/anime-canal/library-front.js';
import { LOW_BED, measured } from '../src/anime-canal/library-garden.js';
import { inCourts, inStadium } from '../src/anime-canal/sports-ground.js';
import { between } from '../src/anime-canal/library-frame.js';
import { techAt } from '../src/anime-canal/tech-square.js';
import { BEDS, PLANE_LANE, towerAt, TREES, walkAt } from '../src/anime-canal/tower-square.js';

const at = (x, z) => ({ x, z });
/** A hedge in a kerb that stands on the paving on purpose: from, to. */
export const ON_PAVING = Object.freeze({ gate: [...GATE_TROUGHS[0], ...GATE_TROUGHS.at(-1)], lot: EVENING_HEDGE.flat() });

const list = numbers => { const out = []; for (let i = 0; i < numbers.length; i += 2) out.push(at(numbers[i], numbers[i + 1])); return out; };

/**
 * Colours and kinds are written as `kind:colour*weight`, sizes as [from, to].
 * Offsets are measured from the middle of a line, plus = left of its direction;
 * two numbers mean: the first place between them that is free.
 * `stations` are distances along the line, in place of equal steps. `paved` lets a
 * plant stand on asphalt or slabs, in a pot of its own, `slit` on slabs only;
 * `foot` and `route` take the place of the distances the bake keeps from other
 * ground and from the middle of a way.
 * A grove keeps `outside` of a ring.
 */
export function plantTables({ road, lawn, building, shore, greens, streets, core, walked }) {
  const rows = [], groves = [], singles = [], swaps = [];
  const row = (mix, along, offset, gap, size, more = {}) => rows.push({ mix, along, offset, gap, size, ...more });
  const grove = (mix, ring, gap, size, more = {}) => groves.push({ mix, ring: Array.isArray(ring) && typeof ring[0] === 'number' ? list(ring) : ring, gap, size, ...more });
  const single = (mix, places, size, more = {}) => singles.push({ mix, places: Array.isArray(places) && typeof places[0] === 'number' ? list(places) : places, size, ...more });

  /** One new plant for every piece of one of today's meshes, as wide as it is, times `grow`. */
  const swap = (name, mix, grow) => swaps.push([name, mix, grow]);

  /** The brick walk under the planes, and a place on its long straight part. */
  const walk = PLANE_WALK.map(([x, z]) => at(x, z)), walk2 = u => at(82.2 + u * .5664, -77 + u * .8241);

  // ------------------------------------------- the canal and its four lawns --
  // Read one by one from the newest official aerial photo; whatever leans in it because it is high has been set back on its foot.
  const set = (mix, size, places) => single(mix, places, [size * .95, size * 1.05], { tight: true });
  // Pines clipped into domes, hardly higher than a man: eleven on each bank of the canal, a row behind the cars on either side of it, and the kerb of the road to the gate.
  // Those at the far end of the pool have their needles in flat layers.
  const domes = (places, mix = 'dome:pine*5 round:pine') => single(mix, places, [.35, .375], { tight: true, foot: .2 }), pool = (b, stations) => stations.map(a => at(...canalAt(a, b)));
  domes(pool(-4.12, [-30.2, -24.6, -17.7, -9.8, -4.8, -1.6, 4, 10.8, 17.8])); domes(pool(4.05, [-30.7, -24.3, -17.5, -10.3, -4.5, -.9, 3.9, 11.2, 17.8]));
  domes([...pool(-4.1, [25.8, 28.8]), ...pool(4, [26.3, 28.9])], 'shelf:pine');
  domes(pool(-11.4, [4.2, 5.5, 8.6, 11.9, 15.1, 18.7, 21.1, 22.9, 25.8, -6.7, -8.8, -12.5, -16.3, -19.6, -23.1, -26.3, -30.1, -33.4])); domes(pool(-12.05, [-.3]));
  domes(pool(11.5, [27.1, 22.3, 19.5, 16.3, 13.2, 9.3, 6.4, 4.5, -5.5, -8, -11.6, -15.2, -17.6, -19.2, -21.8, -25.1, -28.4, -32, -35.1])); domes([...pool(11.95, [-.2]), ...pool(15.2, [.7])]);
  domes([-14.5, -28.1]); row('dome:pine*5 round:pine', { line: [...LAWN_KERB, ...LAWN_TIP.slice(1, 3)].map(([x, z]) => at(x, z)) }, 1.2, 1, [.35, .375], { tight: true, foot: .2, stations: [3.3, 6.2, 8.6, 11.2, 13.4, 15.9, 18.9, 21.4, 24.5, 26.9, 29.3, 31.7, 33.7, 36.7, 39.2, 41.6, 44, 46.3, 49.1, 51.3, 54, 56.2, 58.8] });
  set('ball:shrub', 1.3, [...pool(-2.85, [-33.2]), ...pool(2.1, [-33.2])]);
  single('fork:leaf', shore.matching, [1, 1], { exact: true });
  // Great maples, dark red-brown, with many stems and leaves down to the grass.
  const great = [-3.6, -45.2, 8.1, -16.3, 13.9, -16, 56.9, -39, 56.7, -45.7, 41.5, -72.3, 47.2, -70.5];
  set('clump:wine*3 clump:rust', 1.56, great); set('maple:wine*3 maple:bronze', .84, great);
  set('clump:wine', 1.1, [-9.9, -45.6, -5.9, -47.3, -.2, -44.6, 37.3, -72.3]); set('clump:crimson', 1.05, [-7.9, -45]);
  set('clump:rust', .92, [10.5, -25.1, 56.1, -41.8, 56.2, -51.9]); set('clump:coral clump:bronze', 1, [27, -6, 30, -7]); set('clump:bronze', .9, [-6.5, -50.1, -3.5, -75.1, 37.5, -74.3]);
  // Low maples that spread over the grass where the lanes meet, nearly bare.
  set('clump:umber*2 clump:wine', 1.24, [15.9, -37.7, 37.5, -49.4, 29.1, -13, 50.5, -23.4]);
  // Smaller trees, each in its own colour.
  set('maple:amber', .62, [-7, -39.3]); set('maple:rust', .56, [-13.6, -47]); set('maple:gold', .8, [-7.3, -69]); set('maple:gold', .44, [-3.3, -58.7, 45.4, -69.4]); set('maple:bronze', .7, [12.1, -12.8]); set('maple:coral', .44, [56.4, -26.9]);
  set('round:moss', .94, [11.8, -20.5]); set('round:pine', 1, [55.8, -32.5]); set('ginkgo:umber ginkgo:olive', .45, [3.1, -20, 14.8, -24.3]); set('ginkgo:crimson', .42, [15.3, -8.9]); set('ginkgo:gold', .44, [57.5, -58]);
  set('pine:pine', .8, [66.5, -47.9, 63.3, -54.9, 61.4, -60]); set('shelf:dusk', .6, [-14.9, -51.6]); set('shelf:pine', .64, [20.3, -6.8, 6.2, -3.4, 49.8, -79.5]);
  set('dome:pine*2 shelf:pine', .5, [-13.2, -34.2, -16.5, -43.8, -9.7, -60, -5.8, -71.3, -3.7, -54.5, -10.4, -63.7, -19.9, -41.9, 45.8, -48.4, 36.5, -57.3, 41, -67.2, 58.6, -52.9, 60.7, -49.3, 62.4, -48, 56.1, -72.8, 57, -49.2]);
  // Shrubs clipped into balls all over the grass, no two of quite the same green.
  set('ball:olive*3 ball:sage', 1.95, [-14.8, -32.2, -11.9, -35.5, -21.7, -43.8, -12.4, -40.9, -.6, -37.5, -8.5, -55.8, -5.9, -25.3, .2, -28.3, 19.9, -13.1, 6.1, -33.7, 52.8, -30.2, 67.1, -33.6, 46.1, -55, 36.3, -66.8]);
  set('ball:moss*2 ball:lime', 1.95, [-16.8, -35.5, -12, -57.2, -4.9, -51.5, -14, -53.4, -9.4, -48.1, -.8, -46.8, .8, -42.8, 8, -24.8, 7.1, -4.5, 53.2, -24.1, 42.9, -79.4]);
  set('ball:lime', 1.8, [-17.9, -51.8, -5.7, -54.1, -3.6, -71.8, 21.7, -7.3]); set('ball:lime*2 ball:olive', 2.35, [-.4, -60.9, 6.6, -50, 11.5, -27.8]);
  set('ball:dusk*2 ball:shrub', 2.15, [-4.4, -49.4, -6.3, -40.8, 16.7, -28.2, 20.1, -19.6, 22.5, -10.5, 30.7, -8.7, 10.2, -.2, 49.8, -36, 53.3, -31.8, 56, -24.6, 57.3, -54.4, 33.6, -64.6, 30.9, -68.8]);
  set('ball:dusk', 1.4, [-6.3, -60, -3.2, -66.8, -7.2, -65.9]); set('ball:olive ball:sage', 1.35, [.3, -57.8, -11.7, -46.9, 21.9, -14.2]); set('clump:shrub', .84, [-3.7, -63.5]);
  set('ball:wine', 2.1, [1.2, -21.6, 61.7, -42.3]); set('ball:wine', 1.4, [-.6, -22.8, 4.9, -21.3, 14.8, -16.7, 55.8, -55.6]); set('ball:wine', 1.05, [-3.8, -47.9, 2.9, -43, 4.1, -43.7]);
  set('ball:umber*2 ball:amber', 1.45, [-6.7, -52.5, -4.7, -38.2, -21.1, -39.5, 63.1, -62.4, 29.3, -79.5]);
  // The south-eastern one runs out in a mixed wood towards the gate: gold, lime and dark red by turns, with balls between the trunks.
  set('maple:lime', 1.02, [31.1, -77.6, 54.6, -82.4, 57.4, -78.2]); set('maple:olive*2 maple:gold', 1.3, [40.2, -79.2, 59.3, -74]); set('maple:wine*2 maple:rust', 1.1, [51.6, -77.5, 46.6, -84.4, 52.7, -80.4]);
  set('maple:amber maple:lime maple:gold', .5, [20.7, -82.2, 24.5, -85.4, 33.4, -85.4, 21.1, -85.5, 40.1, -86]); set('maple:crimson', .46, [22.3, -81.6]);
  set('ball:shrub*3 ball:moss*2 ball:dusk', 1.7, [25.8, -79.4, 26.2, -83.7, 30.2, -85, 33.3, -82.1, 37, -84.7, 44.5, -82.5, 45.4, -82.7, 51, -78.6, 57.4, -72, 46.8, -84.8, 13.4, -75.6]);
  // Round trees on the lawns along the east road, green and gold by turns.
  row('maple:lime*4 maple:leaf*2 maple:olive', { road: 'site_481241658', from: 6, to: 7 }, [3.6, 5.6], 4.1, [.78, .94], { start: 4 });
  row('maple:amber*2 maple:lime*2 maple:coral', { road: 'site_481241658', from: 5, to: 6 }, [3.6, 5.6], 4.6, [.62, .74], { start: 2.4 });
  // The edge towards the car park of the hall: slim yellow-green cones along the kerb, a broad clipped hedge gone brown behind them, a hanging tree at its end.
  const edge = list([5.9, 12.6, 36, -4.4]);
  row('hedge:rust*2 hedge:umber*2 hedge:wine', { line: edge.slice(0, 1).concat(at(24, 2.38)) }, -1.45, 1.1, [1.5, 1.6], { tight: true, foot: .1 });
  single('ginkgo:moss*3 ginkgo:lime', [.6, 1.9, 4.2, 7.2, 9.2, 14.6, 17.4, 19.6].map(u => at(5.9 + u * .8707 - .98 * .4918, 12.6 - u * .4918 - .98 * .8707)), [.36, .42], { tight: true, foot: .2 });
  set('willow:lime', .84, [26.6, -1.6]);

  // ------------------------------- east road, grove and avenue of planes ----
  // A dense golden row along the east road; behind it dark pines and a few half-bare maples on fallen
  // leaves; then the brick walk between two rows of great planes, still green in November.
  row('ginkgo:gold*5 ginkgo:lemon*3 ginkgo:amber', { road: 'site_481241658', from: 5, to: 9 }, [-3.3, -4.6], 2.5, [.86, 1.06], { start: 1.6, tight: true });
  row('hedge:shrub', { road: 'site_481241658', from: 6, to: 8 }, [-2.6, -3], 1.5, [.9, .9], { tight: true });
  row('plane:olive*5 plane:leaf*3 plane:lime*2 plane:gold', { line: walk.slice(0, 2).concat(walk2(45)) }, [2.15, 4.8], 3.7, [1.24, 1.42], { tight: true, start: 1 });
  row('plane:olive*4 plane:leaf*4 plane:lime*2', { line: walk.slice(0, 2).concat(walk2(33)) }, [-2.05, -1.72], 3.7, [1.24, 1.42], { tight: true, start: 2.4, foot: .4 });
  // Dark hedges in the planters before 드림센터, on the edge of its slabs and at their end.
  const dream = (...places) => places.map(([u, out]) => at(...dreamAt(u, out)));
  for (const [from, to] of DREAM_TERRACE.beds) row('hedge:dusk', { line: dream([from + .1, 1.53], [to - .1, 1.53]) }, 0, 1.24, [.84, .88], { tight: true, paved: true, start: .6 });
  single('ball:dusk', dream([1.68, .38], [1.68, .82]), [.5, .54], { exact: true });
  row('ginkgo:gold*4 ginkgo:lemon*2', { line: [walk2(4), walk2(31)] }, [6.2, 7.6], 3.1, [.72, .88], { tight: true });
  row('ginkgo:gold*4 ginkgo:lemon*2', { line: list([66.9, -72.4, 80.6, -78.3]) }, [-.6, -1.4], 3, [.7, .86], { tight: true });
  grove('pine:pine*7 shelf:pine maple:rust*2 maple:coral*2 plane:olive', [70, -69.6, 81.4, -74.2, 100, -41.8, 91.4, -33.4], 2.9, [.8, 1.04], { inset: .5 });
  grove('pine:pine*6 maple:rust maple:coral*2 plane:olive ginkgo:gold', [66.4, -74.2, 79.2, -79.6, 67.6, -101.4, 58.4, -96.4, 57.4, -91, 60.8, -86.6, 64, -79.8], 3, [.8, 1.04], { inset: .7 });

  // ----------------------------------------------------------- at the gate ----
  // In the west tall redwoods in rust and brown with golden ginkgos on their edge, close behind the wall with the name.
  const street = places => places.map(([s, n]) => at(...streetAt(s, n))), shut = { exact: true };
  single('ginkgo:gold', [-16.9, -87.7], [1.24, 1.28], shut); single('redwood:rust', [-11.4, -86.2], [1.24, 1.28], shut); single('redwood:umber', [-14.4, -85, -18.3, -81.5], [1.2, 1.32], shut);
  single('maple:wine', [-8.5, -83.8], [.84, .9], { tight: true }); single('pine:pine', [-11.4, -78.6], [.8, .9], { tight: true });
  grove('redwood:umber*3 redwood:rust plane:olive*4 plane:umber*3 ginkgo:gold*2 ginkgo:lime*2 pine:pine', [-9.2, -83.4, -11, -80, -20.6, -64.6, -25.6, -59.6, -36, -67.4, -36.6, -77.6, -33, -78.6, -26, -83.6, -21.4, -86.8, -17.2, -88.2, -12, -86.6], 2.7, [1.02, 1.3], { inset: .5 });
  row('plane:olive*3 ginkgo:gold*2 plane:gold', { line: street([[-1, 8.6], [15, 7.4]]) }, [0, .8], 3.6, [1.06, 1.26], { start: 1 }); row('hedge:shrub*3 hedge:dusk', { line: street([[.4, 7.35], [16.6, 6]]) }, 0, 1.5, [.56, .56], { tight: true, foot: .1 });
  // In the east dark pines and a few red-brown trees behind the other wall, then great golden ginkgos; pines go on behind the footpath.
  single('pine:pine', [9.7, -97.3, 11.2, -99.9, 25.4, -100.2, 26, -103.2], [1, 1.14], { tight: true }); single('redwood:rust maple:rust', [10.4, -102.6, 12.4, -103.2], [.98, 1.08], { tight: true });
  single('ginkgo:gold', [13.9, -97.7, 16.5, -96.9, 15.4, -100.6, 18.4, -99.4, 18.9, -102.4, 16, -103.6, 19.6, -106.2, 25.2, -107.8], [1.32, 1.52], { tight: true });
  grove('pine:pine*6 pine:olive*2 ginkgo:gold plane:olive*2', [10.8, -93.8, 40.4, -93.8, 35.2, -97.4, 24.2, -103.8, 14.4, -99.4], 2.8, [.92, 1.12], { inset: .4 });
  grove('ginkgo:gold*4 pine:pine*2 maple:crimson plane:olive', street([[74, 8], [118, 8], [118, 10.6], [74, 10.6]]), 2.7, [.9, 1.16], { inset: .1 });
  // Two clipped shrubs in each trough along the half-moon.
  const [first, last] = [GATE_TROUGHS[0], GATE_TROUGHS.at(-1)], apart = .15 / Math.hypot(last[0] - first[0], last[1] - first[1]);
  single('ball:moss*3 ball:olive*2 ball:shrub', GATE_TROUGHS.flatMap(([x, z]) => [-apart, apart].map(k => at(x + (last[0] - first[0]) * k, z + (last[1] - first[1]) * k))), [.2, .24], { paved: true, exact: true });
  // The lane to 6·9호관: clipped cones on its north side, narrow yellow ginkgos between it and the footpath.
  single('ball:dusk ball:shrub', [16.5, 19, 24.5, 26.8, 29.1, 31.4, 33.8, 36.1, 38.8, 41.3, 43.9, 46.2, 48.5].map(x => at(x, -87.2)), [1.66, 1.86], shut); single('ball:shrub', [at(22, -87.1), at(50.6, -87.1)], [1.06, 1.14], shut);     // smaller where people cross
  single('ginkgo:gold ginkgo:lemon ginkgo:gold', [12.3, 14.6, 16.8, 24.2, 27.5, 31, 34.6, 37.2, 39.3, 41.4, 43.5, 45.4].map(x => at(x, -91.42)), [.66, .82], shut);
  row('hedge:shrub*3 hedge:moss', { road: 'road_481241683', from: 2, to: 4 }, -2.35, 1.5, [.5, .5], { tight: true, foot: .1, start: 2.4 });
  row('ball:shrub*3 ball:moss', { road: 'road_481241683', from: 2, to: 5 }, [-4.7, -5.6], 2.2, [.9, 1.1]);
  // Great planes along 소성로 between the kerb and the green pavement. Seven of them can be counted; the row is taken to go on as far as the street does.
  single('plane:olive plane:gold plane:olive plane:amber plane:olive plane:gold', street([54.6, 58.7, 62.8, 66.6, 70.7, 73.8, 80.5, 84.6, 88.7, 92.8, 96.9, 101, 105.1, 109.2, 113.3, 117.4].map(s => [s, 5.02])), [1.32, 1.46], shut);
  row('plane:olive*3 plane:leaf*2 plane:amber*2', { road: 'sosung_ro_frontage', from: .52 }, [-7.4, -9.4], 5.4, [.8, .96]);
  // Across the street: round trees in the hedges before both yards, a strip of trees between these, a few behind the petrol station.
  single('round:moss', street([[15.6, -7.6], [19.5, -7.6], [38.4, -7.2], [42, -7.2]]), [.9, 1], shut);
  single('round:olive', street([[29, -9.4]]), [.88, .92], { tight: true }); row('ball:shrub ball:moss ball:olive', { line: street([[28.4, -7], [28.7, -10.4]]) }, [0, .5], 1.1, [.8, 1.05], { tight: true });
  grove('redwood:olive*2 redwood:umber maple:bronze plane:olive', street([[27.9, -13.4], [31, -13.4], [32.5, -27.4], [29.4, -27.4]]), 2.2, [.78, 1], { inset: .5 });
  single('round:moss', [-43.4, -95.9], [1.1, 1.14], { tight: true }); single('redwood:olive', [-39.7, -119.2, -41.8, -118.6], [1.02, 1.12], { tight: true });
  grove('plane:olive*3 redwood:olive*2 pine:pine*2 maple:bronze', [-4, -131.6, 2.6, -131.8, 2, -141, -7, -145, -18, -145, -28, -137.8, -24.6, -137, -13.6, -143, -7.6, -137.4], 3.1, [.94, 1.2], { inset: .4 });
  grove('redwood:olive pine:pine plane:olive', [-25.2, -124.8, -21.8, -127.6, -25, -134, -29, -136.6, -30.2, -131.2], 3, [.94, 1.16], { inset: .4 }); single('ball:shrub ball:moss', [-13.2, -128.4, -10.9, -131.8], [1, 1.2], { tight: true });
  grove('plane:olive*3 plane:leaf*2 pine:pine*2 maple:bronze redwood:olive', [7.4, -119.2, 14.6, -123, 19.4, -127.4, 12.6, -134, 9.4, -146, 3.6, -146, 5.6, -133, 7.6, -127], 3.1, [.94, 1.2], { inset: .5 });

  // -------------------------------------------------- 본관, 우남호, 비룡탑 ----
  // Behind it, in the frame of hall-back.js. On the mound beside the lane: red maples along both roads, rows of clipped
  // shrubs, and one tree far greater than all others at the corner of the junction.
  const back = (u, b) => backAt(u, b), backs = list => list.map(([u, b]) => back(u, b)), clipped = 'ball:shrub*4 ball:moss*2 ball:dusk';
  single('maple:rust', [back(-40.6, 19.6)], [2.1, 2.14], { exact: true });
  row('maple:crimson*3 maple:wine*2 maple:rust', { line: backs([[-44.9, -3.6], [-44.6, 16]]) }, [0, .5], 2.9, [.6, .74], { tight: true });
  row('maple:crimson*2 maple:wine maple:coral', { line: backs([[-43, -4.7], [-33.4, -4.7]]) }, [0, .5], 2.9, [.54, .66], { tight: true });
  row(clipped, { line: backs([[-42.2, -2.4], [-42.2, 15.6]]) }, [0, .4], 2.5, [.95, 1.15], { tight: true }); row(clipped, { line: backs([[-37.9, 2], [-37.9, 17]]) }, [0, .4], 2, [.9, 1.1], { tight: true });
  single(clipped, backs([[-40, 2.2], [-40.6, 5.6], [-39.8, 11.2], [-40.4, 14], [-35.4, -1.6], [-38, -2.6]]), [.8, 1.05], { tight: true });
  // Clipped shrubs in the troughs of the terraces, along their eastern wall and on both sides of the hollow with 우남호.
  for (const [us, bs] of [...TROUGHS, [LANE_BED.us, LANE_BED.bs]]) { const many = Math.round((us[1] - us[0]) / 1.08); single('ball:shrub ball:moss ball:shrub', backs(Array.from({ length: many }, (_, i) => [us[0] + (us[1] - us[0]) * (i + .5) / many, (bs[0] + bs[1]) / 2])), [.5, .62], { exact: true }); }
  single('hedge:shrub', [{ ...back(CORNER_BED.us[0] + 1.5, 22.6), yaw: Math.atan2(back(1, 0).z - back(0, 0).z, back(1, 0).x - back(0, 0).x) }], [.7, .72], { exact: true }); single('ball:shrub ball:moss dome:pine', backs([[23.1, 21.7], [24.3, 21.7], [25.5, 21.9]]), [.42, .46], { exact: true });
  row('ball:shrub*4 ball:moss', { line: backs([[26.12, 12.9], [26.12, 20.2]]) }, 0, .98, [.42, .5], { paved: true, tight: true, start: .3 });
  row('ball:shrub*5 ball:moss*2', { line: backs([[30, -3], [30, 15.4]]) }, [0, -.4], 1.75, [.9, 1.1], { tight: true });
  single('ball:shrub ball:moss', backs([[31.7, 15.7], [34.9, 15.9], [38.9, 15.7]]), [.95, 1.1], { tight: true });
  // The bank between that hollow and the lower road: two rows of grey boulders, dark red shrubs between them, three planes on top.
  for (const [from, to, start] of [[[29.8, 19.4], [41.4, 19.5], .5], [[29.6, 21.5], [42, 21.7], 1.2]]) row('stones:granite*4 stones:slate', { line: backs([from, to]) }, [0, .3], 1.45, [.72, .9], { tight: true, foot: .2, start });
  row('ball:wine*3 ball:dusk*2 ball:crimson', { line: backs([[30, 20.45], [41.6, 20.55]]) }, [0, .2], 1.3, [.6, .78], { tight: true, foot: .2 });
  single('plane:olive plane:gold plane:olive', backs([[31, 22.4], [35.3, 22.4], [39.4, 22.3]]), [1.24, 1.34], { exact: true });
  // The great bank below 2호관: tall ginkgos far apart along its upper edge, from olive to gold, wine and a dark cone at
  // the corner of the avenue; green crowns and a closed belt of dark green below them, clipped shrubs behind the cars;
  // two ginkgos by themselves beside the bridge.
  const gold = 'ginkgo:gold*4 ginkgo:lemon*4', dark = 'dome:shrub*3 round:moss*2 dome:olive*2 round:pine maple:lime', packed = { tight: true, foot: .3 };
  single('ginkgo:gold ginkgo:lemon', backs([[-5.75, 28], [4.05, 28]]), [1.42, 1.5], { exact: true }); single('ginkgo:gold ginkgo:lemon', backs([[3.9, 34.6], [-7.6, 34.8]]), [1.3, 1.42], { tight: true, foot: .3 });
  for (const [from, to] of [[-32, -8.2], [7.2, 25.4]]) {
    row('dome:leaf*3 dome:olive*2 maple:lime round:moss*2', { line: backs([[from, 35], [to, 35]]) }, [0, .4], 2.6, [.74, .9], { ...packed, start: 1.5 });
    row(dark, { line: backs([[from, 33.4], [to, 33.4]]) }, [0, .4], 1.95, [.62, .8], packed); row(dark, { line: backs([[from, 31.9], [to, 31.9]]) }, [0, .4], 1.8, [.56, .7], { ...packed, start: 1.7 });
    row(clipped, { line: backs([[from, 30.7], [to, 30.7]]) }, [0, .2], 1.15, [.6, .74], { tight: true, foot: .2 });
  }
  for (const [mix, u, size] of [['ginkgo:lime', -21.8, 1.62], ['ginkgo:gold', -16.4, 1.16], ['ginkgo:lime', -11.1, 1.56], ['ginkgo:gold', -7.6, 1.4], ['ginkgo:lemon', 7.6, 1.4], ['ginkgo:lime', 10.9, 1.5], ['ginkgo:lemon', 16.3, 1.42], ['ginkgo:lime', 21.8, 1.4], ['ginkgo:lime', 27, 1.52]]) single(mix, backs([[u, 36.6]]), [size - .04, size + .04], packed);
  single('maple:wine', backs([[-30.6, 36.5]]), [.86, .9], packed); single('maple:gold', backs([[-28, 36.7]]), [.7, .74], packed); single('redwood:dusk', backs([[-26, 36.9]]), [.5, .54], packed);
  // The corner towards the pond: ginkgos on both sides of the short road, maples above the water.
  single('ginkgo:lemon ginkgo:gold ginkgo:gold ginkgo:lemon ginkgo:gold', backs([[33.3, 29.9], [30.6, 31.6], [28.2, 33.2], [30.4, 35.6], [26.5, 35.8]]), [1.06, 1.24], { tight: true, foot: .3 }); single('maple:amber maple:coral', backs([[34.4, 27.9], [29.4, 28.7]]), [.5, .62], { tight: true });
  single('ginkgo:lemon ginkgo:lemon ginkgo:lime ginkgo:gold', backs([[38.7, 31], [37.5, 33.9], [36.3, 36.7], [35.2, 39.6]]), [1.08, 1.3], { tight: true, foot: .3 }); single('maple:coral maple:rust', backs([[40.6, 34.4], [39.7, 38.6]]), [.8, .96], { tight: true });
  row('ball:shrub*3 ball:moss*2', { line: backs([[38.7, 32.4], [36.2, 39]]) }, [.4, .7], 1.2, [.7, .95], { tight: true, foot: .2 });
  single('ball:shrub ball:moss ball:dusk', backs([[-7.2, 30.4], [-6, 31.8], [-7.6, 33.4], [3, 30.6], [4.4, 32.2], [5.8, 31], [6.6, 34]]), [.7, .9], { tight: true });
  grove('ginkgo:gold*5 ginkgo:lemon*3 maple:amber', backs([[-44.4, 27.8], [-35, 28.4], [-33.2, 31], [-33.4, 37.4], [-37, 39.2], [-39.4, 38.6], [-41.2, 34.6]]), 2.6, [.92, 1.16], { inset: .3 });
  // The other clipped shrubs behind the cars before the house, above the lawns of the canal.
  single(clipped, backs([[23.8, -12], [26.4, -12.1], [29, -12], [31.6, -12.1], [34.2, -12], [36.8, -12.1], [39.4, -12]]), [1.02, 1.16], { tight: true });
  // A low row of boulders along the east road holds the edge of the hollow.
  row('stones:granite*3 stones:slate', { road: 'site_481241658', from: 8, to: 9 }, [2.9, 3.2], 1.6, [.7, .86], { start: 4 });
  row('maple:crimson*3 maple:wine', { road: 'site_481241658', from: 8, to: 9 }, [2.3, 2.5], 4.6, [.4, .48], { start: 6, tight: true, foot: .4 });
  row('ball:shrub*5 ball:moss*2', { road: 'site_481241658', from: 8, to: 9 }, [4, 5.2], 1.6, [.98, 1.18], { start: 2 });
  row('ball:shrub*5 ball:moss*2', { road: 'site_481241658', from: 8, to: 9 }, [5.4, 6.9], 1.7, [.9, 1.1], { start: 2.8 });
  single('maple:crimson maple:rust maple:crimson maple:wine', backs([[30.3, -4], [32, -3.9], [33.8, -4.1], [37.6, -3.9], [41.2, -4], [42.9, -3.8]]), [.5, .6], { tight: true, foot: .4 });
  // The square of 비룡탑, in the frame of tower-square.js. Two clipped cushions swell over the walls of every planter along the lane; those along the walk hold a few thin shrubs.
  const square = places => places.map(([u, v]) => towerAt(u, v)), inBeds = (side, shares) => BEDS.filter(({ id, ring }) => id.startsWith(side) && ring.length === 4).flatMap(({ ring: [a, b, c, d] }) => shares.map(t => [0, 1].map(k => ((a[k] + b[k]) * (1 - t) + (c[k] + d[k]) * t) / 2)));
  const cushions = 'ball:moss ball:moss ball:olive ball:olive ball:shrub ball:shrub';
  single(cushions, square(inBeds('lane', [.17, .37, .63, .83])), [-.03, .03], { exact: true });
  single(cushions, square([[-6.06, -4.35], [-6.08, -4.75], [-6.12, -5.3], [-6.08, -5.7], [-5.5, -6.1], [-5.12, -6.16], [-4.72, -6.3]]), [-.03, .03], { exact: true });
  single('ball:shrub ball:dusk ball:moss', square([...inBeds('walk', [.24, .7]), [3.75, -6.8], [4.5, -6.72], [5.12, -6.05], [5.25, -5.3]]), [-.08, 0], { exact: true });
  // Plane trees: two in the paving before the road, and a row on either side of the road that runs beside the walk of brick, their crowns closed above it.
  single('plane:amber', square(TREES.slice(0, 1).map(({ u, v }) => [u, v])), [1.1, 1.14], { exact: true }); single('plane:amber', square(TREES.slice(1).map(({ u, v }) => [u, v])), [1.28, 1.32], { exact: true });
  single('plane:olive plane:gold plane:olive plane:amber plane:lime plane:olive plane:gold plane:olive', square([-4.8, -.9, 3.9, 6.9, 9.8, 12.5, 15.1, 17.8].map(v => [walkAt(v) + 1.02, v])), [1.14, 1.32], { exact: true });
  single('plane:leaf plane:olive plane:gold plane:olive plane:lime plane:olive', square([[12.9, -6.5], ...[-3.2, .3, 3.6, 7, 10.1].map(v => [walkAt(v) + PLANE_LANE.far + .6, v])]), [1.14, 1.34], { exact: true });
  // Young ginkgos in the paving before 드림센터, the smallest by the road.
  for (const [v, size] of [[-.6, .56], [2.9, .62], [6, .84], [9.2, .92], [12.4, .9]]) single('ginkgo:gold ginkgo:gold ginkgo:lemon', square([[17.25 - v * .055, v]]), [size, size + .05], { exact: true });
  // South of the steps: a low hedge and ginkgos along the lane, two great redwoods beside the path, a ginkgo as tall before the walk.
  const hedgeAt = v => between([[-.6, -6.36], [2.5, -6.17], [7.9, -5.62], [12.4, -5.38], [20.2, -4.86]], v), turned = ([u0, v0], [u1, v1]) => { const [a, b] = square([[u0, v0], [u1, v1]]); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.z - a.z, b.x - a.x) }; };
  single('hedge:shrub', [...[-.6, .9, 7.9, 9.4, 10.8, 14.2, 15.7, 17.2, 18.7].map(v => turned([hedgeAt(v), v], [hedgeAt(v + 1.5), v + 1.5])), turned([-3.5, 20.85], [-2, 21.05])], [.06, .1], { exact: true });
  single('ginkgo:gold ginkgo:gold ginkgo:lemon ginkgo:gold ginkgo:gold', square([[-5.1, 8.95], [-5.1, 11.2], [-4.85, 15.9], [-4.45, 18.05], [-4.2, 20]]), [1.22, 1.3], { exact: true });      // the camera of the echo looks past the second one
  single('redwood:rust redwood:rust redwood:bronze', square([[-1.5, 16.2], [-.45, 14.7], [3.7, 15.5]]), [1.3, 1.42], { exact: true }); single('ginkgo:gold', square([[4.6, 11.4]]), [1.4, 1.44], { exact: true });
  single('maple:wine maple:crimson', square([[-3.75, 10.2], [3.9, 9.3]]), [.42, .5], { tight: true, foot: .3 }); single('ginkgo:gold ginkgo:amber', square([[1.9, 19.4], [6.3, 18.8]]), [1.05, 1.2], { tight: true, foot: .3 });
  single('maple:coral maple:amber', [96.2, -30.2, 99.6, -31.6], [1, 1.12], { tight: true }); single('ginkgo:lemon', [106, -25.6], [.92, .98], { tight: true });
  row('plane:olive*3 plane:gold*2 plane:amber', { road: 'site_481241696', from: 2, to: 4 }, [-3.5, -5], 3.4, [1, 1.14]);

  // ------------------------------------------------------ 인경호 (the pond) ----
  // Crown by crown from the newest official aerial photo, each set where the walk along the shore leaves it room. The
  // great ones are measured there against the roof of the pavilion: five to eight metres from the trunk to the rim.
  // Trunks the game already blocks keep their places to the centimetre.
  const shoreline = (from, to) => ({ line: shore.ring.slice(from, to + 1).concat(to === shore.ring.length ? [shore.ring[0]] : []) }), shoreWalk = (from, to) => ({ line: SHORE_WALK.slice(from, to + 1).map(([x, z]) => at(x, z)) });
  const crown = (mix, x, z, size, more) => single(mix, [x, z], [size * .98, size * 1.02], { tight: true, ...more });
  single('plane:amber', shore.seats, [1.02, 1.14], { exact: true });
  shore.bank.forEach((p, i) => single(['maple:olive', 'maple:olive', 'willow:olive', 'willow:dusk', 'willow:moss', 'maple:gold', 'ginkgo:gold'][i], [p], [[.92, .96], [1.46, 1.52], [.92, .96], [1.12, 1.18], [1.02, 1.08], [1.78, 1.84], [.94, .98]][i], { exact: true }));
  // Over the south-western bank rust, then the willows, two of them at the water; behind the walk zelkovas, olive and yellow, and a red maple.
  crown('maple:rust', 104.7, 11.2, 1.36); crown('maple:rust', 107.3, 13.1, 1.14); crown('maple:bronze', 111.6, 16.1, 1.02);
  crown('willow:olive', 118.1, 21.3, .98, { foot: .2 }); crown('willow:olive', 123.2, 30.6, 1.12, { foot: .2 });
  crown('maple:olive', 110.6, 23.8, 1.36); crown('maple:lime', 106.5, 23.7, 1.24); crown('maple:gold', 103.9, 20.8, 1.12); crown('maple:coral', 117, 33, 1.5); crown('maple:wine', 115.6, 29.8, .9); crown('willow:sage', 121.7, 34.3, .98, { foot: .2, route: .9 });
  single('ginkgo:gold ginkgo:lemon', [100.95, 10.6, 100.72, 8], [1.08, 1.14], { tight: true, foot: .2, route: .9 });
  // On both sides of the timber steps slim ginkgos in two rows, one above the other; next to them two zelkovas in orange.
  for (const [mix, x, z, size] of [['lime', 119, 43.6, .8], ['lime', 120.4, 46.4, .94], ['lemon', 121.9, 48.7, .96], ['gold', 123.7, 45.4, 1.1], ['lemon', 124.4, 47.9, .9], ['lime', 126, 49.4, .62], ['lime', 129.8, 56, 1.14], ['lime', 127.7, 58.2, 1.28]]) crown(`ginkgo:${mix}`, x, z, size, { foot: .2 });
  // The wood north of it, and closed crowns along the walk behind 학생회관.
  crown('maple:amber', 126.6, 50.5, 1.22); crown('maple:rust', 123.4, 52, .74); crown('maple:crimson', 132, 50.6, .98); crown('maple:wine', 136.2, 50.3, 1.52); crown('maple:amber', 138.6, 54, .86); crown('maple:bronze', 133.2, 55, .8);
  crown('maple:lime', 131.5, 60.6, .98); crown('maple:crimson', 133.6, 60, 1.06); crown('maple:wine', 135.8, 67.3, 1); crown('dome:dusk', 137.1, 61.6, 1.2); crown('maple:olive', 139.2, 62.2, .82); crown('maple:gold', 138.5, 57.3, 1.14);
  row('plane:amber*3 plane:olive*2 plane:bronze plane:gold', { line: list([142, 49.6, 142.1, 59, 141.7, 69, 141.3, 82, 140.6, 92]) }, [0, .7], 3.1, [1.04, 1.22], { tight: true });
  // The side of 학생회관: planes along the brick walk, a few willows before them.
  row('plane:amber*4 plane:olive*2 plane:bronze', { line: list([124, -1.6, 141.6, 35.15]) }, [.2, .9], 3, [1.02, 1.2], { tight: true });
  single('willow:olive willow:sage', [122.9, 1.1, 127.3, 10.3, 135.4, 27.2], [.8, .92], { tight: true }); single('willow:sage', [140.3, 38.3], [.74, .78], { tight: true });
  // Low hedges on both sides of the stone part of the walk, a yellowish one away from the water.
  row('hedge:moss*2 hedge:olive', shoreWalk(14, 24), -1.02, 1.45, [.36, .36], { tight: true, foot: .1, route: .95 }); row('hedge:olive*2 hedge:gold', shoreWalk(14, 24), 1.04, 1.45, [.32, .32], { tight: true, foot: .1, route: .95 });
  // Rough boulders at the edge of the water, some in groups; between them clipped shrubs, close together on the side of the road.
  const rocks = 'stones:granite*3 stones:slate*2', strewn = (long, gap, seed) => { const out = []; for (let s = gap * .4, k = 1; s < long; k++) { out.push(s); const v = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453; s += gap * (.35 + 1.3 * (v - Math.floor(v))); } return out; };
  row(rocks, shoreline(2, 5), -.12, 2.1, [.5, .92], { tight: true, stations: strewn(23, 2.1, 2) });
  row('ball:shrub*4 ball:moss*2 ball:olive', shoreline(3, 5), [.1, .34], 1.15, [.74, .92], { tight: true, start: .4 });
  row(rocks, shoreline(5, shore.ring.length), -.1, 1.9, [.46, 1.08], { tight: true, stations: strewn(60, 1.9, 5) });
  row('stones:granite*2 stones:slate', shoreline(5, shore.ring.length), [.4, .8], 3.4, [.4, .7], { tight: true, stations: strewn(60, 3.6, 7) });
  row('ball:moss*3 ball:olive*2 ball:shrub*2', shoreline(5, shore.ring.length), [.7, 1.1], 5, [.7, .95], { tight: true });
  row(rocks, shoreline(0, 1), -.1, 1.6, [.5, 1], { tight: true, stations: strewn(13, 1.5, 11) });
  row('ball:moss*3 ball:olive*2 ball:shrub*2', shoreline(0, 1), [.75, 1.3], 1.5, [.72, .98], { tight: true, start: .7 }); row('stones:granite stones:slate', shoreline(0, 1), [.35, .5], 3.1, [.4, .7], { tight: true, start: 1.6 });
  row(rocks, shoreline(1, 2), -.12, 2, [.46, 1.05], { tight: true, stations: strewn(49.6, 2, 13) }); single('stones:granite', [141.9, 41, 141.3, 39.9, 142.3, 40.2], [.5, .8], { tight: true, foot: .2 });
  row('ball:shrub*2 ball:moss*2 ball:olive', shoreline(1, 2), [.5, .9], 4.1, [.66, .85], { tight: true });
  // Between the lane and the walk along the shore the bank is open: grass and shrubs, hardly another tree.
  grove('clump:moss*3 ball:shrub*4 ball:moss*2 maple:olive', [101.6, 8, 103.4, 18.6, 113.6, 37.6, 119.6, 48, 123.6, 46, 118.6, 30, 110.4, 21, 104.4, 14.4], 2.9, [.66, .94], { inset: .5 });
  grove('plane:amber*4 plane:olive*2 maple:crimson*3 maple:wine*2 maple:coral*2 pine:pine clump:wine', [120.6, 50, 128, 48.6, 142, 50.6, 142.4, 92, 138.6, 92, 129, 69], 3.7, [.72, .98], { inset: .8 });
  // Around the square of 하이테크센터, in the frame of tech-square.js, every crown read from one aerial photograph: two round ones before its wing,
  // tall planes west of the lane, conifers and loose crowns on the bank, a birch and a pine in the bed beside the slabs.
  const tech = (mix, u, v, size, more) => { const { x, z } = techAt(u, v); crown(mix, x, z, size, more); };
  tech('maple:bronze', -22.3, -13.3, 1.2, { exact: true }); tech('maple:olive', -32.2, -13.5, 1.05);
  tech('plane:amber', -33, -1.8, 1.24); tech('plane:leaf', -32.6, 4, 1.4); tech('plane:gold', -35.2, 2.4, .8); tech('plane:amber', -31.2, 7.4, .9); tech('maple:olive', -31, 1.2, 1.02); tech('round:bronze', -30.4, 5.2, .9);
  tech('shelf:pine', -24.4, .6, 1.36); tech('redwood:dusk', -20.2, -4.9, .52, { foot: .4 }); tech('shelf:olive', -17, .4, .92); tech('shelf:moss', -24.3, 5.2, 1.44); tech('round:olive', -22.8, 2.9, .74);
  tech('dome:pine', -17.4, 3, 1.16); tech('maple:lime', -13.9, 3.3, 1.18); tech('shelf:lemon', -16.9, -4.1, .98); tech('pine:pine', -14.9, -3.3, .94);
  // Before the wall, along the path from the lower doors, and in the bed of the court; two more between it and 학생회관.
  tech('maple:bronze', -2.7, 4.7, 1.16); tech('round:moss', 6.3, 3.8, 1.08); tech('maple:wine', 5, 7.2, .6); tech('plane:amber', 2.4, 12.2, 1.2); tech('plane:leaf', 5.6, 10.4, 1.32); tech('pine:pine', 9.4, 4.4, 1.02);
  tech('round:lime', -3.1, 10.7, .82); tech('maple:amber', -19.6, 10.7, .66); tech('round:lime', -19.4, 12, .7); tech('maple:olive', -10.4, 14.8, .74); tech('maple:amber', -7.4, 15.4, 1.02);
  single('ball:shrub ball:moss ball:shrub ball:olive', [[-20.6, -13.9], [-19.1, -14.1], [-13.4, -14.4], [-11.6, -14.5]].map(([u, v]) => techAt(u, v)), [1.2, 1.5], { exact: true });

  // --------------------------------------- 2호관, 60주년기념관, 후문 (north) ----
  // Behind 2호관, from two aerial photographs: slim ginkgos between lime and gold along the edge of its lane towards the pond, two great crowns
  // before the wall, clipped balls at the foot of the wing; an orange maple and three balls farther on.
  const two = places => places.map(([u, v]) => at(...twoAt(u, v))), dense = { tight: true, foot: .3 };
  for (const [mix, u, size] of [['lime', 14.4, 1.34], ['gold', 17.2, 1.26], ['lemon', 20.5, 1.3], ['lime', 23.6, 1.2], ['gold', 25.7, 1.24], ['lime', 29.4, 1.34], ['lime', 32.1, 1.32], ['lime', 35.2, 1.4], ['lemon', 38.1, 1.26], ['lemon', 40.9, 1.34]]) single(`ginkgo:${mix}`, two([[u, 8.05]]), [size, size + .06], dense);
  single('plane:amber plane:gold', two([[16.3, 1.55], [19, 1.5]]), [1, 1.06], dense);
  row('ball:dusk*3 ball:shrub', { line: two([[42.4, 1], [61.9, 1]]) }, 0, 2.45, [1.5, 1.7], { tight: true, foot: .1 });
  single('maple:amber', two([[53.6, 7.5]]), [1, 1.06], dense); single('ball:moss ball:shrub', two([[62.2, 7.2], [64.5, 7.2], [67, 7.2]]), [1.35, 1.5], dense);
  row('ginkgo:lime ginkgo:lemon ginkgo:gold', { road: 'back_216916385' }, [3.5, 5.4], 3, [.92, 1.12], { stations: [74.5, 77.5, 80.5] });
  // At the corner of its street gold, olive and wine; in the closed yard behind it one dark red crown.
  single('maple:gold', two([[-2.2, 1.6]]), [.92, .98], dense); single('maple:olive', two([[1.5, 1.7]]), [.86, .9], dense); single('maple:wine', two([[-.5, 2.7]]), [.68, .72], dense); single('maple:wine', two([[15.4, -10.6]]), [.78, .82], dense);
  // Orange and rust between the car park and the wing, one crown before the low white house, the balls and the hedge before 북관.
  single('maple:rust', two([[46.8, -9.2], [53.4, -9.1]]), [.8, .92], dense); single('maple:amber maple:coral', two([[50, -9.2], [56, -9.1]]), [.58, .72], dense); single('maple:rust', [80, 81], [.84, .88], { ...dense, paved: true });
  const north = (wall, places) => places.map(([u, v]) => { const { x, z } = wall.at(u, v); return at(x, z); });
  row('ball:olive*3 ball:moss*2', { line: north(NORTH_FRONT, [[8.4, 1.83], [24.2, 1.83]]) }, 0, 1.42, [.92, 1.1], { tight: true, foot: .1 });
  row('hedge:olive*2 hedge:moss', { line: north(NORTH_END, [[.3, 2.2], [9.4, 2.2]]) }, 0, 1.45, [.36, .36], { tight: true, foot: .1 });
  // Of today's trees beside the lane only the last two stand where there really is one.
  single('plane:amber*3 plane:olive', shore.back.slice(-2), [.86, 1], { exact: true });
  row('plane:amber*3 plane:olive*2 plane:leaf*2', { road: 'back_216916382' }, [3.4, 5.2], 3.8, [.8, .96]);
  single('ginkgo:gold maple:amber maple:olive', shore.walkway, [.6, .72], { exact: true });
  // Planes that stand in the pavement of the back road, each on today's trunk.
  single('plane:amber*3 plane:olive*2 plane:leaf*2', shore.street, [.66, .8], { exact: true });
  single('hedge:shrub', shore.hedges, [1.06, 1.06], { exact: true });
  single('ball:moss ball:olive', shore.planters, [.8, .9], { exact: true });
  // The garden in the yard: gold along its northern edge, one great orange crown, dark shrubs; two trees in the narrow bed by the wall.
  row('maple:gold*3 ginkgo:gold maple:amber', { line: list([59.6, 79.9, 72.4, 79.4]) }, [0, -.7], 2.5, [.56, .68]);
  single('plane:amber', [74.6, 71.8], [.82, .86]); single('maple:coral', [62, 71.9], [.6, .7], { tight: true }); single('maple:gold', [66.4, 67, 75.2, 65.6, 78.8, 74.6], [.6, .72]);
  row('ball:shrub*3 ball:moss*2', { line: list([75, 77.2, 80.6, 75.6, 74.2, 63.6, 60.6, 69.6]) }, [0, -.8], 1.8, [.85, 1.05]);
  grove('ball:shrub*4 ball:moss*2 clump:wine', [59, 70.6, 73, 62.6, 81, 75.6, 72, 79, 60.4, 80], 2.6, [.85, 1.1], { inset: .8 });

  // Before 5호관, between the red strip and the cars: a clipped hedge.
  for (const u of [-56.55, -55.8]) row('hedge:shrub*3 hedge:moss', { line: backs([[u, 28.2], [u, 37]]) }, 0, 1.45, [.5, .5], { tight: true, foot: .1 });

  // ------------------------------------------------- 5호관 and the north road ----
  // The avenue: broad crowns that close above both pavements, olive before 서호관, yellow and orange towards the crossing, ginkgos beside 비룡주차장.
  const avenue = (mix, side, from, to, size, gap = 3.3) => row(mix, { road: 'road_481241662', from: 0, to: 6 }, side > 0 ? [3.7, 5.5] : [-3.7, -5.7], gap, size, { stations: Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, k) => from + k * gap) });
  avenue('maple:olive*5 maple:leaf*2 maple:bronze', 1, 50.6, 76, [1.3, 1.48]); avenue('maple:lime*2 maple:olive*3 maple:gold*2 maple:amber', 1, 78.4, 118, [1.24, 1.42]); avenue('maple:olive*3 maple:lime*3 maple:gold', 1, 120.4, 144, [1.3, 1.46]); avenue('maple:gold maple:amber*2', 1, 146.8, 158, [1.34, 1.46]);
  avenue('ginkgo:lime*3 ginkgo:gold*2', -1, 21, 47, [1.16, 1.32], 5.2); avenue('maple:bronze*3 maple:amber*2 maple:olive*2 maple:gold*2', -1, 54, 100, [1.14, 1.3]); avenue('maple:olive*4 maple:lime*2 maple:gold', -1, 103, 123, [1.2, 1.36]);
  // Below its street front: clipped mounds in the bed of the north-western wing and one narrow conifer, low hedges with balls beside the niche and at the other end.
  const five = places => places.map(([u, v]) => at(...fiveAt(u, v))), neat = { tight: true, foot: .3 };
  single('ball:moss*2 ball:lime*2 ball:olive', five(Array.from({ length: 12 }, (_, k) => [-33.05 + 1.85 * k, -1.35])), [1.9, 2.1], neat); single('redwood:dusk', five([[-10.6, -1.75]]), [.46, .46], neat);
  for (const [u0, u1, v] of [[-2.1, 6.2, -.95], [36.1, 43.9, -.62]]) row('hedge:shrub*3 hedge:moss', { line: five([[u0, v], [u1, v]]) }, 0, 1.45, [.36, .36], { tight: true, foot: .1 });
  single('ball:moss ball:lime', five([[.5, -.85], [3.9, -.85]]), [1.45, 1.6], neat); single('ball:shrub', five([[37.8, -.6], [42, -.6]]), [1.15, 1.25], neat);
  // Between its lane and the avenue: evergreens clipped into flat layers on both sides of the stairs, and small maples and bushes farther to the north-west.
  single('shelf:moss*2 shelf:shrub', five([[2.6, -7.9], [4.9, -7.3], [7.3, -7.3], [9.7, -7.3], [12.9, -7.3], [15.6, -7.3], [18.2, -7.4], [26.8, -7.3], [28.9, -7.3], [31.2, -7.3], [35.3, -7.3], [37.7, -7.3], [40, -7.3], [-18.5, -7.4], [-14.3, -7.6], [-11.5, -9.4], [-26.8, -10.4]]), [.42, .5], { tight: true, foot: .2 });
  single('ball:moss ball:sage', five([[-26.9, -6.9], [-24.6, -6.9], [-22.4, -7], [-33.4, -7], [-12.4, -10.9]]), [1.5, 1.9], neat);
  single('maple:wine', five([[-29.9, -8.45]]), [.54, .58], { tight: true }); single('maple:olive', five([[-26.4, -8.6]]), [.54, .58], { tight: true }); single('maple:coral maple:amber', five([[-20.4, -8.9], [-16.2, -9.3]]), [.52, .58], { tight: true });
  // The wood in its court, and shrubs below the outer walls.
  grove('maple:crimson*2 maple:wine*2 plane:amber*2 plane:leaf*2 ginkgo:gold*4 pine:pine ball:shrub*3 clump:wine', five([[-15.6, 17.2], [29.7, 17.2], [29.7, 50], [-15.6, 50]]), 3.9, [.7, .96], { inset: 1.7 });
  row('ball:shrub*4 ball:moss', { line: five([[47.9, 17], [47.9, 61.9], [45.6, 71.7], [-22.5, 67.4], [-33.1, 57.5], [-33.4, 2]]) }, [-1.0, -2.2], 2.6, [.95, 1.2]);

  // --------------------------------------- 정석학술정보관, garden and park ----
  single('plane:amber plane:olive ginkgo:gold', shore.garden, [.7, .8], { exact: true });
  row('ginkgo:gold*4 maple:amber', { building: building('bldg_jungseok') }, [-2.2, -4], 5.2, [.62, .78]);
  // On its terrace: clipped hedges before the two blocks, balls beside the doors, narrow trees along the promenade, one in the round bench.
  const lib = (u, v) => frontAt(u, v), potted = { paved: true, tight: true };
  for (const [from, to] of [[1.1, 8.4], [32, 39.4]]) row('hedge:shrub', { line: [lib(from, .5), lib(to, .5)] }, 0, 1.45, [.5, .5], potted);
  single('ball:shrub', [10.4, 12.6, 14.8, 27.5, 29.7].map(u => lib(u, -.7)), [.72, .8], { exact: true });
  single('redwood:moss*3 redwood:shrub', [47.6, 51.3, 55, 58.7, 62.4, 66.1, 69.8, 73.3].map(u => lib(u, 3.5)), [.36, .42], potted);
  single('round:leaf', [lib(BENCH.u, BENCH.v)], [.74, .78], { exact: true });
  single('maple:rust', [lib(83.8, -2.2)], [.95, 1]);
  // Cherry trees between dark boulders in the beds at its south-western end, a few balls below the wall, round trees on the bank along the promenade.
  const bed = { tight: true, foot: .2 };
  single('cherry:wine cherry:rust', [lib(-6.7, 5.5), lib(-9.1, 4.5)], [.7, .78], { exact: true });
  single('cherry:crimson cherry:wine', [lib(-11.9, 4.9)], [.6, .66], { exact: true });
  single('stones:slate*2 stones:granite', [lib(-8, 6), lib(-7.6, 4.6), lib(-11, 6), lib(-12.7, 3.7), lib(-14.4, 6)], [.66, .8], bed);
  single('ball:wine*2 ball:dusk ball:moss', [lib(-10.6, 3.6), lib(-12.6, 6), lib(-5.5, 4.7), lib(-14.7, 5.3)], [.62, .76], bed);
  row('ball:shrub*3 ball:moss*2 ball:olive', { line: [lib(-3.4, 5.4), lib(5.4, 5.4)] }, [0, .5], 2.4, [.68, .86], { tight: true });
  row('maple:bronze*3 maple:amber*2 maple:rust', { line: [lib(57, 6.3), lib(74, 6.3)] }, [0, -.6], 5.4, [.42, .52]);
  // The garden with the fountain, north-east of the library. One ginkgo in every square planter and one in a bed; maples, olive trees and clipped shrubs around the paving.
  const spot = ring => lib(...[0, 1].map(k => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)), spots = list => list.map(([u, v]) => lib(u, v)), loose = { tight: true, foot: .3 };
  single('ginkgo:gold ginkgo:lemon ginkgo:gold', PLANTERS.map(({ inner }) => spot(inner)), [.6, .66], { exact: true });
  single('ginkgo:gold', [spot(GINKGO_BED)], [.72, .76], { exact: true });
  single('maple:crimson', [spot(GARDEN_LAWNS[0])], [1.1, 1.14], { exact: true });
  single('shelf:shrub', spots([[56.3, -16.2]]), [.86, .9], { exact: true });
  single('dome:olive dome:sage dome:olive', spots([[69.1, -7.5], [70.05, -6.8], [70.75, -7.7]]), [.44, .5], { exact: true });
  row('hedge:wine', { line: spots([[58.96, -16.3], [58.96, -6.7]]) }, 0, 1.2, [.42, .42], potted);
  // Two blocks of clipped hedge, short pieces side by side.
  const [here, along] = [lib(0, 0), lib(1, 0)], across = Math.atan2(along.z - here.z, along.x - here.x), nextTo = (ring, u, v, yaw) => { const { x, z } = spot(ring), to = lib(u, v); return { x: x + to.x - here.x, z: z + to.z - here.z, yaw }; };
  single('hedge:dusk', [-.46, 0, .46].map(v => nextTo(SHRUB_SQUARE, 0, v, across)), [.6, .66], { exact: true });
  single('hedge:shrub hedge:moss', [-.19, .19].map(u => nextTo(HEDGE_SQUARE, u, 0, across + Math.PI / 2)), [.6, .66], { exact: true });
  single('ginkgo:lemon', [spot(HEDGE_SQUARE)], [.56, .6], { exact: true });
  // Its western half is hidden in every photo: two more lawns with trees like the others.
  single('maple:coral ginkgo:gold dome:olive maple:rust ginkgo:lemon', spots([[48.8, -7.6], [48.7, -11.2], [54, -7.4], [56, -8.6], [54.6, -11.6]]), [.72, .84], { exact: true });
  // The bank below the promenade: maples whose crowns run into each other, dark pines behind the great stair.
  single('maple:rust maple:coral maple:amber maple:rust maple:bronze', spots([[47.4, -2.9], [49.4, -2.1], [51.4, -3], [53.4, -2.2], [55.4, -3]]), [.8, .92], { exact: true });
  single('pine:pine round:pine round:pine', spots([[57.5, -2.4], [62.6, -2.6], [65, -3.1]]), [.78, .9], { exact: true });
  single('maple:crimson maple:wine maple:coral maple:crimson', spots([[64, -1.3], [67.2, -2.2], [69.3, -3], [70.6, -1.5]]), [.6, .74], { exact: true });
  row('ball:shrub*2 ball:moss*2 ball:dusk', { line: spots([[46.6, -4.4], [58, -4.4]]) }, [0, .5], 1.7, [.66, .82], loose); row('ball:shrub*2 ball:moss*2 ball:dusk', { line: spots([[61.8, -4.4], [71.2, -4.4]]) }, [0, .5], 1.7, [.66, .82], loose);
  // Clipped shrubs, red in autumn, in the narrow bed below the parapet and on the green strip between the ramp and the road.
  row('ball:crimson ball:wine*2 ball:rust', { line: spots([[72.2, -.66], [75, -.66]]) }, 0, .62, [.16, .2], { tight: true, foot: .2, start: .2 });
  for (const [aside, start] of [[.52, .1], [1.05, .55]]) row('ball:crimson*2 ball:wine*2 ball:rust', { line: spots([[eastKerb(-.4) - aside, -.4], [eastKerb(-10) - aside, -10]]) }, 0, 1, [.3, .42], { tight: true, foot: .2, start });
  // Along the lower road, from the lane on: a great pine, wine red and one lime tree, a wide red maple above the wall.
  single('round:pine', spots([[56.2, -26.6]]), [1, 1.06], { exact: true });
  single('dome:olive maple:wine maple:bronze ginkgo:lemon maple:crimson maple:wine', spots([[56.1, -24], [58.7, -27.4], [60.2, -25.8], [61.6, -24.2], [62, -27], [65.2, -27.2]]), [.76, .96], { exact: true });
  single('maple:crimson', spots([[63.7, -24.4]]), [1.06, 1.1], { exact: true });
  // Then a wood so close that no ground shows, up to the ramp: dark pines, wine red maples between them.
  const wood = 'round:pine*3 shelf:pine*2 pine:pine*2 dome:olive*2 maple:wine*2 maple:crimson maple:bronze', close = { tight: true, foot: .2 };
  for (const [from, to, shift] of [[[66.9, -27.6], [76.4, -27.6], .4], [[67.4, -25.8], [76.6, -25.6], 1.2], [[66.7, -24], [76.4, -23.8], .5], [[73, -22], [73.5, -11.4], .8], [[74.7, -21.4], [75.1, -11.8], 1.4], [[76.3, -22], [76.7, -11.6], .6]]) row(wood, { line: spots([from, to]) }, [0, .3], 1.85, [.72, .94], { ...close, start: shift });
  row('ball:shrub*3 ball:dusk*2 ball:moss', { line: spots([[56.2, -28.3], [76, -28.3]]) }, [0, .2], 1.45, [.7, .84], loose);
  row('ball:shrub*3 ball:dusk*2 ball:moss', { line: spots([[66.4, -22.9], [72.4, -22.6], [72.6, -11.2]]) }, 0, 1.3, [.66, .84], loose); row('ball:dusk*2 ball:shrub*2 ball:wine', { line: spots([[76.3, -27.6], [77.25, -11.2]]) }, [0, .3], 1.35, [.7, .9], loose);
  // Across the road: two beds of clipped shrubs like low clouds, the northern one yellow-green, and round bushes on the nose of the lawn beside the bowl.
  for (const [k, { from, to }] of LAWN_BEDS.entries()) for (const [n, v] of [15.4, 16.1, 16.8, 17.45].entries()) row(k ? 'hedge:moss*3 hedge:lime' : 'hedge:shrub*3 hedge:moss', { line: [lib(from + .5 + (k ? .4 * (3 - n) : 0), v), lib(to - .5 - (k ? 0 : .4 * (3 - n)), v)] }, 0, 1.3, [.66, .76], { tight: true, foot: .1, start: n % 2 * .5 });
  single('ball:shrub*2 ball:moss', [-13.6, -21.9, -13.9, -23, -13, -23.9, -12.75, -22.7, -12.6, -21.7], [1.05, 1.3], { tight: true });
  for (const colour of ['617449', '637449', '71834d']) swap(`hawaii_junction_${colour}`, 'ball:shrub ball:moss');
  // The garden south of the library lies open; cherry trees close it off towards the road and the yard, wine red in autumn.
  const garden = (...places) => measured(places).map(([u, v]) => lib(u, v)), cherries = 'cherry:wine*3 cherry:rust*2 cherry:crimson';
  single(cherries, [[-22.1, -23.5], [-22.2, -20.6], [-22.3, -17.7], [-22.1, -14.7], [-21.7, -11.8], [-22, -9.6], [-21.7, -6.6], [-21.6, -2.4]].map(([u, v]) => lib(u, v)), [.92, 1.06], { tight: true });
  single(cherries, [[-19.6, -24], [-17.3, -23.5], [-14.8, -23.6], [-12.4, -24.2], [-10.5, -23.9]].map(([u, v]) => lib(u, v)), [.88, 1.02], { tight: true });
  single('cherry:coral', garden([-5.1, -21.5]), [.5, .54], { tight: true });
  single('ginkgo:gold', [...garden([-14.1, -28.8], [-8.7, -29.4]), lib(-3.6, -28.2), lib(8.4, -28)], [.84, .96], { tight: true });
  single('maple:amber', [lib(...[0, 1].map(k => LOW_BED.ring.reduce((sum, p) => sum + p[k], 0) / 4))], [.86, .9], { exact: true });
  single('ball:shrub*3 ball:moss', [lib(-20.4, 8.5), lib(-22, 8), lib(-23.3, 7.6), lib(-23.5, 6.4)], [.62, .76], { tight: true });
  // Low brown hedges on the island in the fork, on both sides of the way that crosses it.
  for (const line of [[[-23.3, 11.75], [-24.75, 14.2]], [[-24, 11.6], [-24.65, 12.6]], [[-21.5, 13.4], [-24.75, 18.9]], [[-22.4, 13.6], [-24.8, 17.7]]]) row('hedge:olive*3 hedge:moss*2 hedge:bronze', { line: line.map(([u, v]) => lib(u, v)) }, 0, 1.2, [.42, .42], { tight: true, foot: .1 });
  // Clipped conifers in the bed before 로스쿨관.
  const [fork, west] = LAW_ROAD, far = Math.hypot(west[0] - fork[0], west[1] - fork[1]), [dx, dz] = [(west[0] - fork[0]) / far, (west[1] - fork[1]) / far], lane = (s, right) => at(fork[0] + dx * s + dz * right, fork[1] + dz * s - dx * right);
  single('dome:shrub round:pine dome:pine', [lane(4.6, -5.3), lane(6.4, -5.2), lane(8.3, -5.2)], [.36, .42], { exact: true });
  single('ball:shrub*2 ball:dusk', [lane(2.6, -4.7), lane(3.6, -4.8), lane(5.4, -4.7), lane(9.4, -5.05)], [.5, .6], { exact: true });
  single('ball:dusk ball:shrub', [lane(4.1, -6.05), lane(5.05, -6.15)], [.55, .6], { exact: true });

  // ------------------------------------- stadium, courts, 로스쿨관 (west) ----
  // A wood of pines on brown needles between the caged pitch and the road, open where the covered ways cross it.
  const field = (u, v) => { const [x, z] = inStadium(u, v); return at(x, z); }, stand = (a, b) => { const [x, z] = inCourts(a, b); return at(x, z); };
  for (const [from, to] of [[36, 40.7], [43.3, 49.4], [52, 65.5], [68.1, 74.2]]) {
    row('pine:pine*3 shelf:pine*2 round:pine*2 maple:crimson', { line: [field(from + .9, -20.7), field(to, -20.7)] }, [0, 1], 3.1, [.62, .82], { tight: true });
    row('round:pine*3 shelf:pine*2 pine:pine maple:amber maple:crimson', { line: [field(from + 2, -17.6), field(to, -17.6)] }, [0, 1], 3.3, [.6, .8], { tight: true });
    row('ball:shrub*4 ball:moss', { line: [field(from + .5, -15), field(to, -15)] }, [0, .6], 1.9, [.8, 1.05], { tight: true });
  }
  row('round:pine shelf:pine', { line: [field(77.2, -13.2), field(77.2, -21.8)] }, 0, 2.7, [.5, .58], { tight: true });
  row('ball:shrub*3 ball:moss', { line: [field(81.4, -23.7), field(92.8, -23.7)] }, 0, 1.95, [.95, 1.12], { tight: true });
  // Ginkgos on the islands between the bays of the library side, a great round plane where the lane turns off.
  row('ginkgo:gold*3 ginkgo:lemon', { road: 'road_481241681', from: 2, to: 3 }, [2.9, 3.6], 5.2, [.62, .74], { stations: [1.4, 13.3, 24.3, 35.4, 40.4, 45.4, 50.4, 55.4, 60.4, 65.4, 70.4, 75.4] });
  single('plane:olive', [field(3.7, -22.1)], [1.3, 1.34], { tight: true });
  // A clipped hedge above the stone steps of the basketball courts, open at the stairs.
  for (const [from, to] of [[3.4, 17.6], [21.4, 35.6]]) row('hedge:shrub', { line: [stand(from, -4.7), stand(to, -4.7)] }, 0, 1.45, [.92, .92], { tight: true });
  row('ginkgo:gold*3 plane:amber*2 plane:olive*2', { line: list([-128, 34, -98, 86, -96, 92, -128, 107, -150, 103]) }, [-1.6, -4], 4, [.8, 1]);
  row('plane:olive*3 plane:leaf*3 plane:amber', { line: list([-130, 6, -92, -16.4]) }, [-1, -4], 4.4, [.84, 1]);
  grove('plane:leaf*3 plane:olive*2 pine:pine*2 maple:amber*2 ginkgo:gold', [-72, -53, -62, -60, -52.6, -78, -40, -82, -41, -92, -78, -72], 4.2, [.8, 1.05], { inset: 1 });
  row('ball:shrub*4 ball:moss', { building: building('bldg_lawschool') }, [-1.0, -2.2], 2.6, [.95, 1.15]);
  // Clipped balls in the strip between the two rows of cars beside it.
  const [aisle, deep] = LAW_AISLE, reach = Math.hypot(deep[0] - aisle[0], deep[1] - aisle[1]), [ax, az] = [(deep[0] - aisle[0]) / reach, (deep[1] - aisle[1]) / reach], beside = (u, out) => at(aisle[0] + ax * u + az * out, aisle[1] + az * u - ax * out);
  single('round:pine*2 round:dusk', [4.4, 5.9, 7.3, 8.8, 10.2, 11.7, 13.2, 14.7].map(u => beside(u, 4.9)), [.36, .42], { exact: true });
  // A cloud pine at the head of that strip, more of them between the cars and the wood.
  single('round:pine', [beside(3, 4.9)], [.36, .38], { exact: true });
  row('dome:pine*3 shelf:pine*2', { line: [beside(4.6, -5.4), beside(17, -5.4)] }, [0, .5], 2.1, [.48, .58], { tight: true });
  grove('plane:leaf*2 maple:amber*2 pine:pine', [-121, -26, -112, -26, -96, -10, -94, -2, -112, 2, -124, -8], 4.6, [.7, .95], { inset: 1 });
  // Before 서호관: great dark cedars around its car park, two redwoods that have turned, ginkgos along the road; a pine and
  // bushes beside the lane, two small cones and a hedge at the corner of the forecourt.
  const western = numbers => { const out = []; for (let k = 0; k < numbers.length; k += 2) out.push(at(...westAt(numbers[k], numbers[k + 1]))); return out; };
  single('redwood:dusk', western([-2.4, 12.4, -1.6, 9, 5.4, 4.45]), [1.14, 1.24], { tight: true, exact: true }); single('shelf:dusk', western([25.9, 10.4]), [1.5, 1.6], { tight: true });
  single('redwood:rust', western([15.1, 11.9]), [.84, .9], { tight: true }); single('redwood:umber', western([13.4, 8.9]), [1.04, 1.1], { tight: true });
  single('ginkgo:gold', western([13.5, 18.3, 4.5, 18.9]), [1.22, 1.32], { tight: true }); single('ginkgo:gold ginkgo:lemon', western([14.6, 16.2, 9.2, 18.5, .4, 18.4]), [.62, .8], { tight: true });
  single('plane:olive', western([21.6, 13.2]), [1.16, 1.24]); single('plane:olive plane:leaf', western([31.8, 13.4]), [1, 1.1]); single('maple:amber', western([20.6, 9.6]), [.56, .62], { tight: true });
  single('redwood:pine', western([41.2, 11.3, 38.9, 11]), [.4, .46], { tight: true, foot: .3 }); row('hedge:moss', { line: western([39.6, 10.45, 42.9, 10.55]) }, 0, 1.4, [.62, .62], { tight: true, foot: .1 });
  single('ball:moss*2 ball:shrub', western([12.1, 2.75, 13.7, 2.7, 15.4, 2.8, 17.1, 2.75]), [1.05, 1.25], { tight: true, exact: true }); single('ball:dusk', western([6, .58, 9.55, .58, 11.9, .58, 15.2, .58]), [.86, .96], { tight: true, exact: true });
  single('ball:shrub', western([16.6, 16.4, 24.4, 9.6, 30.2, 11.6, 35.2, 11.4, 1, 15.6, -2.6, 10.8]), [.9, 1.2]);
  // In the court of 나빌레관 a small dark red maple with a bench around it; ginkgos and an orange maple between the house and the avenue.
  single('maple:wine', [at(...nabiAt(NABI_TREE.u, NABI_TREE.out))], [.52, .54], { exact: true });
  single('ginkgo:gold', [at(...nabiAt(-2.7, -5.4)), at(...nabiAt(-2.6, 12.9))], [.86, 1.2], { tight: true }); single('maple:amber', [at(...nabiAt(-2.3, 9.2))], [.6, .66], { tight: true });

  // ------------------------------------- 학생회관, 하이테크, gym (east) ----
  row('maple:coral*3 maple:amber*2', { building: building('bldg_hawaii') }, [-1.8, -3.4], 4.4, [.62, .76]);
  row('maple:amber*3 plane:olive*3 maple:coral', { building: building('bldg_06') }, [-2, -4], 4.8, [.7, .9]);
  row('plane:olive*3 plane:leaf*3 maple:coral', { building: building('bldg_09') }, [-2.4, -4.4], 4.8, [.76, .95]);
  // Great orange zelkovas in the yard beside 드림센터1 and in the wood behind it, one still half green; a dark bed at the
  // corner of the house, bushes along its wall, pots before the bricks.
  single('maple:coral', [146.6, -25.9, YARD_BED.x, YARD_BED.z], [1.42, 1.5], { exact: true }); single('maple:amber', [144.8, -28.9], [1.1, 1.14], { exact: true });
  single('maple:lime', [143.4, -39.4], [1.72, 1.8]); single('maple:coral*2 maple:amber', [150.8, -37.6, 153.4, -29.6, 156, -34, 150.4, -42.6, 137.6, -40.4], [1.28, 1.46]);
  grove('maple:amber*2 maple:coral*2 maple:olive maple:rust', [134, -40, 137, -37.4, 148, -36.6, 151.4, -33.6, 154, -28.6, 162.4, -33.4, 157.6, -40.6, 151.6, -45.6, 141, -45.4], 4.4, [1, 1.3], { inset: .8 });
  single('ball:olive', [137, -21.7], [1.5, 1.6], { exact: true }); single('ball:shrub ball:olive', [134.75, -19.35, 135.55, -19.95, 136.2, -20.75, 136.4, -22.5], [1.3, 1.46], { exact: true });
  single('ball:wine', [134.3, -18.78, 134.97, -19.18, 135.7, -19.62, 136.43, -20.05, 137.16, -20.48, 137.8, -20.95, 137.9, -21.6, 137.2, -22.2], [.86, 1], { exact: true });
  const beds = places => places.map(([u, out]) => { const { x, z } = DREAM_YARD.at(u, out); return at(x, z); });       // the bed grows wider towards the north
  single('ball:shrub ball:olive ball:moss ball:shrub', beds([[1.3, .7], [2.5, .8], [3.8, .95], [5.1, 1]]), [1.1, 1.3], { exact: true }); single('ball:bronze ball:olive ball:umber', beds([[6.4, 1.05], [7.8, 1.1], [9.1, 1.05]]), [1.4, 1.64], { exact: true });
  single('ball:shrub ball:moss', [126.75, -14.15, 127.5, -15.1, 128.35, -15.55], [.42, .46], { paved: true, exact: true });
  // Behind 학생회관: dark conifers and clipped bushes between the house and its lane, tall pines on the far side of it.
  single('redwood:pine', [152.3, -11.2, 153.5, -9.5], [.78, .86], { exact: true }); single('ball:dusk', [151.4, -10.6, 153.9, -10.9, 152.6, -8.6, 149.5, -17.4, 150.2, -15.9, 151.3, -14.6], [.95, 1.12], { exact: true });
  grove('pine:pine*6 pine:olive*3 plane:olive maple:amber', [153.8, -22.4, 164, -27.8, 171.4, -30.4, 172.4, -14.6, 163.6, -9.8, 158.6, -11.4, 154, -15.6], 3, [.8, 1.04], { inset: .8 });
  row('plane:olive*3 plane:amber*2 pine:pine', { building: building('bldg_hitech'), from: 14, to: 102 }, [-2.4, -4.6], 4.6, [.8, 1]);
  // Seven clipped bushes stand along the eastern wall of C호관.
  row('ball:shrub', { building: building('bldg_c'), from: 9.8, to: 25.8 }, -.8, 2.3, [1.3, 1.36]);
  row('ball:shrub*4 ball:moss', { building: building('bldg_continuing') }, [-1, -2.2], 2.4, [.95, 1.15]);
  row('hedge:olive hedge:shrub*2', { line: list(ON_PAVING.lot) }, 0, .78, [.52, .52], { paved: true, tight: true, foot: .1 });
  row('ball:shrub*3 plane:leaf*2', { building: building('bldg_dorm1') }, [-1.4, -3.2], 3.6, [.9, 1]);
  // Tall green crowns close its courts towards the south.
  single('plane:leaf*3 plane:olive', [13.4, -153.4, 17.2, -155.4, 20.9, -158, 24.4, -161, 28, -164.4], [1.14, 1.3]);
  row('plane:leaf*3 maple:coral*2 ball:shrub', { building: building('bldg_dorm2') }, [-2, -4], 4.4, [.8, 1]);

  // ----------------------------------------------- the quarter around it ----
  // Street trees in slits of the pavement, one row on each side.
  for (const { line, out, name } of streets) for (const side of [1, -1]) row(name === '독배로' ? 'plane:olive*4 plane:leaf*3 plane:amber*2' : 'ginkgo:gold*4 ginkgo:lemon*2 ginkgo:lime*2 plane:olive', { line }, side * out, 4.6, [.72, .88], { slit: true });
  // Woods where the green is dense, single trees where it is thin. Clumps reach down to the ground, so they stand only where nobody walks.
  const WOOD = 'copse:olive*4 copse:leaf*4 copse:dusk*4 copse:amber*3 copse:bronze*2 copse:lime*2 copse:rust', EDGE = 'plane:olive*3 plane:leaf*3 plane:amber*2 pine:pine*2 maple:coral redwood:rust', THIN = 'plane:olive*3 plane:leaf*2 pine:pine*3 maple:amber*2 maple:coral ginkgo:gold*2';
  for (const { ring, dense } of greens) {
    if (dense > .58) { grove(WOOD, ring, 11, [.78, 1.16], { inset: 4.4, outside: [core, walked] }); grove(EDGE, ring, 5.8, [.8, 1.14], { inset: 1.2, clear: 2.6, outside: [core] }); }
    else grove(THIN, ring, dense > .5 ? 6.4 : 8.2, [.7, .96], { inset: 1, clear: 3, outside: [core] });
  }
  // The bank before 본관: along its front from the middle, away from it. A clipped hedge on the shelf between
  // the boulders, clipped bushes and small pines beside the great flights.
  const bank = [
    ...Array.from({ length: 11 }, (_, i) => ({ mix: 'hedge:shrub', u: -4.95 + i * .77, out: 14.5, size: .5, along: true })),
    ...[[-12, 12.1, .9], [-13.6, 12.6, 1], [-14.4, 15.6, .85], [9.6, 12.2, .9], [11.2, 12.7, 1], [11.4, 15.4, .85], [-13, 16.6, .8], [10.4, 16.4, .8]].map(([u, out, size]) => ({ mix: 'ball:shrub', u, out, size })),
    ...[[9.9, 13.2, .9], [-15.4, 13.8, .95], [12.6, 13.9, .85]].map(([u, out, size]) => ({ mix: 'ball:wine', u, out, size })),
    ...[[-16.6, 12.4, .5], [13.6, 12.3, .5]].map(([u, out, size]) => ({ mix: 'dome:pine', u, out, size })),
    ...[[-22.4, 2.2, .5], [22.8, 2.4, .5]].map(([u, out, size]) => ({ mix: 'round:pine', u, out, size }))
  ];
  return { rows, groves, singles, swaps, bank };
}

/** Places that stay open whatever a table says: [x, z, radius]. Balls and hedges may come half as close. */
export const KEEP_CLEAR = [
  [-4.1, -84.6, 3], [40, -118, 4], [-12.1, 64.4, 4], [111.7, .5, 3], [110, -2.7, 3], [105.2, -19.1, 2],   // guest book, start, target, boats, 비룡이
  [128.9, 46, 2.4], [117.05, -3.8, 2.4],                                                                  // where the floats of the two fishing places land
  [AIRCRAFT.x, AIRCRAFT.z, 5.6], [127.5, 37.3, 4.6], [26.1, -77.8, 3.4],      // aircraft, pavilion, 궁합나무
  [78, -63.4, 3.4], [87, -70.6, 4.2], [-43, -23, 5], [7, -80.6, 4.4], [-30.5, -99.9, 1.6], [-6.2, -74.2, .7]   // clearing in the grove, way to the green deck, sculptures, gate paving, path between hedges, kerb of the lawn
];
