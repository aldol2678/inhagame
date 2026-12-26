import { campusReliefHeight } from '../campus-relief.js';
import { wallFrom } from './building-shapes.js';
import { between, facetted, mix } from './library-frame.js';
import { within } from './real-map.js';

// The square of 하이테크센터 and the court below it, read from an aerial photograph of
// 2026 whose camera was solved, and compared with a second one. Large slabs lie level
// with the doors of the tower. A drive comes in from the west; in the south a wall
// with a pale parapet carries the edge, and under it a lower floor opens to a path.
// At its foot lies a court that is marked like the runway of an airport, with roofs
// over its benches. Between the two a bank with trees falls to the west.
//
// `u` runs to the right of one who looks at the wall from the court, `v` out towards
// that one, south by west; the south-western corner of the tower is the origin. Heights
// count from the lawns beside the canal. One unit is about two metres.
//
// The tower of the game stands up to three units beside the real one and is turned by five
// degrees; everything keeps its distance from it. The wing of 학생회관 reaches three units
// farther north in the game than it does, so the last strip of the court is narrower, and
// one roof stands two units farther east, because the walk of the game passes there. This
// module gives the hills (techLift, baked by scripts/bake-anime-lift.mjs) and how high
// people walk above them.

const [OX, OZ] = [178.9, 52.9];
/** The frame in the form of a wall that is seen from the court. */
export const TECH_LINE = wallFrom({ x: OX, z: OZ }, { x: OX + .8882, z: OZ - .4596 });
export const techAt = (u, v) => TECH_LINE.at(u, v);
export function techOf(x, z) {
  const { along, out } = TECH_LINE, dx = x - OX, dz = z - OZ;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}
/** Points of this frame as [x, z] pairs. */
export const techRing = points => points.map(([u, v]) => { const { x, z } = techAt(u, v); return [x, z]; });

/** The floor of the square, as high as that of the house; that of the lower doors, and the court. */
export const FLOOR = 7.1, LOWER = 4.9, COURT = 4.2;
const freeze = rows => Object.freeze(rows.map(Object.freeze));
/** The front of the wing in this frame. */
export const wingFront = u => -16.1 - .0499 * u;
/** The slabs with the strips along the wing, the wall and the narrow side of the tower. */
export const DECK = freeze([[-10.5, 3], [3.4, 3], [4.4, 2.2], [4.4, .47], [0, 0], [0, -16.1], [-15.3, -15.34], [-15.3, -6.3], [-12.4, -1.4], [-11.6, .5]]);
/** Ground of the same height west of them: the end of the drive, a bed with trees and the lawn before the wing. */
export const TERRACE = freeze([[-15.3, -15.34], [-24.2, -14.89], [-24.2, -8.7], [-19, -5.8], [-18.3, -2.8], [-12.4, -1.4], [-15.3, -6.3]]);
export const BED = freeze([[-17.9, -3.05], [-12.85, -1.75], [-15.35, -6], [-18.5, -5.75]]);
/** The drive from the lane to the slabs. */
export const DRIVE = freeze([[-15.3, -12.9], [-15.3, -6.3], [-18.7, -6.05], [-21, -7.2], [-24.2, -8.6], [-27.7, -8.9], [-27.7, -12.2], [-23.9, -12.4]]);
/** The wall with its parapet, from the bed to the narrow side of the tower. */
export const PARAPET = freeze([[-12.4, -1.4], [-11.6, .5], [-10.5, 3], [3.4, 3], [4.4, 2.2], [4.4, .62]]), PARAPET_TOP = FLOOR + .45;
/** The lane that leads down from the drive to the walk along 인경호, as [x, z] of the campus; it ends at the border of that walk. */
export const TECH_LANE = freeze([[158.6, 75.3], [147.3, 51.1], [146.2, 48.6]]), TECH_LANE_WIDTH = 2.8;

/** The court: where it begins, its strip of brick, and its dark paving. */
export const COURT_RING = freeze([[-22.5, 5.2], [-4.4, 5.2], [-4.4, 13], [-23.9, 13], [-23.9, 7.2]]), BRICK_TO = 7.2, DARK_TO = 10.3;
/** Roofs on posts over benches: flat ones on the strip of brick, arched ones on the other side. */
export const ROOFS = freeze([{ us: [-19.1, -17], vs: [5.7, 6.95] }, { us: [-16.6, -11.7], vs: [5.7, 6.95] }, { us: [-9.3, -5.5], vs: [5.7, 6.95] }, { us: [-13.3, -10.7], vs: [11, 12.6], arched: true }, { us: [-18, -16.5], vs: [11, 12.9], arched: true }]);
export const COURT_BED = freeze([[-20.6, 9.7], [-18.6, 9.6], [-18.5, 12.6], [-20.4, 12.8]]), ROUND_BED = Object.freeze({ u: -14.1, v: 10.9, radius: .62 });
/** The path from the lower doors to the south, its left and its right side. */
export const LOWER_PATH = Object.freeze({ left: freeze([[.7, 3.15], [-.2, 5], [-.4, 7.1], [-1.6, 9.7], [-2.7, 13.4]]), right: freeze([[4.4, 3.15], [3.7, 5.2], [1.9, 7.3], [.4, 9.9], [-.8, 13.6]]) });
/** Brown tubs with small firs and benches in turn: along the wall, and along the wing. */
export const TUBS = freeze([[-9.1, 1.15], [-6.1, 1.15], [-3.4, 1.15], [-8.6, -13.35], [-5.6, -13.35], [-2.7, -13.35]]), BENCHES = freeze([[-7.6, 1.15], [-4.7, 1.15], [-.3, 1.5], [-7.1, -13.35], [-4.1, -13.35]]);
/** The flagpole at the corner of the tower, and a white stone figure on the lawn. */
export const FLAGPOLE = Object.freeze({ u: 1, v: .55, high: 5.3 }), FIGURE = Object.freeze({ u: -15.7, v: -13.5 });

// ----------------------------------------------------------------- the hills --

/** Where the ground at the foot of the wall lies; at the western end it reaches the floor of the square. */
const foot = u => between([[-10.5, 5.6], [-7.5, 5.2], [0, 4.95], [4.4, LOWER]], u);
/** The upper edge of the bank in the west, with its height. */
const BROW = [[-10.5, 3, 5.6], [-11.6, .5, 6.6], [-12.4, -1.4, 7], [-18.3, -2.8, 7.08], [-19, -5.8, 7.06], [-24, -8.7, 7.02], [-27.8, -8.8, 7]];
/** How high the lane lies, and its near side. */
const lane = v => between([[-10.5, 7], [7.4, 4.75], [15, 4.15], [21.7, 3.6]], v), LANE_SIDE = -26.1;
/** The bank: between its brow, the court and the lane, each counting the more the nearer it is, so that it is round above and below. On the side of the slabs it is as high as its brow. */
function bank(u, v) {
  let far = Infinity, high = 0;
  for (let i = 1; i < BROW.length; i++) {
    const [a, b, low] = BROW[i - 1], [c, d, top] = BROW[i], du = c - a, dv = d - b, t = Math.min(1, Math.max(0, ((u - a) * du + (v - b) * dv) / (du * du + dv * dv))), away = Math.hypot(u - a - du * t, v - b - dv * t);
    if (away < far) { far = away; high = mix(low, top, t); }
  }
  if (within([u, v], DECK)) return high;
  const [[west, north]] = COURT_RING, shares = [[high, far], [COURT, Math.hypot(Math.max(0, west - u), Math.max(0, north - v))], [lane(v), Math.max(0, u - LANE_SIDE)]].map(([height, away]) => [height, Math.max(away, 1e-3) ** -2]);
  return shares.reduce((sum, [height, share]) => sum + height * share, 0) / shares.reduce((sum, [, share]) => sum + share, 0);
}
/** The ground outside. Its slope goes on for a step behind the wall, so that its line along the wall is even. */
function around(u, v) {
  if (within([u, v], COURT_RING)) return COURT;
  if (u < BROW[0][0]) return bank(u, v);
  const level = between([[COURT_RING[1][0] + 1.5, COURT], [-.6, LOWER]], u);
  return Math.min(FLOOR, mix(foot(u), level, 1 - Math.max(0, 1 - (v - 3) / 2.2) ** 2));
}
const inHouse = (u, v) => v < wingFront(u) || (u > 0 && v < .108 * u);
/** Places around a point, a little farther than the drawn hills carry its height. */
const NEAR = [.75, 1.45].flatMap(far => Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6) * far, Math.sin(k * Math.PI / 6) * far]));
/** The ground one sees. Under the slabs it is as high as the floor, and at its open edge as low as the ground beside it. */
function surface(u, v) {
  if (within([u, v], TERRACE)) return mix(7, FLOOR, Math.min(1, (u + 24.2) / 8.9));
  if (inHouse(u, v)) return u > 0 && v > -1.6 ? LOWER : FLOOR;
  if (!within([u, v], DECK)) return around(u, v);
  return NEAR.some(([du, dv]) => { const p = [u + du, v + dv]; return !inHouse(...p) && !within(p, DECK) && !within(p, TERRACE); }) ? around(u, v) : FLOOR;
}
const LAID = freeze([[-24.2, 2.6], [-25.4, 4], [-25.4, 13], [-4.4, 13], [-1.5, 10.5], [6, 9], [6, -1.6], [1.6, -1.6], [1.6, -17.7], [-24.2, -16.4]]);
const farOff = (x, z) => x < 150 || x > 188 || z < 38 || z > 80;
export const atTech = (x, z) => !farOff(x, z) && within(techOf(x, z), LAID);
/** The hills under that ground. The game has a low hump of its own here, which lies on top of them: the court and the square are flat, so it is taken off. */
const hills = (x, z) => surface(...techOf(x, z)) - campusReliefHeight(x, z);
/** The height of the hills at a place of the campus, or null where other things decide. */
export const techLift = (x, z) => atTech(x, z) ? hills(x, z) : null;
/** The hills as they are drawn. */
export const techGround = facetted(hills);

// ------------------------------------------------------- where people walk --

/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export const techWalk = (x, z) => !farOff(x, z) && within(techOf(x, z), DECK) ? Math.max(0, FLOOR - techGround(x, z)) : null;

// ------------------------------------------------------ what nobody walks through --

const box = ([u0, u1], [v0, v1]) => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], around2 = ([u, v], half, deep) => box([u - half, u + half], [v - deep, v + deep]);
/** Half the length and half the depth of a tub and of a bench. */
export const TUB = Object.freeze([.34, .26]), BENCH = Object.freeze([.55, .24]);
const round = ({ u, v, radius }) => Array.from({ length: 8 }, (_, k) => [u + Math.cos((k + .5) * Math.PI / 4) * radius, v + Math.sin((k + .5) * Math.PI / 4) * radius]);
/** The wall, the tubs and benches, the figure, the roofs of the court and its round bed as the obstacles the game knows. */
export function techSolids() {
  const solid = (id, ring, top, low = null) => { const outline = ring.map(([u, v]) => techAt(u, v)); return { id: `tech_square_${id}`, polygon: outline, minY: low === null ? 0 : Math.max(0, low), maxY: Math.max(...outline.map(({ x, z }) => top - techGround(x, z))) }; };
  const half = .17, walls = PARAPET.slice(1).map((b, k) => {
    const a = PARAPET[k], long = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / long * half, dv = (b[1] - a[1]) / long * half;
    return solid(`wall_${k}`, [[a[0] - du + dv, a[1] - dv - du], [b[0] + du + dv, b[1] + dv - du], [b[0] + du - dv, b[1] + dv + du], [a[0] - du - dv, a[1] - dv + du]], PARAPET_TOP);
  });
  return [
    ...walls,
    ...TUBS.map((place, k) => solid(`tub_${k}`, around2(place, ...TUB), FLOOR + .5)), ...BENCHES.map((place, k) => solid(`bench_${k}`, around2(place, ...BENCH), FLOOR + .3)),
    solid('figure', around2([FIGURE.u, FIGURE.v], .3, .3), FLOOR + 1.1), solid('pole', around2([FLAGPOLE.u, FLAGPOLE.v], .1, .1), FLOOR + FLAGPOLE.high),
    ...ROOFS.map(({ us, vs }, k) => solid(`roof_${k}`, box(us, vs), COURT + 1.8)), solid('round_bed', round(ROUND_BED), COURT + 1.6)
  ];
}
