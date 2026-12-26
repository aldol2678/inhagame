import { campusReliefHeight } from '../campus-relief.js';
import { SPORTS_CUT_RING } from '../stadium-stands-layout.js';
import { between, ease, facetted, mix } from './library-frame.js';
import { within } from './real-map.js';
import { courtsOf, inCourts, inStadium, stadiumOf } from './sports-ground.js';

// The north-eastern corner of the stadium, read from an aerial photograph of April
// 2026 whose camera was solved, and compared with one of November. Seventeen rows of
// weathered stone lead from the basketball courts up to the avenue, farther to the east
// than the stand of today's game, and hedges part them in three. West of them a slope
// of the same stone goes on to a line of dark bollards. In the east no wall parts the
// courts from the caged pitches: one pavement goes on to them, with three low steps in
// the south and a gentle rise in the north, and between the two pitches it climbs to the
// road. Heights of the pitches are good to about one unit, places to one and a half.
//
// `a` runs along the foot of the stand from the west, `out` up the steps to the avenue;
// `u` and `v` are those of the stadium (sports-ground.js). Heights count from the floor
// of the courts, which is as high as the lawns beside the canal. The floor of the stadium
// lies .9 under the ground plan of the game, so the hills are .9 high there. This module
// gives the hills (standLift, baked by scripts/bake-anime-lift.mjs), the surface that is
// drawn above them where it is steeper than they can be, and how high people walk.

export const standAt = (a, out) => inCourts(a, -out);
const clamp = t => Math.min(1, Math.max(0, t));
const freeze = rows => Object.freeze(rows.map(Object.freeze));

/** From the first hedge to the last wall; the foot of the first row, seventeen rows, and the kerb of the avenue. */
export const STAND = Object.freeze({ to: 64, foot: 1.1, rows: 17, run: .2412, kerb: 5.7 });
/** Hedges run up the slope between the three parts. */
export const HEDGES = Object.freeze([-.35, 22, 45.5]);
/** The floor of the caged pitches, and how high the hills are under the floor of the stadium. */
export const CAGE = .25, RIM = .9;

/** The avenue along the upper edge, and the road east of the pitches, as the table of the bake has them. */
export const avenueHeight = a => between([[-55.24, 1.55], [-2.29, 1.45], [13.6, 1.55], [46.24, 1.65], [68.07, 1.6], [73.53, 1.6]], a);
export const roadHeight = out => between([[-96.23, .2], [-14.86, .9], [-5.52, 1.2], [7.06, 1.6]], out);
/** The western kerb of that road. */
export const roadEdge = out => between([[-96.23, 58.85], [-14.86, 64.46], [-5.52, 65.1], [7.06, 65.97]], out);

/** The open side of the stadium, where no wall stands any more, as `v` at every `u`; its first corner in the south. */
const EDGE = freeze([[35.65, 0], [74.63, .02], [83.1, .3], [92.07, .6]]), edge = u => between(EDGE, u);
/** From the floor of the courts to that of the pitches, `far` from that side. */
const rise = far => CAGE * ease((far - .2) / 2.4);
export const footHeight = a => rise(a - 39.61);

// ----------------------------------------------------- what is drawn above the hills --

/** The rows of the stand and the walk before them. */
export const ROWS_RING = freeze([[0, 0], [STAND.to, 0], [STAND.to, STAND.kerb], [0, STAND.kerb]]);
const rowsHeight = (a, out) => mix(footHeight(a), avenueHeight(a), clamp((out - STAND.foot + STAND.run / 2) / (STAND.run * STAND.rows)));
/** How high row `k` lies, counted from 1; row 0 is the walk. */
export const rowHeight = (a, k) => mix(footHeight(a), avenueHeight(a), k / STAND.rows);

/** The slope west of it: its foot at the corner of the courts, and its upper edge with the bollards: [a, out, height]. */
export const SLOPE_FOOT = freeze([[0, 0], [-7.15, -7.71]]), SLOPE_TOP = freeze([[0, 5.2, 1.46], [-2.6, 5.2, 1.45], [-5.3, 1.6, 1.2], [-8.9, -5.2, .92]]);
export const SLOPE_RING = freeze([[0, 0], ...SLOPE_TOP.map(([a, out]) => [a, out]), [-7.15, -7.71]]);
/** The nearest place on a line of [a, out, height]: how far, and how high. */
function nearest(line, a, out) {
  let far = Infinity, high = 0;
  for (let i = 1; i < line.length; i++) {
    const [p, q, low = 0] = line[i - 1], [r, s, top = 0] = line[i], da = r - p, dout = s - q, t = clamp(((a - p) * da + (out - q) * dout) / (da * da + dout * dout)), away = Math.hypot(a - p - da * t, out - q - dout * t);
    if (away < far) { far = away; high = mix(low, top, t); }
  }
  return { far, high };
}
export function slopeHeight(a, out) {
  const top = nearest(SLOPE_TOP, a, out), foot = nearest(SLOPE_FOOT, a, out).far;
  return top.high * foot / Math.max(1e-6, foot + top.far);
}

/** The pavement between the courts and the pitches: how far the three low steps lie from the open side, and from where to where along it. */
export const LOW_STEPS = Object.freeze({ at: Object.freeze([.95, 1.2, 1.45]), from: 40, to: 72.6 });
/** Its eastern border, the side of the long pitch. South of the steps it climbs to the rim round the stadium. */
export const PAVED_TO = -2.9, SOUTH_END = EDGE[0][0];
const rim = v => between([[-3.3, .5], [-1.4, RIM]], v);
export function pavedHeight(u, v) {
  const far = edge(u) - v, steps = CAGE * clamp((far - .9) / .6), low = mix(steps, rise(far), ease(u - LOW_STEPS.to));
  return u < LOW_STEPS.from ? mix(rim(v), low, ease((u - SOUTH_END) / (LOW_STEPS.from - SOUTH_END))) : low;
}
/** It ends in the north where the stand begins. */
const inPaved = (u, v, out) => u >= SOUTH_END && v >= PAVED_TO && v <= edge(u) && out <= 0;
export const PAVED_RINGS = freeze([[...EDGE.slice(0, 2), [74.63, PAVED_TO], [SOUTH_END, PAVED_TO]], [EDGE[1], EDGE[3], [92.23, PAVED_TO], [74.63, PAVED_TO]]]);

/** The way between the two pitches: level beside them, then up to the road. */
export const CLIMB = Object.freeze({ us: Object.freeze([77.9, 80.2]), from: -13.75, to: -25.2 });
export const CLIMB_RING = freeze([[77.9, -12.4], [80.2, -12.4], [80.2, CLIMB.to], [77.9, CLIMB.to]]);
const climb = v => clamp((CLIMB.from - v) / (CLIMB.from - CLIMB.to));
export const climbHeight = (u, v) => mix(CAGE, roadHeight(courtsOf(...inStadium(u, v))[1]), climb(v));

/** The bank with shrubs that parts the short pitch and the end of the stand from the road: the side of the pitch and of the stand, and where it begins to climb, as `a` at every `out`. */
export const bankSide = out => out > 0 ? STAND.to : between([[-12.94, 62.22], [-3.35, 62.67]], out);
export const bankFoot = out => between([[-12.94, 62.22], [-3.35, 62.67], [-.4, STAND.to]], out);
export const BANK = Object.freeze({ from: -12.94, to: STAND.kerb });
export function bankSurface(a, out) {
  const foot = bankFoot(out), low = out > 0 ? rowsHeight(STAND.to, out) : CAGE;
  return mix(low, roadHeight(out), ease((a - foot) / (roadEdge(out) - foot)));
}

/** Farther than one square of the hills is wide. */
const CELL = 1.45, PIT = SPORTS_CUT_RING.map(({ x, z }) => courtsOf(x, z));
/** The upper edge of the stand and of the slope, with the height of the road along it. */
const UPPER = freeze([[66, STAND.kerb], [46.24, STAND.kerb], [13.6, STAND.kerb], [0, STAND.kerb]].map(([a, out]) => [a, out, avenueHeight(a)]).concat(SLOPE_TOP));
/** The road beside that edge does not lie on the hills, which are as low as the floor below it right up to the edge. */
function besideEdge(a, out) {
  if (a > UPPER[0][0] || out > STAND.kerb + CELL || (a >= 0 && out < STAND.kerb) || within([a, out], PIT)) return null;
  const { far, high } = nearest(UPPER, a, out), [[p, q], [r, s]] = UPPER.slice(-2);
  return far < CELL && (a - r) * (r - p) + (out - s) * (s - q) < 0 ? high : null;       // not farther down than the slope goes
}

const farOff = (x, z) => x < -101 || x > -14 || z < 4 || z > 103;
/** Everything that is drawn above the hills, as a height above the courts; null where the ground lies on the hills. */
export function standSurface(x, z) {
  if (farOff(x, z)) return null;
  const [a, out] = courtsOf(x, z), [u, v] = stadiumOf(x, z);
  if (out >= 0 && out <= STAND.kerb && a >= 0 && a <= STAND.to) return rowsHeight(a, out);
  if (a < 0 && within([a, out], SLOPE_RING)) return slopeHeight(a, out);
  if (a < 0 || out > STAND.kerb) return besideEdge(a, out);
  if (inPaved(u, v, out)) return pavedHeight(u, v);
  if (u >= CLIMB.us[0] && u <= CLIMB.us[1] && v <= CLIMB_RING[0][1] && v >= CLIMB.to) return climbHeight(u, v);
  return out >= BANK.from && out <= BANK.to && a >= bankSide(out) && a <= roadEdge(out) ? bankSurface(a, out) : null;
}

// ----------------------------------------------------------------- the hills --

const OPEN = SPORTS_CUT_RING.slice(8, 16).map(({ x, z }) => courtsOf(x, z));
/** Where the floor of the stadium is drawn on the hills: inside, and one square around its open side. */
const atFloor = (a, out) => out < CELL && (within([a, out], PIT) || nearest(OPEN, a, out).far < CELL || nearest(SLOPE_FOOT, a, out).far < CELL);
/** The walk beside the avenue is level with it, except where drives leave it. */
export const DRIVES = freeze([[12.2, 19.2], [43.2, 51.2]]), WALK_TO = 12.5;
const besideAvenue = (a, out) => a > -4.5 && out <= (DRIVES.some(([from, to]) => a > from - CELL && a < to + CELL) ? 9.8 : WALK_TO);
/** The height of the hills in this corner. Under the steps and slopes any would do. */
function under(x, z) {
  const [a, out] = courtsOf(x, z), [u, v] = stadiumOf(x, z), avenue = avenueHeight(a);
  if (atFloor(a, out)) return RIM;
  if (a > roadEdge(out) - 1.42 && out < STAND.kerb) return roadHeight(out);
  if (out > STAND.kerb && a > 0) return avenue;
  if (a < 0 && out > -9) return within([a, out], SLOPE_RING) ? RIM : nearest(UPPER, a, out).high;
  if (out > -1.42) return a > 41 && out < CELL ? CAGE : RIM;
  if (u < 38.2) return v > -4.6 ? rim(v) : .5;
  if (v < CLIMB.from && u < 79.1) return mix(CAGE, roadHeight(out), climb(v));
  return v < -23.9 ? roadHeight(out) : CAGE;
}
/** The part of the campus that these hills decide. */
export function atStand(x, z) {
  if (farOff(x, z)) return false;
  const [a, out] = courtsOf(x, z), [u, v] = stadiumOf(x, z);
  if (a > roadEdge(out) + CELL || (a < 0 && out < -9)) return false;
  if (out > 4.28 && a > -CELL) return besideAvenue(a, out);
  if (a < 0) return within([a, out], SLOPE_RING) || nearest(SLOPE_TOP, a, out).far < CELL || nearest(SLOPE_FOOT, a, out).far < CELL;
  if (out > -1.42 && a < 41) return true;
  return within([a, out], PIT) ? atFloor(a, out) && nearest(OPEN, a, out).far < CELL : u > 38.2 || (u > 34 && v > -4.6);
}
/** The hills themselves. The game has low humps here and there, which lie on top of them; its stadium has none. */
const hills = (x, z) => { const high = under(x, z); return high === RIM ? RIM : high - campusReliefHeight(x, z); };
/** The height of the hills at a place of the campus, or null where other things decide. */
export const standLift = (x, z) => atStand(x, z) ? hills(x, z) : null;
/** The hills as they are drawn. */
export const standGround = facetted(hills);

/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export const standWalk = (x, z) => { const surface = standSurface(x, z); return surface === null ? null : surface - standGround(x, z); };

// ------------------------------------------------------ what nobody walks through --

/** These walls of today's game stand where the ground is open: before the pavement in the east, around the stand and at its western slope. */
export const isOldStand = ({ id = '' }) => /^sports_retaining_(8|9|1[0-8])_0$/.test(id);
/** A wall that lies `half` to both sides of a line of [a, out] places. */
const wall = ([a, b], [c, d], half) => { const long = Math.hypot(c - a, d - b), p = (d - b) / long * half, q = (c - a) / long * half; return [[a + p, b - q], [c + p, d - q], [c - p, d + q], [a - p, b + q]]; };
/** What is left of the walls: beside the pavement in the south, until it is as low as the courts; and at the western end of the slope. */
export const WEDGE = freeze([[SOUTH_END, -.05], [38.7, -.05]]), CHEEK = freeze([[-7.2, -7.63], [-8.4, -5.92]]);
export function standSolids() {
  const solid = (id, ring, minY, maxY) => ({ id: `north_stand_${id}`, polygon: ring.map(([x, z]) => ({ x, z })), minY, maxY });
  return [
    solid('wedge', wall(...WEDGE, .05).map(([u, v]) => inStadium(u, v)), -RIM, .1),
    solid('cheek', wall(...CHEEK, .08).map(([a, out]) => standAt(a, out)), -RIM, .12)
  ];
}
