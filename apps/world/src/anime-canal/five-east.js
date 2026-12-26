import { wallFrom } from './building-shapes.js';
import { between, facetted, mix } from './library-frame.js';

// The strip between the eastern wing of 5호관 and 60주년기념관, read from an aerial
// photograph whose camera was solved, a second one of 2025 and two pictures of the
// campus guide. In the southern corner a paved yard lies level with the doors of 5호관,
// with stairs down to the cars. North of it a narrow lawn runs along the foot of the wing,
// half a storey below the way: a hedge stands on the edge between them, and a side door
// is reached over a landing. Beside the way there are five shelters of dark steel and
// brown slats. The way itself is as high as the foot of 60주년기념관 and climbs with it.
//
// `u` runs north along the wing from its southern corner, `v` out towards 60주년기념관.
// Heights count from the lawns beside the canal. One unit is about two metres.
//
// The southern half was measured. How far the shelters, trees and lamps of the northern half
// lie from the wing is known to about two units, the heights to about half of one.

const X = 16.6, Z = 65;
/** The wing as a wall that is seen from the way. */
export const EAST_LINE = wallFrom({ x: X, z: Z }, { x: 31.1, z: 91.8 });
/** A place of this frame as [x, z], and a place of the campus as [u, v]. */
export const eastAt = (u, v) => { const { x, z } = EAST_LINE.at(u, v); return [x, z]; };
export function eastOf(x, z) {
  const { along, out } = EAST_LINE, dx = x - X, dz = z - Z;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}

const freeze = rows => Object.freeze(rows.map(Object.freeze));
/** The end of the wing, and how far away the wall of 60주년기념관 stands. */
export const WING = 57.2, farWall = u => between([[4.8, 12.06], [33.5, 13.4], [67.2, 13.2]], u);

/** The floor of 5호관, the yard in the corner, the landing before the side door. */
export const FIVE_FLOOR = 3.4, YARD_LEVEL = 3.42, LANDING = Object.freeze({ us: Object.freeze([30.65, 33.95]), out: 2.2, level: 4.25 });
/** Pale slabs, the paving beside them, and the low roof with its green coat. */
export const SLABS = freeze([[-4.9, -.1], [3.7, -.1], [3.8, 3.5], [7.9, 6.15], [-1, 5.35], [-4.9, 5.35]]), PAVED = freeze([[3.7, -.1], [8.78, -.1], [8.78, 6.15], [7.9, 6.15], [3.8, 3.5]]), LOW_ROOF = freeze([[-4.9, -3.2], [-.1, -3.2], [-.1, -.1], [-4.9, -.1]]);
/** Broad stairs from the slabs down to the cars: the corners at their head and at their foot. */
export const STAIRS = freeze([[-4.9, 2.2], [-4.9, 5.35], [-8.1, 5.9], [-8.1, 2.9]]);
/** The bed before the slabs, and the bicycles in front of it. */
export const YARD_BED = freeze([[-4.9, 5.55], [-1.1, 5.55], [-1.1, 6.05], [-4.9, 6.05]]), BIKES = Object.freeze({ from: -5.4, to: -1.4, v: 6.25 });
/** Where the hedge runs, from the landing to the end of the wing, and as low shrubs before it. */
export const HEDGE = Object.freeze({ v: 2.35, us: Object.freeze([34.6, 56.4]), low: Object.freeze([9.8, 30]) });
/** Shelters: from, to along the way and out from the wing; the first one is a small one of lattice. */
export const SHELTERS = freeze([[13.9, 15.3, 3.8, 5.5], [17.5, 20.6, 4.2, 5.9], [38.1, 41.9, 3.8, 5.7], [43.5, 47.3, 3.8, 5.7], [50.6, 54.4, 3.9, 5.8]]), SHELTER_HIGH = 1.42;
/** Where the slabs of the way begin beside the shelters, and where they end at the asphalt of the junction. */
export const WAY_FROM = 6.1, WAY_SOUTH = 12;

// ----------------------------------------------------------------- heights --

const WAY = [[-12, 2.6], [-8, 2.9], [-5, 3.1], [0, 3.4], [4, 3.65], [9, 3.85], [20, 4.05], [32, 4.35], [45, 4.85], [57, 5.45], [67, 5.85]], LAWN = [[9, 3], [46, 3.05], [57.2, 3.35]];
/** How high the way lies. */
export const wayHeight = u => between(WAY, u);
/** The hills at a place of this frame, and whether the ground is level there; null where other things decide. */
export function eastGround(u, v) {
  const far = farWall(u) + 3;                                       // some way into the house, whose front stands back behind its foot
  if (u > .4 && u < 8.6 && v > 12 && v < 27) return [mix(wayHeight(3), 5.3, (v - 12) / 15), 0];
  if (u < -12 || u > 67 || v < -3.4 || v > far) return null;
  if (u < 8.95 && v < 5.7) return u > -5 ? [YARD_LEVEL, 1] : u > -8.3 && v > 2 ? [mix(2.75, YARD_LEVEL, Math.max(0, (u + 8.1) / 3.2)), 0] : null;
  if (u < 0 ? v < 6.2 || v > 11.4 : u > WING && v < 5.5) return null;
  const { us: [from, to], level } = LANDING;
  if (v < 2.1 && v > -1.9 && u > from + .2 && u < to - .2) return [level, 1];       // some way into the house, so that it is level up to the door
  if (v < -.7) return null;
  return [mix(between(LAWN, u), wayHeight(u), u < 8.95 ? 1 : Math.min(1, Math.max(0, (v - .95) / 1.1))), 0];
}
// Around the landing the hills fall away on three sides within a step. They are planned to
// the point there, so that people stand on its slab and not beside it.
export const atLanding = (x, z) => { const [u, v] = eastOf(x, z); return u > LANDING.us[0] - 2 && u < LANDING.us[1] + 2 && v > -2.6 && v < LANDING.out + 1.4; };
const hills = (x, z) => eastGround(...eastOf(x, z))?.[0] ?? FIVE_FLOOR;
/** The height of the hills at a point close to the landing, and null everywhere else; the same hills as they are drawn. */
export const landingLift = (x, z) => atLanding(x, z) ? hills(x, z) : null, landingGround = facetted(hills);
/** How far the slab of the landing lies above its level: above the lawn as well, which is laid under it. */
export const LANDING_SLAB = .05;
/** People stand on that slab: how high above the flat ground plan of the game, or null anywhere else. */
export function landingWalk(x, z) {
  const [u, v] = eastOf(x, z), { us: [from, to], out, level } = LANDING;
  return u > from && u < to && v > 0 && v < out ? level + LANDING_SLAB - landingGround(x, z) : null;
}

// ------------------------------------------------------ what nobody walks through --

/** The white wall between the yard and the lawn, that of the landing on either side, and the walls beside the stairs: [from, to], half as thick as `half`, with the height of their top. */
export const WALLS = freeze([
  { line: [[8.88, -.1], [8.88, 5]], half: .13, top: 4.15 }, { line: [[33.95, 0], [33.95, 2.25]], half: .09, top: 4.55 }, { line: [[30.65, 0], [30.65, 1.6], [30.2, 2.25], [29.3, 2.7]], half: .09, top: 4.55 },
  { line: [[-4.95, 5.45], [-1, 5.45]], half: .1, top: 3.72 }, { line: [[-4.95, -3.3], [-4.95, 2.1]], half: .1, top: 3.55 }, { line: [[57.35, 0], [57.35, 2.2]], half: .1, top: 4.1 }
]);
const strip = ([a, b], half) => { const f = wallFrom(...[a, b].map(p => EAST_LINE.at(...p))), L = f.length; return [f.at(-half, half), f.at(L + half, half), f.at(L + half, -half), f.at(-half, -half)]; };
/** These walls, and the slats and benches of the shelters, as the obstacles the game knows. */
export function eastSolids() {
  const walls = WALLS.flatMap(({ line, half }, k) => line.slice(1).map((b, i) => ({ id: `five_east_wall_${k}_${i}`, polygon: strip([line[i], b], half), minY: 0, maxY: .75 })));
  const box = ([u0, u1, v0, v1]) => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(p => EAST_LINE.at(...p));
  return [...walls, ...SHELTERS.map(([u0, u1, v0], k) => ({ id: `five_east_shelter_${k}`, polygon: box([u0, u1, v0, v0 + .62]), minY: 0, maxY: SHELTER_HIGH }))];
}
