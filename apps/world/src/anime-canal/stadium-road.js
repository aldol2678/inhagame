import { wallFrom } from './building-shapes.js';

// The road between 정석학술정보관 and the stadium, measured in three aerial photographs
// of 2025 and 2026: ten metres of asphalt, bays at right angles to the wall of the
// library with a young ginkgo between every two groups, and long bays for coaches on
// the other side. In the game the road is half as wide, and its middle runs along the
// lane next to the stadium. Towards the south the places move with the garden of the
// library (library-garden.js), up to seven metres; those of the pictures differ from
// one another by about four.

const freeze = rows => Object.freeze(rows.map(Object.freeze)), LINE = freeze([[-29.81, 42.28], [-70.42, -28.45]]);
const axis = wallFrom(...LINE.map(([x, z]) => ({ x, z })));
/** A place on it: `u` from the crossing at the stand towards the south, `out` from the middle of the game's road towards the stadium. */
export const onRoad = (u, out) => { const { x, z } = axis.at(u, out); return [x, z]; };

/** Across it: behind the bays, their foot and their open side, the dashed middle, the line before the long bays, their end, and the red strip behind them. */
export const ACROSS = Object.freeze({ back: -6.8, foot: -6.75, front: -4.25, middle: -1.75, line: .95, long: 2.65, strip: 3.35 });
/** From the lot beside the fountain garden to the street in front of 로스쿨관. */
export const ENDS = Object.freeze({ lot: 11, bays: 59, south: 79.3 });

/** The bays along the wall: from, to, how many, and their floor. */
export const ROWS = freeze([[13.1, 15.6, 2, 'blue'], [16.6, 20.2, 3], [21, 28.5, 6, 'green'], [29.4, 34.7, 4, 'green'], [35.6, 43.4, 6, 'green'], [44.6, 50.2, 4, 'green'], [51.5, 55.25, 3, 'green'], [55.25, 59, 3]]);
/** Beds between them, each with a ginkgo. */
export const BEDS = freeze([[15.6, 16.6], [20.2, 21], [28.5, 29.4], [34.7, 35.6], [43.4, 44.6], [50.2, 51.5]]);
/** Three more bays under the cherry trees of the garden. */
export const GARDEN_BAYS = freeze([[68.8, 72.7]])[0];

/** Where the drive to the rear door leaves the road: an island with a ginkgo and a red bush, a strip of pavement that runs on behind the bays, a bed that ends in a point, and the raised crossing. */
export const ISLAND = freeze([[58.95, -4.45], [60, -4.4], [60.8, -4.8], [61.25, -5.6], [61.45, -6.8], [61.2, -7.85], [59.9, -7.6], [58.95, -6.9]]);
export const ISLAND_TREE = Object.freeze([59.95, -5.45]), ISLAND_BUSH = Object.freeze([59.35, -6.25]);
export const BAND = freeze([[51.75, -6.8], [58.95, -6.85], [59.9, -7.6], [61.25, -7.9], [60.5, -8.35], [58.3, -7.75], [51.75, -7.55]]);
/** Its broad end is cut off by the steps that today's game has at the rear door. */
export const POINTED_BED = freeze([[54.15, -7.65], [58.3, -7.8], [60.2, -8.35], [58, -8.95], [55, -9.1], [54.15, -9.05]]);
export const CROSSING = Object.freeze({ from: Object.freeze([61.75, -5]), to: Object.freeze([67, -5]), deep: 1.25 });
/** Ginkgos on the edge of the lawn south of it. */
export const LAWN_TREES = freeze([[67.9, -5.55], [73.7, -4.95]]);

/** The long bays for coaches: from, how long each, how many. The coach of the pictures stands in the first one; here people walk through that one to the covered way, so it is the second. */
export const LONG_BAYS = Object.freeze({ from: 8.5, pitch: 8, many: 5, coach: 1 });
/** Cars stand across the others, and south of the hatched place. */
export const CAR_SPOTS = Object.freeze([41.4, 44, 49.1, 53.8, 55.5, 65.25, 66.6, 68.2, 70.6]);
/** Hatched in yellow: before the crossing at the stand, and opposite the drive. */
export const HATCHED = freeze([freeze([[2.2, 1.05], [8.3, 2.6], [2.2, 2.6]]), freeze([[56, 3.1], [58.5, 1.25], [64.7, .95], [64.7, 3.1]])]);
export const RED_STRIP = Object.freeze([2.5, 56]);
/** The bed at the corner with a great old tree. */
export const CORNER_BED = Object.freeze({ us: Object.freeze([76.2, 79.2]), outs: Object.freeze([1.35, 3.6]), tree: Object.freeze([77.9, 2.55]) });
