import { wallFrom } from './building-shapes.js';

// The lane between C호관 and the aviation high school next door, and the front yard of
// that school, where a small twin-engined trainer of old stands on a pale slab. Read from
// an aerial photograph of summer whose camera was solved; the trees have the colours of
// one of November 2026. Around it: the way into the wood south of the yard, and the
// lot between 6호관, the gym and the college.
//
// `u` runs southwards along the eastern wall of C호관 from its northern corner, `out`
// away from the wall. Places are good to about one unit, that is two metres.

const NORTH = Object.freeze({ x: 176.7, z: 31.6 });
/** The eastern wall of C호관 as it is seen from the lane. */
export const SIDE_LINE = wallFrom({ x: 168.8, z: 16.4 }, NORTH);
/** A place of this frame as [x, z], and a place of the campus as [u, out]. */
export const sideAt = (u, out) => { const { x, z } = SIDE_LINE.at(SIDE_LINE.length - u, out); return [x, z]; };
export function sideOf(x, z) {
  const { along, out } = SIDE_LINE, dx = x - NORTH.x, dz = z - NORTH.z;
  return [-dx * along.x - dz * along.z, dx * out.x + dz * out.z];
}
const freeze = rows => Object.freeze(rows.map(row => Object.freeze(row)));

/** The lane as [u, out, height]. The way into the wood leaves it two units further south than the open map says. */
export const LANE = freeze([[-28.15, 6.67, 7], [-10, 5.63, 6.55], [-3, 5.24, 6.32], [3, 4.9, 6.28], [8.3, 4.6, 6.12], [14, 4.33, 5.75], [27.9, 3.7, 4.75], [46.4, 1.94, 3.65]]), LANE_WIDTH = 4.2;
const FORK = [178.9, 23.3];
export const sideWay = points => points.map(p => Math.hypot(p[0] - FORK[0], p[1] - FORK[1]) < .3 ? sideAt(8.3, 4.6) : p);

/** The yard: its asphalt, how high it lies, and the part of it that is level. */
export const YARD = freeze([[-2.8, 9.75], [2.35, 9.75], [2.2, 11.3], [.5, 12], [.2, 16.9], [-.4, 22.7], [-2.6, 24.2], [-4.2, 28.4], [-4.6, 31.2], [-6.9, 31.2], [-7.1, 28.6], [-10.6, 28.4], [-10.9, 22.3], [-12.4, 22.4], [-12.6, 17.6],
  [-13.9, 17.4], [-13.9, 16.4], [-22, 16.4], [-22, 11.7], [-11.1, 11.9], [-11.1, 14.4], [-5.6, 14.4], [-5.6, 11.2], [-4.2, 10.6]]);
export const SCHOOL_LEVEL = 6.75, SCHOOL_FLAT = freeze([[-.2, 12.6], [-.6, 23.4], [-3, 25], [-4.6, 31], [-11, 31], [-13.4, 22.6], [-13.6, 16.6], [-14.2, 12.2], [-11.2, 10.2], [-5.4, 10.2]]);
/** The slab of the trainer, where its nose points, and how long and wide it is. */
export const SLAB = Object.freeze({ us: Object.freeze([-11, -5.6]), outs: Object.freeze([10.4, 14.4]) }), TRAINER = Object.freeze({ nose: -5, out: 12.2, long: 5.1, span: 7.2 });
/** Seven posts between the lane and the yard. */
export const POSTS = freeze(Array.from({ length: 7 }, (_, k) => [-2.7 + k * .83, 9.45]));
/** The stairs of the school under a terrace: the foot and the head of the flight, how high it climbs, and what stands above it. */
export const SCHOOL_STAIRS = Object.freeze({ foot: -7.2, head: -8.9, outs: Object.freeze([22.4, 28.3]), high: .8, steps: 5 }), SCHOOL_TERRACE = Object.freeze({ us: Object.freeze([-11.6, -8.2]), outs: Object.freeze([20.9, 31]), low: 1.95, high: 2.75 });
/** A hut of green glass, a blue board on a post, a yellow box for sand, and a slim young tree in the corner of the yard. */
export const HUT = Object.freeze({ us: Object.freeze([-13.75, -12.65]), outs: Object.freeze([14.9, 16.35]), high: 1.1 }), BOARD = Object.freeze({ u: .95, out: 13.2, from: -1.5, to: 2.7, low: .9, high: 1.4 }), SAND_BOX = Object.freeze({ u: -4.1, out: 10.05, half: .3, high: .5 });

/** What nobody walks through. Heights count from the ground, which is level here. */
export function sideSolids() {
  const box = (id, [u0, u1], [v0, v1], minY, maxY) => ({ id: `side_${id}`, polygon: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, out]) => { const [x, z] = sideAt(u, out); return { x, z }; }), minY, maxY });
  const { nose, out, long, span } = TRAINER, { foot, head, outs, high, steps } = SCHOOL_STAIRS, { us, outs: over, low, high: top } = SCHOOL_TERRACE;
  return [
    box('trainer', [nose - long, nose], [out - .42, out + .42], 0, 1.35), box('trainer_wing', [nose - 2.6, nose - .7], [out - span / 2, out + span / 2], .3, 1), box('trainer_tail', [nose - long, nose - long + .8], [out - 1.2, out + 1.2], .4, 1.5),
    ...Array.from({ length: steps }, (_, k) => box(`stairs_${k}`, [head, foot - (foot - head) * k / steps], outs, 0, high * (k + 1) / steps)), box('stairs_side', [head - .2, foot + .2], [21.1, outs[0]], 0, .7),
    box('landing', [us[0], head], [over[0], outs[1]], 0, top), box('terrace', [head, us[1]], over, low, top), box('terrace_end', [us[0], us[1]], [outs[1], over[1]], low, top),
    box('hut', HUT.us, HUT.outs, 0, HUT.high), box('board', [BOARD.from, BOARD.to], [BOARD.out - .08, BOARD.out + .08], BOARD.low, BOARD.high), box('board_post', [BOARD.u - .12, BOARD.u + .12], [BOARD.out - .12, BOARD.out + .12], 0, 1.6),
    box('sand_box', [SAND_BOX.u - SAND_BOX.half, SAND_BOX.u + SAND_BOX.half], [SAND_BOX.out - SAND_BOX.half, SAND_BOX.out + SAND_BOX.half], 0, SAND_BOX.high)
  ];
}

// ---------------------------------------------------- the lot beyond 6호관 --

/** Where cars stand between 6호관, the gym and the college, as lines [from, to] with the cars on their right. */
export const FAR_LOT = Object.freeze({
  ring: freeze([[131.2, -60.6], [131.7, -59.2], [135.8, -58.5], [140, -50.4], [143.6, -52], [145.6, -56.4], [145.4, -63.3], [143, -67.8], [139.6, -69.6], [137.7, -70.6], [131.3, -67.3], [130.4, -65]]),
  hedge: freeze([[137.9, -69.75], [132, -66.65]]), porch: freeze([[136.65, -58.9], [140.9, -50.9]]), gym: freeze([[131.9, -59.4], [135.9, -58.75]])
});
const wallOf = ([[ax, az], [bx, bz]]) => wallFrom({ x: ax, z: az }, { x: bx, z: bz });
/** The front of the college's main building, seen from the lane before it. */
export const COLLEGE_LINE = freeze([[147, -63], [182.3, -82.3]]), COLLEGE_FRONT = wallOf(COLLEGE_LINE);
/** The lane of the college along its brick hall 3호관, and the ground before 1호관: feet of the houses, seen from where people walk. */
export const COLLEGE_SLOPE = freeze([[207.5, -65.4], [198.2, -82.5]]), COLLEGE_LOT = freeze([[192.8, -93.7], [229.9, -111.6]]);
export const SLOPE_WALL = wallOf(COLLEGE_SLOPE), LOT_WALL = wallOf(COLLEGE_LOT);
/** Three parasols before the northern wall of 3호관. */
export const PARASOLS = freeze([[206.9, -62.7], [210.3, -64.2], [208.9, -60.9]]);
/** Loose ground of the college as the photographs show it: [x, z, height above the lawns of the canal]. */
export const COLLEGE_GROUND = freeze([
  [137, -62, 1.5], [150, -66, 1.6], [165, -75.4, 1.55], [180, -84, 1.3], [158, -63.5, 1.8], [168, -69, 1.8], [178, -74.5, 1.8],
  [168, -43, 1.5], [177, -47.8, 1.45], [188, -53.6, 1.4], [205, -78, 1.3], [212, -82, 1.3], [200, -95.5, .5], [213, -101.6, .45], [226, -108, .4], [240, -86, 1], [235, -95, 1],
  [234, -56, 5.2], [247, -63, 5.2], [240, -37, 5.6], [198, -16, 6.8], [205, -20, 6.8], [215, -26, 6.8], [173, -2, 6.5], [180, -6, 6.5], [188, -10, 6.6]
]);
/** Lanes of the college as [x, z, height]: past the library and down to its main building. */
export const COLLEGE_LANES = Object.freeze({
  college_lane: freeze([[149, -22.1, 3.6], [168, -32.4, 3.9], [189.6, -44.3, 3.9], [196.8, -48, 3.9], [211.2, -55.5, 4.1], [230, -65.2, 4.6], [256.3, -78.9, 4.8]]),
  college_slope: freeze([[211.2, -55.5, 4.1], [204, -59.9, 3.3], [197.2, -65.3, 2.2], [190.4, -78.4, 1.35], [180.3, -97.7, .9], [139.1, -176.8, .4]])
});
