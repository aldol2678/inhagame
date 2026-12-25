import { FACILITIES } from '../campus-facilities.js';

// 5호관 and the lane before it, read off six aerial photographs of 2026 that were laid
// flat on the plan. Everything lies in the frame of its street front: `u` runs along
// the front to the south-east, `v` into the house, so what stands before it has a
// negative v. In the photographs the whole group, the café beside it included, lies
// about five metres farther from the avenue than in the open map; the game's house
// stays where it is, and the lane keeps its distance to the house.

const own = FACILITIES.find(({ id }) => id === 'bldg_05').rings, [O, E] = [own[0][6], own[0][8]], LONG = Math.hypot(E.x - O.x, E.z - O.z), A = [(E.x - O.x) / LONG, (E.z - O.z) / LONG];
/** A place in this frame as [x, z] of the campus, and the way back. */
export const fiveAt = (u, v) => [O.x + A[0] * u - A[1] * v, O.z + A[1] * u + A[0] * v];
export const fiveOf = (x, z) => [(x - O.x) * A[0] + (z - O.z) * A[1], (z - O.z) * A[0] - (x - O.x) * A[1]];
const at = (u, v) => { const [x, z] = fiveAt(u, v); return Object.freeze({ x, z }); };

/**
 * The outline of the house with its inner court. The open map gives the court ten
 * units less towards the street and five less towards the east than it has, and it
 * leaves out the stair tower at the south-eastern corner, where it has a niche.
 */
export const FIVE_RINGS = Object.freeze([
  Object.freeze([...own[0].slice(0, 9), at(43.75, 4.7), at(47.35, 4.7), ...own[0].slice(14)]),
  Object.freeze([own[1][0], at(36, 55.1), at(36, 11), at(-19.3, 11)])
]);
/** How high the roofs stand above the floor of the house. */
export const FIVE_HIGH = 10;
/** The middle of the clock tower and of the entrance below it. */
export const FIVE_MIDDLE = 22.17;
/** The white slab over the entrance stands on four posts; the one over the niche beside the street front has none. */
export const CANOPY = Object.freeze({ under: 2.55, top: 3.02 }), POST = .16;
export const FIVE_POSTS = Object.freeze([[-2.1, -3.92], [1.7, -3.92], [-3.8, -2.05], [3.6, -2.05]].map(([u, v]) => Object.freeze([FIVE_MIDDLE + u, v])));
/** The low house in the court, behind the wing that looks at the street: [from, to] along the front and into the house. */
export const FIVE_ANNEX = Object.freeze({ us: Object.freeze([14, 24]), vs: Object.freeze([11, 18]), high: 5.2 });
/** The floor of the niche, as high as the house, and the five steps down to the lane: [from, to] along the front and the depths of the first and the last edge. */
export const NICHE = Object.freeze({ us: Object.freeze([-7.6, -1.7]), top: -1.6, foot: -2.5 });
/** Beds before the walls, each behind a low white wall: [from, to] along the front, [front, back]. */
export const FIVE_BEDS = Object.freeze({ west: [[-33.3, -9.2], [-2.3, -.4]], hedge: [[-2.4, 6.3], [-1.55, -.1]], east: [[36, 44], [-1.1, -.1]] });

/** Bicycles for hire in rows before the low walls: [from, to] along the front, where their front wheels stand, colour. */
export const FIVE_BIKES = Object.freeze([[-32.9, -31.2, -2.66, '#4a86c8'], [.1, 2.3, -1.94, '#7a72b8'], [2.6, 4.9, -1.94, '#e2b13a'], [5.4, 6.7, -1.94, '#8b8279']].map(Object.freeze));

/** The far kerb of the lane, and the places of the game's own lane with those it has here: beside the bays instead of across them. */
export const LANE_KERB = -5.9;
export const FIVE_MOVES = Object.freeze([
  [[-60.91, 96.95], fiveAt(-35.6, -5.55)], [[-37.47, 84.43], fiveAt(-10.2, -5.5)], [[-27.29, 78.99], fiveAt(2, -4.55)], [[-8.33, 68.87], fiveAt(22.2, -5)], [[11.79, 59.17], fiveAt(46.4, -4.6)]
].map(Object.freeze));
/** A line of the game or of the open map, [x, z] each, as it really runs through the lane; every other line is left as it is. */
export const fiveWay = line => line.map(p => FIVE_MOVES.find(([[x, z]]) => Math.hypot(p[0] - x, p[1] - z) < .3)?.[1] ?? p);

const upright = (id, [u0, u1], [v0, v1], maxY) => ({ id, polygon: [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], minY: 0, maxY });
/** What nobody walks through there. The house itself is on the list of placed-houses.js. */
export const fiveSolids = () => [
  ...FIVE_POSTS.map(([u, v], k) => upright(`five_post_${k}`, [u - POST, u + POST], [v - POST, v + POST], CANOPY.top)),
  upright('five_annex', FIVE_ANNEX.us, FIVE_ANNEX.vs, FIVE_ANNEX.high)
];
