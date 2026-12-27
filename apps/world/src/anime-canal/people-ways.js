import { eastAt } from './five-east.js';
import { fiveAt } from './five-front.js';
import { FOOTPATH } from './gate-front.js';
import { SHORE_WALK } from './campus-ways.js';
import { backAt, PATH } from './hall-back.js';
import { TWO_STEPS, twoAt } from './house-annexes.js';
import { frontAt, LAWN_BEDS, LOOKOUT } from './library-front.js';
import { northAt } from './north-gate.js';
import { fromCanal } from './pool-frame.js';
import { hallAt } from './student-hall.js';

// The people of the campus cross its open ground on straight ways, and some of these run into what the look puts there. While it is
// shown they go round: 우남호, the garden, the stairs and the lawn before 정석, the houses of the college next door, the lane east of
// the gate, the cars, hedge and shelters before 5호관, the lane behind 2호관, the ends of the canal, the shore of 인경호, and the broad
// stair under the wing of 학생회관. Where they come from, where they go and when stays as it is (walk-ways.js).

const at = (x, z) => Object.freeze({ x, z }), five = (u, v) => at(...fiveAt(u, v)), east = (u, v) => at(...eastAt(u, v)), north = (u, v) => at(...northAt(u, v)), detour = entry => Object.freeze({ ...entry, via: Object.freeze(entry.via) });
const canal = (a, b) => Object.freeze(fromCanal(a, b)), shore = (from, to) => SHORE_WALK.slice(from, to + 1).map(([x, z]) => at(x, z)), two = (u, out) => at(...twoAt(u, out)), hall = (x, z) => Object.freeze(hallAt(x, z));

/** Round the foot of the stair under the wing of 학생회관: past the end of its parapet and the rack for bicycles. */
const STAIR_FOOT = [[37.4, 36.1], [37.5, 37.2], [38.7, 38.6]].map(([x, z]) => hall(x, z));
/** `across` lies over what is in the way. A way that crosses it is led along `via` instead, from whichever side it comes. */
export const DETOURS = Object.freeze([
  // the lawn between the gate and 6·9호관, where the game has a lane: past the bicycle and the booth, over the footpath of brown brick beside the lane
  detour({ across: [at(30, -84), at(30, -88.6)], via: [at(5.9, -91.3), at(9.2, -91.6), at(9.6, -92.3), ...FOOTPATH.map(([x, z]) => at(x, z)), at(48.6, -92), at(53.6, -89.4), at(56.8, -86.9), at(59.4, -83.4)] }),
  // 우남호 and the corner bed behind 본관: over the footpath between them and the house, up its stair, along the road to the corner of 2호관
  detour({ across: [at(78.6, -10.8), at(91.6, -17.6)], via: [at(75.4, -21), ...[[27.95, -5], [27.95, 11.2], [27.4, 13.6], [27.4, PATH.foot], [27.4, PATH.head + .3]].map(([u, b]) => Object.freeze(backAt(u, b))), at(88.4, 8.3), at(97.4, 3.4), at(98.9, 6), at(99.6, 20.7)] }),
  // the walls and ramps of the garden with the fountain: along the road beside them
  detour({ hills: true, across: [at(3, 26), at(10.5, 40.5)], via: [at(10.8, 18), at(16.6, 36.5), at(17.2, 42.6), at(12, 47.4), at(6.2, 50.2)] }),
  // the clipped hedge opposite the doors of 정석: over the paved half-moon at its end
  detour({ hills: true, across: [frontAt(LAWN_BEDS[0].from, 16.4), frontAt(LAWN_BEDS[0].to, 16.4)], via: [frontAt(LOOKOUT.middle - 2.6, 14.4), frontAt(LOOKOUT.middle - 2.6, 18.6)] }),
  // the wall beside the western stairs: up the stairs, to the place on them where one of them stands
  detour({ hills: true, across: [frontAt(20.86, 5.6), frontAt(20.86, 8.6)], via: [frontAt(20.2, 9.8), frontAt(20.35, 7.35)] }),
  // the shore of 인경호: from the road all round it to the walk that leads to the back gate, then the parts that lead to the places where people stop, and the northern end
  detour({ hills: true, across: [at(122.2, 46.4), at(124.6, 45.2)], via: [...shore(1, 23), at(145.1, 46), at(145.5, 49), at(144.9, 59), at(144.6, 69), at(144.2, 82), at(143.9, 90)] }),
  detour({ hills: true, across: [at(118.6, 30.8), at(119.6, 29.2)], via: shore(1, 11) }),
  detour({ hills: true, across: [at(106.1, 18.3), at(108.8, 17.1)], via: shore(1, 5) }),
  detour({ hills: true, across: [at(123.8, 44.3), at(125, 43.8)], via: [at(114.6, 23.6), ...shore(8, 18), at(130, 48.3)] }),
  detour({ hills: true, across: [at(118.9, 39.1), at(121.2, 40.4)], via: [...shore(6, 18), at(130, 48.3)] }),
  detour({ hills: true, across: [at(123.3, 42.4), at(126.3, 41.2)], via: [at(122.6, 35.2), ...shore(13, 18)] }),
  // the wood north of it: along the shore and the walk to the back gate
  detour({ hills: true, across: [at(129.6, 55), at(134.4, 55)], via: [...shore(18, 23), at(145.1, 46), at(145.5, 49), at(144.9, 59), at(144.6, 69), at(144.2, 82)] }),
  // between the northern shore and its walk: on the walk
  detour({ hills: true, across: [at(134.6, 44.6), at(135.2, 46.4)], via: [at(143.6, 39.6), hall(53.4, 46.2), ...[...shore(19, 23)].reverse()] }),
  // the corner of 인경호 that cuts deep into the bank: along the edge above it
  detour({ hills: true, across: [at(139.5, 41.5), at(142.7, 41.5)], via: [at(142.2, 45.8), at(143.5, 45.6), at(143.7, 43.6), at(143.6, 39.6), at(142.2, 37.6)] }),
  // the canal: round its end at the gate, and on beside the western lane where the way leads far; round its end at 본관, through the gaps between the parked cars
  detour({ across: [canal(-27.4, 0), canal(0, 0)], via: [canal(-36.4, 3.2), canal(-36.4, -2), canal(-34.6, -5.4), canal(-9.5, -6.2)] }),
  detour({ across: [canal(-32.4, 0), canal(-27.4, 0)], via: [canal(-36.4, 2.4), canal(-36.4, -2.4), canal(-33.5, -6)] }),
  detour({ across: [canal(0, 0), canal(32.4, 0)], via: [canal(21, -9.6), canal(22.6, -6.8), canal(31.5, -6.8), canal(34.1, -3), canal(34.1, 3), canal(31.5, 6.8), canal(6.5, 6.8)] }),
  // the cars before 5호관: in the middle of its lane
  detour({ across: [five(40, -1.2), five(40, -3.9)], via: [five(48.6, -6), five(46.6, -4.65), five(26, -4.65)] }),
  // the hedge and the shelters between 5호관 and 60주년기념관: over the northern end of the way, then along it
  detour({ across: [east(50, -.2), east(50, 5.9)], via: [at(48, 126), east(66.7, 5.4), east(62, 8.2), east(32, 8.9)] }),
  // the entrance of 2호관 towards 인경호 and the bushes at its wall: on the lane, between the cars at both of its edges
  detour({ across: [two(27.2, TWO_STEPS.out - 1.5), two(27.2, 3)], via: [two(6, 3.25), two(7.6, 4.55), two(13.5, 4.7), two(36.5, 4.6), two(53, 4.35), two(62.5, 3)] }),
  // the coping, the planter and the yard at the corner of 2호관: over the paving inside the back gate, then in the middle of the lane
  detour({ across: [north(-14, -10.4), north(-5.2, -10.4)], via: [north(-10.3, -6.8), north(-4.4, -8.3), north(-2.9, -12.4), north(-3.2, -20), north(-3.9, -27)] }),
  // the stair under the wing of 학생회관: round its foot and past the rack for bicycles; who stands on it comes up between its parapets
  detour({ hills: true, across: [hall(52.15, 41.6), hall(52.15, 42.7)], via: [...STAIR_FOOT, hall(51.3, 41.9)] }),
  detour({ hills: true, across: [hall(38, 36.7), hall(41.5, 36.7)], via: [...STAIR_FOOT, at(143.6, 39.6)] }),
  detour({ hills: true, across: [hall(41.5, 36.7), hall(48, 36.7)], via: [...STAIR_FOOT, hall(48.4, 39.4)] }),
  detour({ hills: true, across: [hall(42.3, 35.8), hall(42.3, 36.7)], via: [hall(37, 34), hall(38.8, 34.9), hall(43, 35)] }),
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
