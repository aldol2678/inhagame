import { CANAL_FRAME } from './pool-frame.js';

// The ways around the canal and its four lawns as they really run, read off the
// newest official aerial photograph after it was laid flat on the plan; road marks
// that three other photographs show as well tie it down to about half a metre. The
// game has the same ways, but the two beside the canal are half as wide again and a
// little aslant there, the lanes across the lawns are wider too, and the road from
// the fork to the gate is narrower.
// Pure data: the ground, the plants and the guide read it.

const { center, along } = CANAL_FRAME;
/**
 * A place beside the canal: `a` runs along it from its middle, plus towards 본관,
 * `b` square to it, plus to the east. (The frame of the pool itself is a little
 * skewed, as its ends are.)
 */
export const canalAt = (a, b) => [center.x + along.x * a + along.z * b, center.z + along.z * a - along.x * b];

/** On both sides, from the water outwards: the kerb of the bank, the line before the parked cars, the kerb behind them. */
export const CANAL_SIDES = Object.freeze({ west: Object.freeze({ bank: -5.33, cars: -7.7, lawn: -10.35 }), east: Object.freeze({ bank: 5.2, cars: 7.5, lawn: 10.38 }) });
/** Where these roads begin before the main gate, where the banks end there, and where the roads come close to the great stairs. */
export const CANAL_ENDS = Object.freeze({ gate: -36.8, bank: -34.8, hall: 34.4 });

/** The rows of parked cars: how many, where the first and the last stand at the kerb, and how much farther along their other ends lie at the lane. */
export const CAR_ROWS = Object.freeze([
  { side: 'west', many: 19, from: -34.62, to: -5.06, lean: -1.68 }, { side: 'west', many: 21, from: 1.4, to: 33.53, lean: 1.68 },
  { side: 'east', many: 17, from: -34.58, to: -8.15, lean: 1.68 }, { side: 'east', many: 19, from: 4.9, to: 34.16, lean: -1.68 }
].map(Object.freeze));
/** Between the cross lanes and the rows nobody may park: rounded corners, barred in yellow, as [a, b]. */
export const KEPT_CLEAR = Object.freeze([
  [[-5.06, -10.35], [-3.34, -10.35], [-4.66, -8], [-5.84, -7.65], [-6.73, -7.7]],
  [[1.4, -10.35], [-1.42, -10.35], [-1.13, -9.5], [-.44, -8.5], [.16, -7.9], [.84, -7.65], [3.08, -7.75]],
  [[-8.15, 10.38], [-3.56, 10.38], [-3.85, 9], [-4.73, 8], [-5.9, 7.5], [-6.47, 7.55]],
  [[4.9, 10.38], [-1.5, 10.38], [-1.1, 9], [-.61, 8.3], [.56, 7.6], [1.84, 7.5], [3.22, 7.55]]
].map(ring => Object.freeze(ring.map(Object.freeze))));

/** The grass goes round the northern end of the pool in a bow, from the kerb in the west to the one in the east; a narrow way follows it, up to the boulders under 본관. */
export const BANK_BOW = Object.freeze([
  [31.2, -5.33], [32.3, -5.1], [33.2, -4.6], [34, -3.75], [34.55, -2.7], [34.85, -1.4], [34.95, 0], [34.9, 1.5], [34.55, 2.8], [33.9, 3.9], [33, 4.7], [32, 5.1], [31, 5.2]
].map(Object.freeze));
export const BOW_WAY = Object.freeze([[35, 4.65], [35.6, 4.2], [36.05, 3.2], [36.2, 1.5], [36.25, 0], [36.2, -1.6], [36.05, -3.2], [35.6, -4.1], [35.05, -4.5]].map(Object.freeze));

/**
 * The lanes across the lawns, along the game's own lines: `line` from west to east,
 * then both kerbs as [along it, north of it].
 */
export const CROSS_LANES = Object.freeze({
  west: Object.freeze({ line: Object.freeze([[-16.99, -25.3], [18.07, -45.13]].map(Object.freeze)), south: [[1.78, .2], [5, .2], [20, .2], [32, .35], [36.96, .46]], north: [[5, 2.45], [20, 2.4], [32, 2.5], [36.92, 2.39]] }),
  east: Object.freeze({ line: Object.freeze([[30.48, -50.05], [66.1, -69.9]].map(Object.freeze)), south: [[4.18, -1.19], [5, -1.1], [10, -.8], [20, -.45], [30, -.55], [39.4, -.7]], north: [[4.15, .87], [5, 1.05], [10, 1.4], [20, 1.85], [30, 1.75], [39.4, 1.7]] })
});

/** West of the lawns, beside the road before 정석 and on to the gate: their kerb from the mouth of the cross lane to where gate-front.js takes over. The game has the road wider at first and narrower from the fork on. */
export const LAWN_KERB = Object.freeze([
  [-15.34, -26], [-16.49, -26.42], [-17.59, -27.27], [-23.87, -38.67], [-24.68, -39.96], [-25.01, -41.43], [-25.17, -42.94], [-25.05, -44.5], [-24.85, -45.3], [-24.4, -46.45],
  [-23.13, -48.44], [-20.47, -52.67], [-17.88, -56.52], [-14.4, -61.68], [-11.62, -65.99], [-9.35, -69.7]
].map(Object.freeze));
/** The corner of the lawn north of that mouth, round and set out into the road, up to the end of the concrete before 정석; a bowl of dark red shrubs stands behind it. */
export const LAWN_NOSE = Object.freeze([[-11.4, -25.6], [-12.6, -25.45], [-13.5, -24.95], [-14.35, -23.9], [-14.7, -22.7], [-14.25, -21.4], [-13.2, -20.42], [-11.47, -21.37]].map(Object.freeze));
export const LAWN_PLANTER = Object.freeze({ x: -10.6, z: -22.5, radius: 1.3, high: .62 });
/** A low pale stone lies in the grass between the pool and the main gate: its middle, half its width and half its length along the canal. */
export const POOL_STONE = Object.freeze({ a: -33.7, b: -.1, half: .39, long: .95, high: .14 });

/** Where the lane across the western lawns meets the road beside the canal: in the game, and really. The maps and the guide follow it. */
export const LANE_MOUTH = Object.freeze([CROSS_LANES.west.line[1], Object.freeze(canalAt(-2.44, -6.5))]);
