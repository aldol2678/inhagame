import { fiveAt } from './five-front.js';
import { FOOTPATH } from './gate-front.js';
import { backAt, PATH } from './hall-back.js';

// The people of the campus cross its open ground on straight ways, and some of these
// run into what the look puts there. While it is shown they go round, as anybody
// would: over the footpath beside 우남호, along the road beside the garden of 정석,
// between the houses of the college next door, on the footpath beside the lane east of the gate, past the cars before 5호관. Where they come from, where they go
// and when stays as it is (walk-ways.js).

const at = (x, z) => Object.freeze({ x, z }), five = (u, v) => at(...fiveAt(u, v)), detour = entry => Object.freeze({ ...entry, via: Object.freeze(entry.via) });

/** `across` lies over what is in the way. A way that crosses it is led along `via` instead, from whichever side it comes. */
export const DETOURS = Object.freeze([
  // the lawn between the gate and 6·9호관, where the game has a lane: past the bicycle and the booth, over the footpath of brown brick beside the lane
  detour({ across: [at(30, -84), at(30, -88.6)], via: [at(5.9, -91.3), at(9.2, -91.6), at(9.6, -92.3), ...FOOTPATH.map(([x, z]) => at(x, z)), at(48.6, -92), at(53.6, -89.4), at(56.8, -86.9), at(59.4, -83.4)] }),
  // 우남호 and the corner bed behind 본관: over the footpath between them and the house, up its stair, along the road to the corner of 2호관
  detour({ across: [at(78.6, -10.8), at(91.6, -17.6)], via: [at(75.4, -21), ...[[27.95, -5], [27.95, 11.2], [27.4, 13.6], [27.4, PATH.foot], [27.4, PATH.head + .3]].map(([u, b]) => Object.freeze(backAt(u, b))), at(88.4, 8.3), at(97.4, 3.4), at(98.9, 6), at(99.6, 20.7)] }),
  // the walls and ramps of the garden with the fountain: along the road beside them
  detour({ hills: true, across: [at(3, 26), at(10.5, 40.5)], via: [at(10.8, 18), at(16.6, 36.5), at(17.2, 42.6), at(12, 47.4), at(6.2, 50.2)] }),
  // the corner of 인경호 that cuts deep into the bank: along the edge above it
  detour({ hills: true, across: [at(139.5, 41.5), at(142.7, 41.5)], via: [at(142.6, 45), at(143.6, 43.6), at(143.6, 39.6), at(142.2, 37.6)] }),
  // the cars before 5호관: in the middle of its lane
  detour({ across: [five(40, -1.2), five(40, -3.9)], via: [five(48.6, -6), five(46.6, -4.65), five(26, -4.65)] }),
  // the café beside 5호관
  detour({ across: [at(23.5, 50.7), at(31.6, 55.4)], via: [at(28.6, 61.5), at(32.4, 55.7), at(28.9, 47.8), at(27.9, 43.8)] }),
  // the houses of 인하공업전문대학: between the two low ones, then past the ends of the others
  detour({ across: [at(208, 25), at(240, 10)], via: [at(253.5, 56.6), at(245.3, 54.3), at(240.9, 47.3), at(212.6, 35), at(209.7, 32.7), at(206.7, 27.4), at(206.4, 22.2), at(194.4, -9.2), at(189.7, -17.8), at(158.4, -31.2), at(157.2, -40.6), at(152.2, -54.3), at(148.3, -57.9), at(145.8, -63)] })
]);

const side = (a, b, p) => Math.sign((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x));
const crosses = (p, q, [a, b]) => side(a, b, p) !== side(a, b, q) && side(p, q, a) !== side(p, q, b);
const between = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });

/** Where a way comes closest to a place: how far along it that is, and how far away the place still lies. */
function nearest(points, place) {
  let gone = 0, best = { along: 0, gap: Infinity };
  points.forEach((q, i) => {
    if (!i) return;
    const p = points[i - 1], dx = q.x - p.x, dz = q.z - p.z, long = Math.hypot(dx, dz), t = long ? Math.min(1, Math.max(0, ((place.x - p.x) * dx + (place.z - p.z) * dz) / (long * long))) : 0;
    const at = between(p, q, t), gap = Math.hypot(place.x - at.x, place.z - at.z);
    if (gap < best.gap) best = { along: gone + long * t, gap };
    gone += long;
  });
  return best;
}

/** The part of a way between two distances from its beginning. */
function part(points, from, to) {
  const out = [];
  let gone = 0;
  points.forEach((q, i) => {
    if (!i) return;
    const p = points[i - 1], long = Math.hypot(q.x - p.x, q.z - p.z), a = Math.max(from, gone), b = Math.min(to, gone + long);
    if (b > a) { if (!out.length) out.push(a > gone ? between(p, q, (a - gone) / long) : p); out.push(b < gone + long ? between(p, q, (b - gone) / long) : q); }
    gone += long;
  });
  return out;
}

/** The way people take in place of the one along these points; the same array when nothing is in the way. */
export function leadAround(points, { hills = true } = {}) {
  let way = points;
  for (const { across, via, hills: raised } of DETOURS) {
    if ((raised && !hills) || !way.some((q, i) => i && crosses(way[i - 1], q, across))) continue;
    let line = via, first = nearest(way, via[0]), last = nearest(way, via.at(-1));
    if (first.along > last.along) { line = [...via].reverse(); [first, last] = [last, first]; }
    // Nobody turns off at a right angle: the ways part and meet as far before and behind as they lie apart. Both ends stay.
    const [begin, end] = [part(way, 0, first.along - first.gap), part(way, last.along + last.gap, Infinity)];
    way = [...(begin.length ? begin : way.slice(0, 1)), ...line, ...(end.length ? end : way.slice(-1))];
  }
  return way;
}
