import { wallFrom } from './building-shapes.js';

// The road between 정석학술정보관 and the stadium, measured in four aerial photographs: ten metres of asphalt, bays at right angles to the
// wall of the library with a ginkgo between every two groups, and long bays for coaches on the other side. In the game it is half
// as wide.

const freeze = rows => Object.freeze(rows.map(Object.freeze)), LINE = freeze([[-29.81, 42.28], [-70.42, -28.45]]);
const axis = wallFrom(...LINE.map(([x, z]) => ({ x, z })));
/** A place on it: `u` from the crossing at the stand towards the south, `out` from the middle of the game's road towards the stadium. */
export const onRoad = (u, out) => { const { x, z } = axis.at(u, out); return [x, z]; };

/** Across it: behind the bays, their foot and their open side, the dashed middle, the line before the long bays, their end, and the red strip behind them. */
export const ACROSS = Object.freeze({ back: -5.15, foot: -5.1, front: -2.5, middle: -.15, line: 2.55, long: 4.35, strip: 5 });
/** From the lot beside the fountain garden to the street in front of 로스쿨관. */
export const ENDS = Object.freeze({ lot: 11, bays: 54.75, south: 79.3 });

/** The bays along the wall: from, to, how many, and their floor. */
export const ROWS = freeze([[11.15, 13.3, 2, 'blue'], [13.3, 15.65, 2, 'green'], [16.45, 18.15, 1], [18.15, 25.45, 6, 'green'], [26.55, 31.35, 4, 'green'], [32.4, 39.6, 6, 'green'], [40.6, 46.7, 5, 'green'], [47.6, 51.25, 3, 'green'], [51.25, 54.75, 3]]);
/** Beds between them, each with a ginkgo. */
export const BEDS = freeze([[15.65, 16.45], [25.45, 26.55], [31.35, 32.4], [39.6, 40.6], [46.7, 47.6]]);
/** Three more bays under the cherry trees of the garden. */
export const GARDEN_BAYS = freeze([[66.2, 70.4]])[0];

/** Where the drive to the rear door leaves the road: an island with a ginkgo and a red bush, a strip of pavement that runs on behind the bays, a hedge below it, and the raised crossing. In reality the drive goes down here by a metre. */
export const ISLAND = freeze([[54.85, -2.62], [55.6, -2.88], [56.5, -3.35], [57.3, -4.15], [57.6, -5.05], [57.55, -5.95], [54.85, -5.5]]);
export const ISLAND_TREE = Object.freeze([55.6, -3.65]), ISLAND_BUSH = Object.freeze([55.8, -4.75]);
export const BAND = freeze([[47, -5.15], [54.85, -5.2], [54.85, -5.5], [57.55, -5.95], [57.3, -6.75], [56.95, -7.1], [55.7, -6.65], [54.4, -6.35], [47, -6.2]]);
export const POINTED_BED = freeze([[47.3, -6.2], [54.4, -6.35], [55.7, -6.65], [56.95, -7.1], [56.1, -7.5], [55.1, -7.55], [47.3, -7.4]]);
export const CROSSING = Object.freeze({ from: Object.freeze([57.1, -3.3]), to: Object.freeze([63.3, -3.3]), deep: 1.15 });
/** Ginkgos on the edge of the lawn south of it. */
export const LAWN_TREES = freeze([[64.4, -3.4], [71.3, -3.6]]);

/** The long bays for coaches: from, how long each, how many. The coach of the pictures stands in the first one; here people walk through that one to the covered way, so it is the second. */
export const LONG_BAYS = Object.freeze({ from: 6.4, pitch: 7.65, many: 6, coach: 1 });
/** Cars stand across the others, and south of the hatched place. */
export const CAR_SPOTS = Object.freeze([36.2, 39.4, 44.6, 49.3, 50.9, 61.5, 62.8, 64.1, 66.4]);
/** Hatched in yellow: before the crossing at the stand, and opposite the drive. */
export const HATCHED = freeze([freeze([[.8, 2.7], [6.5, 4.35], [.8, 4.35]]), freeze([[52.1, 5], [52.1, 4], [56.9, 2.85], [60.35, 2.6], [60.35, 4.95]])]);
export const RED_STRIP = Object.freeze([2.5, 52]);
/** The bed at the corner with a great old tree. */
export const CORNER_BED = Object.freeze({ us: Object.freeze([77, 79.6]), outs: Object.freeze([3.2, 5.6]), tree: Object.freeze([78.7, 4.3]) });
