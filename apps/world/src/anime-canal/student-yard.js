import { between, mix, thick } from './library-frame.js';
import { GALLERY, hallAt, RISE, slantAt } from './student-hall.js';

// The yard before the wing of 학생회관, read from a photograph taken from straight above and
// checked with four others. A broad stair of nineteen low steps climbs from the asphalt under
// the wing, below the flight of its gallery, to a covered floor before the glazed rooms. A
// turquoise wall with openings screens that floor from 인경호; the ground before it rises
// towards 하이테크센터. Beside the stair stands a rack for bicycles, along the wall four cars.
//
// Places are metres in the frame of the building (student-hall.js), heights campus units
// above the floor of its rooms. The stair is as long as the real one and half a metre wider;
// the wall is two metres shorter, as the wing of the game is, with everything on it in the
// same proportion, and the ground before it rises by .8 units instead of 1.15, to meet the lane.
// What lies on the covered floor cannot be seen on any photograph: it is left plain.

const freeze = rows => Object.freeze(rows.map(Object.freeze)), rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** How the ground rises along the front of the wing, and its height at a place there. */
const RISING = freeze([[47, .5], [54, .61], [60.5, .72], [65.2, .88], [70, 1.1], [73, 1.28], [76.5, 1.42]]);
export const yardHigh = x => between(RISING, x);

/** The stair: from side to side with its parapets, the first riser and the last one, how it climbs, how high the parapets stand on it. */
export const WING_STAIR = Object.freeze({ zs: Object.freeze([32.5, 36.9]), foot: 38, head: 45.38, many: 19, run: .41, half: .17, high: .42 });
/** The covered floor it leads to, closed down to the ground; the edges `open` belong to the stair, the edges `inner` to the rooms and the gallery. */
export const PORCH = Object.freeze({ ring: freeze([[45.38, 36.9], [45.38, 32.5], slantAt(RISE.from, RISE.by[1]), GALLERY.ring[3], [64.8, 26.1], [66.9, 26.1], [67.1, 36.2], [48.9, 36.2], [48.9, 36.9]]), floor: 1.95 });

/** The turquoise wall: its outer face, its two ends, how thick it is, its top, the lintel of its openings, and how high the sill of a window lies above the ground. */
export const SCREEN = Object.freeze({ z: 37.87, from: 48, to: 72.8, thick: .3, top: 4.95, lintel: 2.9, bench: .27, holes: Object.freeze([3.3, 3.7]) });
/** Metres on the real wall, which is 26.8 long, from its north-eastern end. */
const along = u => SCREEN.to - u * (SCREEN.to - SCREEN.from) / 26.8;
/** Its openings from there on: both sides, and whether one walks through; over each of them lie two holes. Round lamps sit on the piers between them. */
export const OPENINGS = freeze([[1.45, true], [4.95, true], [8.45, false], [11.95, false], [15.45, false], [18.95, false], [22.75, true]].map(([u, door]) => ({ xs: Object.freeze([along(u + 2.4), along(u)]), door, holes: freeze([[along(u + 2.55), along(u + 1.55)], [along(u + 1.05), along(u + .05)]]) })));
export const SCREEN_LAMPS = Object.freeze([.9, 4.4, 7.9, 11.4, 14.9, 18.4, 21.9, 25.9].map(along));
/** At its north-eastern end it turns back towards the wing, with two windows. */
export const SCREEN_END = Object.freeze({ from: 33.1, windows: freeze([[34.3, 35.4], [35.8, 36.8]]) });

/** The rack for bicycles with the field around it, and a motorcycle in the corner between the stair and the gallery. */
export const RACK = Object.freeze({ xs: Object.freeze([39, 45.4]), zs: Object.freeze([37.15, 38]), many: 21 }), FIELD = freeze([[46.5, 37.05], [46.5, 38.45], [39, 38.3]]), MOTORCYCLE = Object.freeze({ xs: Object.freeze([40.4, 42.1]), z: 31.35 });
/** Four cars stand in line before the turquoise wall, so far from it that one can go to its openings behind them: where each place begins, how long it is, and its two sides. */
export const LINE_OF_CARS = Object.freeze({ from: Object.freeze([53.1, 58.2, 63.3, 68.4]), long: 4.8, zs: Object.freeze([38.85, 40.95]) });

/** The game's walk to the back gate begins under the stair. For the guide: the two ends of that part, and the way round the foot of the stair and the rack instead. */
export const WALK_PART = freeze([[36.47, 33.44], [47.1, 38.84]]), STAIR_WAY = freeze([WALK_PART[0], [36.6, 35.4], [36.9, 37.5], [38.5, 39.3], [41, 39.7], WALK_PART[1]]);

const { foot, many, run, zs: [near, far], half, high } = WING_STAIR, START = RISING[0][1];
const climb = x => mix(START, PORCH.floor, Math.min(1, Math.max(0, (x - foot + run / 2) / (run * many))));
/** The floors people walk on here, as rings and the height at a place. */
export const YARD_FLOORS = Object.freeze({ wing_stair: [rect(foot - .3, 45.5, near, far), climb], porch: [PORCH.ring, () => PORCH.floor] });
/** The top of a parapet of the stair. */
export const parapetAt = x => climb(x) + high;

/** What stands in the way here: heights count from the ground at the place, which is half a unit above the rooms up to the corner of the wing and rises beyond it. */
export function yardSolids({ hills = true } = {}) {
  if (!hills) return [];
  const solids = [], DEEP = -.3, floor = PORCH.floor - START;
  const put = (id, ring, minY, maxY) => solids.push({ id: `student_yard_${id}`, polygon: ring.map(place => hallAt(...place)), minY, maxY });
  // The parapets of the stair climb with it; on the covered floor they go on as high as beside its head.
  for (const [side, z0] of [['north', near], ['south', far - half * 2]]) for (let k = 0; k < 4; k++) { const long = (45.4 - foot) / 4, x0 = foot + long * k; put(`stair_${side}_${k}`, rect(x0, x0 + long, z0, z0 + half * 2), DEEP, parapetAt(x0 + long) - START); }
  const [, corner, gallery, room, , inner, outer, front, end] = PORCH.ring, edge = (id, a, b, top = floor + high) => put(id, thick(a, b, half), DEEP, top);
  edge('landing', [45.3, far - half], [48.7, far - half]); edge('side', [corner[0] + .1, corner[1]], [gallery[0] + .1, gallery[1]]); edge('gallery', gallery, room, GALLERY.heights[2] - START);
  edge('front', [end[0], front[1] - .1], [outer[0], outer[1] - .1]); edge('end', [outer[0] - .1, outer[1]], [inner[0] - .1, inner[1]]);
  put('panel', rect(48.2, 48.6, far - .1, SCREEN.z), DEEP, SCREEN.top - START);
  // The turquoise wall: piers down to the ground, sills one can sit on, and what lies over the openings.
  const { z, thick: deep, top, lintel, bench, from, to } = SCREEN, wall = (id, x0, x1, low, up) => put(id, rect(x0, x1, z - deep, z), low, up);
  let at = to;
  OPENINGS.forEach(({ xs: [x0, x1], door }, k) => {
    wall(`pier_${k}`, x1, at, DEEP, top - yardHigh(x1)); if (!door) wall(`sill_${k}`, x0, x1, DEEP, bench);
    wall(`lintel_${k}`, x0, x1, lintel - yardHigh(x1), top - yardHigh(x0)); at = x0;
  });
  wall('pier_7', from, at, DEEP, top - START);
  const back = (id, z0, z1, low, up) => put(id, rect(to - deep, to, z0, z1), low, up), ground = yardHigh(to), [first, second] = SCREEN_END.windows;
  [[SCREEN_END.from, first[0]], [first[1], second[0]], [second[1], z]].forEach(([a, b], k) => back(`back_pier_${k}`, a, b, DEEP, top - ground));
  SCREEN_END.windows.forEach(([a, b], k) => { back(`back_sill_${k}`, a, b, DEEP, bench); back(`back_lintel_${k}`, a, b, lintel - ground, top - ground); });
  put('rack', rect(...RACK.xs, ...RACK.zs), DEEP, .42); put('motorcycle', rect(...MOTORCYCLE.xs, MOTORCYCLE.z - .3, MOTORCYCLE.z + .3), DEEP, .5);
  return solids;
}

/** The gallery under the wing, the flight that climbs on from it and its landing, as the obstacles of the house: they hang over the yard. */
export function gallerySolids(put, { hills = true } = {}) {
  const ground = hills ? START : 0, [low, , top] = GALLERY.heights, [under, , last] = RISE.heights, { by: [out, back], from, to, end } = RISE, parts = 4;
  put('gallery', GALLERY.ring, low - ground, top - ground);
  for (let k = 0; k < parts; k++) {
    const [t0, t1] = [k, k + 1].map(n => mix(from, to, n / parts));
    put(`gallery_flight_${k}`, [slantAt(t0, out), slantAt(t1, out), slantAt(t1, back), slantAt(t0, back)], mix(low, under, k / parts) - ground, mix(top, last, (k + 1) / parts) - ground);
  }
  put('gallery_landing', [slantAt(to, out), slantAt(end, out), slantAt(end, back), slantAt(to, back)], under - ground, last - ground);
}
