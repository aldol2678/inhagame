import { standAt } from './north-stand.js';

// The avenue of planes above the stadium, between 서호관 and the road to 정석, read from
// an aerial photograph of April 2026 that was laid flat on the plan, its western end from
// one of 2025 and one of November 2026. The asphalt begins right at the top of the stand.
// On its other side a clipped hedge, a walk of dark red brick with pale squares in it and
// a small park rise to the drive before 5호관, which two openings join to the avenue. In
// the west another drive goes down past the bollards to the car park beside the stadium.
//
// Places are [a, out] in the frame of the stand (north-stand.js): `a` along its foot from
// the west, `out` towards 5호관. How the walk ends in the west no photograph shows.

const freeze = rows => Object.freeze(rows.map(Object.freeze));

/** The asphalt from its southern to its northern edge; both come back to the game's road at the ends. */
export const ASPHALT = Object.freeze({
  south: freeze([[-9.9, 4.74], [-2.7, 5.25], [0, 5.7], [64, 5.7], [66, 5.4]]),
  north: freeze([[-9.9, 8.25], [-4, 8.7], [3, 9], [64, 8.95], [66, 8.82]])
});
/** The two openings to the drive before 5호관, at the edge of the avenue. */
export const OPENINGS = freeze([[11.9, 18.4], [43.88, 48.28]]);
/** Humps across the avenue, and the people's crossing. */
export const HUMPS = Object.freeze([3.2, 9.7, 20.5, 51.4, 60.6]), CROSSING = 47;

/** Hedges in a bed of soil along the northern edge, with planes in them. */
export const HEDGE = Object.freeze({ near: 9.15, far: 10, parts: freeze([[2.4, 11.4], [18.9, 43.1], [50.1, 70.4]]) });
/** Where the planes stand: in the hedge, and in square stone frames on the upper edge of the stand, `out` 5.12; the seventh frame is empty. */
export const PLANES = Object.freeze([2.7, 5.6, 8.5, 11.2, 19.2, 22.2, 25.3, 28.7, 32.1, 35.5, 38.8, 42.2, 50.6, 53.4, 56.4, 59.4, 62.6, 65.8, 69]), FRAMES = Object.freeze({ out: 5.12, empty: 6, at: Object.freeze(Array.from({ length: 19 }, (_, k) => 2.1 + k * 3.3)) });
/** The brick walk behind them; its western end lies farther from the road. */
export const WALK = Object.freeze({ near: 10.05, far: 11.45, parts: freeze([[1.3, 12.3], [18.1, 43.3], [49.7, 70.7]]), west: Object.freeze({ to: -6.2, off: .9 }) });
/** Benches between hedge and walk, and tables with benches in the park. */
export const BENCHES = Object.freeze([4.6, 7.7, 10.4, 20.4, 23.1, 25.7, 28.6, 31.5, 34.4, 37.3, 40.2, 51.6, 54.4, 57.1, 59.8, 62.4, 65.1, 67.8]), TABLES = freeze([[3.7, 12.9], [9.9, 12.6], [22.3, 12.7], [25.5, 13], [54.2, 12.6]]);
/** A round paved place in the park with a path to the walk. */
export const ROUND = Object.freeze({ at: Object.freeze([30.8, 14]), radius: 1.55 });

/** The drive down to the car park, along its middle, and how wide it is. */
export const LOT_DRIVE = freeze([[-4.2, 6.35], [-6.95, 2.65], [-10.6, -4.3], [-12.6, -8.1]].map(place => standAt(...place))), LOT_DRIVE_WIDTH = 3.1;
/** Bays for cars beside the avenue, west of that drive: along it, and from its edge outwards. */
export const BAYS = Object.freeze({ from: -18.3, to: -10.5, near: 4.74, far: 2.34 });
/** The open map has a lane where that drive lies; its points move there. */
const LOT_MOVES = [[[-87, 88.2], LOT_DRIVE[1]], [[-96.2, 87], standAt(-11.3, -4.9)]];
export const lotWay = points => points.map(([x, z]) => LOT_MOVES.find(([[a, b]]) => Math.hypot(a - x, b - z) < .3)?.[1] ?? [x, z]);
