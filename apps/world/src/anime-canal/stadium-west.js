import { campusReliefHeight } from '../campus-relief.js';
import { between, facetted, mix, thick } from './library-frame.js';
import { RIM } from './north-stand.js';
import { cageRing, CAGE_HIGH, fenceSolids, FLOOR, inStadium, side, stadiumOf } from './sports-ground.js';

// The western side of the stadium, which today's game closes with a wall, read from an
// aerial photograph of November 2026 with the lines of the football pitch for a ruler
// (sports-ground.js): good to about one unit, two at the far end of the car park. From
// the south there are a caged pitch as low as the stadium, with cars right behind it and
// above; six low steps of stone up to a beige pavement; the covered stand on a podium
// with stairs to both sides in its middle; and more steps as far as the slope of
// north-stand.js. Beyond the pavement lies 비룡주차장, whose asphalt is as high as the rim.
//
// `u` and `v` are those of the stadium, heights count from its floor, which is as high as
// the lawns beside the canal. It lies .9 under the ground plan of the game, so the hills
// are .9 high under all of this. This module gives the hills (westLift, baked by
// scripts/bake-anime-lift.mjs), what is drawn above or below them, how high people walk,
// and what stops them. No photograph shows the gate of the pitch nor the rear of the stand.

const freeze = rows => Object.freeze(rows.map(Object.freeze)), clamp = t => Math.min(1, Math.max(0, t));

/** The caged pitch: along the stadium, and across. Low white boards run along its open side, the gate is at their southern end. */
export const WEST_CAGE = Object.freeze({ us: Object.freeze([16.8, 36.2]), vs: Object.freeze([46.5, 55.85]), gate: Object.freeze([.5, 2]) });
/** Its fences, with the pitch on the left: the southern end, the open side, the northern end, the rear. */
export const WEST_FENCES = Object.freeze(cageRing({ along: WEST_CAGE.us, across: [...WEST_CAGE.vs].reverse() }).map((from, i, ring) => Object.freeze({
  kind: 'cage', high: CAGE_HIGH, board: i === 1 ? 'white' : 'dark', from, to: ring[(i + 1) % 4], gates: Object.freeze(i === 1 ? [WEST_CAGE.gate] : [])
})));

/** Where the asphalt of the car park begins, as `v` at every `u`. */
const EDGE = freeze([[22.12, 52.9], [82.39, 51.3]]);
export const lotEdge = u => between(EDGE, u);
/** The foot of the slope beside it, as `u` at every `v`: there the steps end. */
export const slopeFoot = v => between([[40.16, 90.23], [46.94, 82.19]], v);
/** Six steps: the first riser, how deep each one is, and from where to where along the stadium; the last stretch ends at the slope. */
export const WEST_STEPS = Object.freeze({ foot: 45.7, run: .3, many: 6, parts: freeze([[36.2, 41.3], [54.2, 81.91]]) });
/** Their upper edge, where the pavement begins. */
export const STEPS_END = WEST_STEPS.foot + WEST_STEPS.run * (WEST_STEPS.many - 1);

/** The covered stand: along the stadium; the front of its podium, where the rows of seats begin, where they end; and the rear wall. */
export const COVERED = Object.freeze({ us: Object.freeze([41.3, 54.2]), front: 45.8, seats: 47.5, rear: 50.8, wall: Object.freeze([51, 51.2]), podium: 1.25, rows: 9, top: 2.73 });
/** How high row `k` lies, counted from 1; row 0 is the podium. */
export const seatHeight = k => mix(COVERED.podium, COVERED.top, k / COVERED.rows);
/** Its roof: beyond the walls, and between two heights. */
export const COVER = Object.freeze({ us: Object.freeze([40.5, 55.4]), vs: Object.freeze([47.5, 51.45]), high: 5.15, rise: .24 });
/** The posts under it. */
export const COVER_POSTS = freeze([[46.2, 48.5], [49, 48.5]]);
/** The stairs before the podium, one flight to each side of a landing as high as it: feet, landing, how far they stand out, and their treads. */
export const FLIGHTS = Object.freeze({ feet: Object.freeze([45.5, 49.9]), landing: Object.freeze([47.05, 48.35]), out: 44.5, treads: 7 });
/** Whoever climbs them glides over the middle of the treads, the landing being the last of them. */
const HALF = (FLIGHTS.landing[0] - FLIGHTS.feet[0]) / FLIGHTS.treads / 2;
const flightHeight = u => between([[FLIGHTS.feet[0] - HALF, 0], [FLIGHTS.landing[0] + HALF, COVERED.podium], [FLIGHTS.landing[1] - HALF, COVERED.podium], [FLIGHTS.feet[1] + HALF, 0]], u);

// ------------------------------------------- what is drawn, as a height above the courts --

/** The surface at a place of the campus, or null where the floor of the stadium or the hills are the ground. */
export function westSurface(x, z) {
  const [u, v] = stadiumOf(x, z), { us: [south, north], vs: [, rear] } = WEST_CAGE;
  if (u < south || u > 83.7 || v < 44.4 || v > rear) return null;
  if (u <= north) return 0;                                        // the game has stairs of its own here
  if (v > lotEdge(u)) return null;
  const { us: [a, b], front, seats, podium, top, wall, rear: last } = COVERED, { foot, run, many } = WEST_STEPS;
  if (u >= a && u <= b) {
    if (v < front) return u > FLIGHTS.feet[0] - HALF && u < FLIGHTS.feet[1] + HALF && v >= FLIGHTS.out ? flightHeight(u) : null;
    const step = (last - seats) / COVERED.rows;
    return v > wall[1] ? RIM : mix(podium, top, clamp((v - seats + step / 2) / (last - seats)));
  }
  return v < foot - run / 2 || u > slopeFoot(v) ? null : RIM * clamp((v - foot + run / 2) / (run * many));
}

// ----------------------------------------------------------------- the hills --

/** One square of the hills beyond the caged pitch, so that the walls around it stand on a straight edge. */
const CELL = 1.45;
/** The part of the campus that these hills decide. */
export function atWest(x, z) {
  const [u, v] = stadiumOf(x, z), { us: [south, north], vs: [, rear] } = WEST_CAGE;
  return u > south - CELL && u < 82.2 && v > 44 && v < (u < north + CELL ? rear + CELL : lotEdge(u) + CELL);
}
const hills = (x, z) => RIM - campusReliefHeight(x, z);
/** The height of the hills at a place of the campus, or null where other things decide. */
export const westLift = (x, z) => atWest(x, z) ? hills(x, z) : null;
/** The hills as they are drawn. */
export const westGround = facetted(hills);
/** How high people walk here above the flat ground plan of the game while the look is shown; null where the game's own answer holds. */
export const westWalk = (x, z) => { const surface = westSurface(x, z); return surface === null ? null : surface - westGround(x, z); };

// ------------------------------------------------------ what nobody walks through --

/** These walls of today's game stand where the west side is open, and so do the stairs through them. */
export const isOldWest = ({ id = '' }) => /^sports_retaining_([0-4]|19)_\d$|^sports_side_steps_1_/.test(id);
/** What is left of them, south of the caged pitch: [u, v]. */
export const WEST_WALL = freeze([[7.62, 46.19], [WEST_CAGE.us[0], 46.49]]);
/** The parapets on the outer side of the two flights, as [from, to, height]: people on the stairs are always higher. */
const PARAPET = [0, 1, 2, 3].flatMap(k => { const { feet: [p, q], landing: [r, s] } = FLIGHTS, part = n => (n / 4), high = COVERED.podium * k / 4; return [[mix(p, r, part(k)), mix(p, r, part(k + 1)), high], [mix(q, s, part(k + 1)), mix(q, s, part(k)), high]]; }).filter(([, , high]) => high);
export function westSolids() {
  const { us: [a, b], front, podium, wall: [w0, w1] } = COVERED, { landing: [p, q], out } = FLIGHTS, thin = .05, step = podium + FLOOR - .02;
  const solid = (id, ring, minY, maxY) => ({ id: `stadium_west_${id}`, polygon: ring.map(([u, v]) => { const [x, z] = inStadium(u, v); return { x, z }; }), minY, maxY });
  const line = (id, from, to, minY, maxY, half = thin) => solid(id, thick(from, to, half), minY, maxY);
  return [
    ...fenceSolids(WEST_FENCES, 'stadium_west_fence', FLOOR), line('wall', ...WEST_WALL, FLOOR, .1),
    line('podium_0', [a, front], [p, front], FLOOR, step), line('podium_1', [q, front], [b, front], FLOOR, step), line('landing', [p, out], [q, out], FLOOR, step),
    ...PARAPET.map(([from, to, high], k) => line(`flight_${k}`, [from, out], [to, out], FLOOR, high + FLOOR - .02)),
    ...[a, b].flatMap((u, k) => [line(`side_${k}`, [u, front], [u, 48.3], FLOOR, step), line(`end_${k}`, [u, 48.3], [u, w1], FLOOR, 3.8)]),
    line('rear', [a, (w0 + w1) / 2], [b, (w0 + w1) / 2], 0, 4, (w1 - w0) / 2),
    ...COVER_POSTS.map(([u, v], k) => solid(`post_${k}`, [[u - .1, v - .1], [u + .1, v - .1], [u + .1, v + .1], [u - .1, v + .1]], 0, 4)),
    solid('roof', [[COVER.us[0], COVER.vs[0]], [COVER.us[1], COVER.vs[0]], [COVER.us[1], COVER.vs[1]], [COVER.us[0], COVER.vs[1]]], COVER.high + FLOOR - .1, COVER.high + COVER.rise + FLOOR)
  ];
}

// ------------------------------------------------------------ 비룡주차장 --

/** The ramp from its northern corner up to the end of the avenue between two heaps of pale rocks: both edges, and its middle. */
export const RAMP = Object.freeze({ left: freeze([[80.7, 96.7], [83.9, 96], [86.9, 95.4], [89.7, 94.5], [92.6, 93.2]]), right: freeze([[80.5, 92.9], [82.9, 92.1], [85.9, 91.4], [89, 90.7], [92.6, 89.9]]) });
export const RAMP_LINE = Object.freeze(RAMP.left.map(([u, v], i) => Object.freeze(inStadium((u + RAMP.right[i][0]) / 2, (v + RAMP.right[i][1]) / 2))));
/** The rocks between the last row of cars and the avenue: their lower and their upper edge. */
export const ROCKS = Object.freeze({ low: freeze([[82, 91], [84.8, 87.4], [86.2, 84.2], [86.5, 78], [86.9, 71.8], [86.5, 65], [86.2, 61.2], [86.4, 57.6]]), high: freeze([[85.6, 89.4], [87, 88], [89, 83.6], [90.2, 77.5], [90.4, 70], [89.8, 65], [88.8, 61.4], [87.2, 57.8]]) });

/** A wall in the frame of the stadium whose outside looks at the pitch: along it from the south; `out` is minus `v`. */
export const westFrame = side(inStadium(0, 0), inStadium(1, 0));
