import { BED, frontAt, frontGround, PODIUM, PODIUM_END, podiumEdge, stripEdge, WAY } from './library-front.js';

// The garden south of 정석학술정보관 as it really lies, measured in two aerial
// photographs whose cameras were solved: a pale plinth with twelve drops of mirror
// steel, two rings of low stone walls, a square court with benches, slab paths in
// the lawn, and the yard at the end of the basement. Where the open map has the
// house, its basement stands `PODIUM` further out than in reality and two degrees
// askew, and the garden moves along with it. Everything here is in the frame of
// library-front.js; the measured places are written down as they are, and `measured`
// carries them from the real corner of the basement to the one that is drawn.

const freeze = list => Object.freeze(list.map(Object.freeze));
const ASKEW = .0344, CORNER = [-.13, .41];
/** Measured places as they are drawn. */
export const measured = points => freeze(points.map(([u, v]) => { const a = u - CORNER[0], b = v - CORNER[1]; return [a + b * ASKEW - PODIUM, b - a * ASKEW + .05]; }));
const box = ([u0, u1], [v0, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/** Points on a circle in the frame, angles in degrees from the direction of the house towards the road. */
export const turn = ([u, v], radius, from, to, steps) => Array.from({ length: steps + 1 }, (_, k) => { const a = (from + (to - from) * k / steps) * Math.PI / 180; return [u + Math.cos(a) * radius, v + Math.sin(a) * radius]; });

// ---------------------------------------------------------------- on the lawn --

/** Grey paving at the foot of the basement, with a dark mat before the first door. */
export const FOOTWAY = measured([[.3, -21.6], [-.84, -21.6], [-.84, -20.88], [-1.07, -19.46], [-.97, -17.91], [-1.28, -17.15], [-1.51, -15.76], [-1.63, -14.53], [-2.02, -13.73], [-2.16, -12.03], [-1.96, -8.56], [-1.62, -6.94], [-1.12, -4.99], [-1.11, -2.31], [-1.05, .42], [-.1, .42]]);
export const MAT = measured([[.18, -19.8], [-.9, -19.8], [-.95, -18.2], [.16, -18.2]]);
/** Paths of pale slabs: the long one from the footway past the court towards the row of cherry trees, and a short one to the plinth. */
export const SLAB_PATHS = Object.freeze([
  measured([[-1.1, -20.21], [-7.73, -20.71], [-8.43, -20.96], [-8.9, -20.39], [-10.08, -19.62], [-10.98, -19.13], [-11.47, -18.31], [-11.82, -17.55], [-14.8, -15.29], [-15.09, -13.82], [-15.4, -12.7], [-16.1, -11.5],
    [-15.85, -10.55], [-14.84, -11.03], [-14.41, -11.62], [-14.43, -12.9], [-13.91, -14.03], [-13.83, -15], [-13.74, -15.94], [-12.6, -16.47], [-10.77, -17.1], [-9.86, -17.6], [-9.31, -18.41], [-9.18, -19.23], [-8.45, -19.8], [-7.96, -19.9], [-6.61, -19.6], [-4.21, -19.03], [-1.16, -18.48]]),
  measured([[-2, -11.25], [-5.75, -11.6], [-5.6, -10.5], [-2, -10.05]])
]);
/** The square court: its field of slabs, and the low stone frame around a patch of turf. */
export const COURT = measured([[-12.5, -16.2], [-12.51, -17.97], [-12.59, -18.89], [-13.96, -18.95], [-15.36, -18.57], [-15.42, -17.51], [-15.27, -15.6]]);
export const FRAME = Object.freeze({ outer: measured(box([-14.89, -13.12], [-18.42, -16.84])), inner: measured(box([-14.5, -13.5], [-18.03, -17.23])), high: .25 });
/** Long stone benches around it, and one more where the path ends. */
export const BENCHES = Object.freeze([box([-13.88, -12.53], [-16.2, -15.87]), box([-12.55, -12.23], [-19.11, -17.8]), box([-15.73, -15.4], [-17.2, -16.06]), [[-15.49, -18.93], [-15.46, -19.27], [-14.13, -19.26], [-14.13, -18.95]], box([-16.71, -15.33], [-12.27, -11.94])].map(measured));
export const BENCH_HIGH = .22;
/** A stele with a slanted plate. */
export const STELE = Object.freeze({ at: measured([[-13.64, -15.25]])[0], half: .16, high: .52 });

/** The plinth of the drops: a pale plate with rounded corners. Its top is level, the lawn falls away beside it. */
export const PLINTH = Object.freeze({ top: .84, ring: measured([[-7.39, -16.2], [-7.08, -14.29], [-5.96, -12.89], [-5.49, -12.12], [-5.95, -10.81], [-6.81, -9.36], [-7.4, -8.98], [-8.71, -8.55], [-11.12, -7.89], [-12.23, -7.75], [-12.68, -7.95], [-12.86, -8.45], [-13.01, -12.21], [-12.8, -13.18], [-12.4, -13.82]]) });
/** Twelve drops of steel, as tall as a three-storey house, leaning towards the road, and a shallow bowl among them. */
export const DROPS = Object.freeze({
  high: 5.42, lean: .249, radius: .39,
  at: measured([[-10.96, -12.68], [-9.31, -13.61], [-11.55, -10.81], [-10.34, -11.53], [-9.27, -12.3], [-7.61, -12.83], [-10.09, -10.51], [-8.17, -11.73], [-10.45, -9.33], [-8.7, -10.44], [-7.21, -10.92], [-8.57, -9.3]])
});
export const BOWL = Object.freeze({ at: measured([[-9.2, -11.1]])[0], radius: .5, high: .3 });

/** Two rings of low walls: one around plain turf, one around a floor of slabs and dark pebbles. Arcs from and to, in degrees. */
export const RINGS = freeze([
  { middle: measured([[-5.1, -4.2]])[0], radius: 3, arcs: [[-7.8, 122.8], [163.6, 310.9]], high: .24, half: .15 },
  { middle: measured([[-14.6, -4.62]])[0], radius: 2.25, arcs: [[28, 96], [147, 215], [271, 331]], high: .24, half: .16 }
]);
/** On the floor of the lower ring: fans of pale slabs before its walls, dark pebbles in two of the gaps. */
export const FANS = Object.freeze({ slabs: RINGS[1].arcs, pebbles: freeze([[96, 147], [215, 271]]) });
/** Flat stones in the turf: from the short path around the upper ring to the stepped way, with a branch to the lower ring. */
export const STONES = Object.freeze([
  measured([[-2.44, -9.35], [-4.27, -8.08], [-7.1, -6.49], [-8.54, -4.86], [-9.52, -2.99], [-10.27, -1.23], [-10.75, .1]]),
  measured([[-9.29, -5.6], [-10.67, -4.92], [-12.26, -4.13]])
]);

// ------------------------------------------------------ beside the stepped way --

/** The paved field between the beds and the red strip, a low bed with one tree in it, a small lot, and a path of blocks over the last corner of lawn. */
export const FIELD = freeze([[-22.6, WAY.to - .02], [BED.middle - .04, WAY.to - .02], [BED.middle - .04, BED.inner - .08], [BED.south - .06, BED.inner - .08], [BED.south - .06, 6.95], [-17.3, 7.1], [-18.6, 6.6], [-21, 4.6]]);
export const LOW_BED = Object.freeze({ ring: freeze([[-17.2, 4.05], [-20.35, 4.3], [-20.15, 5.75], [-17.3, 6.05]]), high: .42, half: .14 });
export const SMALL_LOT = freeze([[-15.5, 7.15], [-18.35, 7.2], [-18.55, stripEdge(-18.55) + .04], [-15.5, stripEdge(-15.5) + .04]]);
export const BLOCK_PATH = freeze([[-18.4, 7.15], [-18.75, 7.75], [-22.75, 5.2], [-23.95, 5.2], [-23.95, 4.35], [-22.4, 4.4]]);

// ------------------------------------------------------------------- the yard --

/** Asphalt between the end of the basement and the road to the stadium, an island in its mouth, and a few places for cars. */
export const YARD = freeze([[4.8, -21.1], [podiumEdge(PODIUM_END), PODIUM_END - .02], ...measured([[-.24, -21.6], [-.24, -22.2], [-1.22, -22.04], [-2.55, -22.6], [-3.68, -23.43], [-4.35, -24.04], [-5.5, -25.7], [-6.2, -26.9], [-6.8, -28.6]]), [-12.4, -31.3], [6.9, -31.3], [6.9, -25.5], [4.75, -25.45]]);
export const ISLAND = freeze([[-2.6, -30.6], [-5.3, -30.4], [-5.5, -28.3], [-4.8, -26.9], [-3.6, -26], [-.2, -26], [-1.4, -28.4]]);
export const YARD_BAYS = Object.freeze({ from: [6.7, -27.3], to: [.7, -27.3], deep: 2.6, pitch: 1.5, lean: 1.1 });

// ---------------------------------------------------- what nobody walks through --

const outline = points => points.map(([u, v]) => frontAt(u, v));
/** The stone walls of the rings as pieces of a wall, each [inner and outer corners]. */
export function ringPieces({ middle, radius, half }, [from, to], least = 15) {
  const steps = Math.max(2, Math.round((to - from) / least)), inner = turn(middle, radius - half, from, to, steps), outer = turn(middle, radius + half, from, to, steps);
  return Array.from({ length: steps }, (_, k) => [outer[k], outer[k + 1], inner[k + 1], inner[k]]);
}
/** The low bed's walls, four boards. */
export function lowBedWalls() {
  const { ring, half } = LOW_BED, u = ring.reduce((sum, p) => sum + p[0], 0) / 4, v = ring.reduce((sum, p) => sum + p[1], 0) / 4, inner = ring.map(([a, b]) => [a + Math.sign(u - a) * half * 2, b + Math.sign(v - b) * half * 2]);
  return ring.map((p, k) => [p, ring[(k + 1) % 4], inner[(k + 1) % 4], inner[k]]);
}
const middleOf = ring => [0, 1].map(k => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
/** Everything that stands in the garden, as the obstacles the game knows. Heights count from the ground at its middle. */
export function gardenSolids() {
  const solids = [], put = (id, points, high) => solids.push({ id: `library_garden_look_${id}`, polygon: outline(points), minY: 0, maxY: high });
  const ground = ([u, v]) => { const { x, z } = frontAt(u, v); return frontGround(x, z); };
  put('plinth', PLINTH.ring, PLINTH.top - ground(middleOf(PLINTH.ring)));
  DROPS.at.forEach((p, k) => put(`drop_${k}`, turn(p, .34, 0, 315, 7), DROPS.high));
  put('bowl', turn(BOWL.at, BOWL.radius, 0, 315, 7), PLINTH.top - ground(BOWL.at) + BOWL.high);
  RINGS.forEach((ring, n) => ring.arcs.forEach((arc, i) => ringPieces(ring, arc, 30).forEach((piece, k) => put(`ring_${n}_${i}_${k}`, piece, ring.high))));
  put('frame', FRAME.outer, FRAME.high);
  BENCHES.forEach((ring, k) => put(`bench_${k}`, ring, BENCH_HIGH));
  put('stele', box([STELE.at[0] - STELE.half, STELE.at[0] + STELE.half], [STELE.at[1] - STELE.half, STELE.at[1] + STELE.half]), STELE.high);
  put('low_bed', LOW_BED.ring, LOW_BED.high);
  return solids;
}
