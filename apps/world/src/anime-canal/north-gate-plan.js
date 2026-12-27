import { twoAt } from './house-annexes.js';
import { KIND } from './ground-kinds.js';
import { CROSSING, northAt as at, northOf, STREET, STREET_PITS } from './north-gate.js';
import { along, beside, LEVEL, PAINT, rounded } from './road-tools.js';

// The ground at the back gate (north-gate.js): plain paving inside it, a crossing of two
// fields straight before it, and the lane behind 2호관 with a red walk under the trees and
// a yard at the corner of the house. What the crowns of the trees hide is a guess: how far
// the red walk goes on to the west, and that fallen leaves cover the ground beside it.

const RED = Object.freeze({ kind: KIND.brick, paint: '#b67a6b' }), ROSE = Object.freeze({ kind: KIND.plaza, paint: '#dcbba9' }), TAN = Object.freeze({ kind: KIND.plaza, paint: '#d8c29c' });
const ring = places => places.map(place => at(...place)), two = places => places.map(place => twoAt(...place));
/** Where the red walk begins, bends and ends: its edge towards the lane; it is 1.3 wide. */
const WALK = [[-60, -6.7], [-22, -5.55], [-3.4, -6]], WIDE = 1.3, STEP = 1.12;

/** The stretch of the street from one place along the gate to another. */
function reach(from, to) {
  const places = STREET.line.map(place => ({ place, u: northOf(...place)[0] }));
  const cut = u => { const k = places.findIndex(p => p.u > u), a = places[k - 1], b = places[k], t = (u - a.u) / (b.u - a.u); return a.place.map((v, n) => v + (b.place[n] - v) * t); };
  return [cut(from), ...places.filter(({ u }) => u > from + .01 && u < to - .01).map(({ place }) => place), cut(to)];
}

export function northGate(s) {
  // The road without its old crossing: new asphalt from kerb to kerb, the lines at its edges and in its middle, which leave the new crossing out.
  const { half } = STREET, { us: [from, to], fields, deep, stop } = CROSSING, road = reach(-14, 9.4);
  s.strip(PAINT.road, road, -half, half);
  for (const part of [reach(-14, from - .4), reach(to + .35, 9.4)]) for (const out of [-half + .14, 0, half - .14]) s.line(beside(part, out), { paint: PAINT.yellow, width: .07 });
  const [south, north] = [half, -half].map(out => beside(reach(-1, 6), out)), over = u => { const f = along(at(u, 0), at(u, 1)), [a, b] = [south, north].map(line => cross(line, f)); return [a, b]; };
  for (const [k, u] of fields.entries()) { const [p, q] = over(u), f = along(p, q); s.zebra(f.at(k * .13), f.at(f.length - .26 + k * .13), deep, { bar: .28, step: .52 }); }
  s.area(PAINT.white, ring([[stop - .15, 3.5], [stop + .15, 3.5], [stop + .15, 6.6], [stop - .15, 6.6]]), LEVEL.line);
  // Plain pavement again where people used to cross.
  s.area(PAINT.pavement, ring([[-11.7, 1.95], [-6.8, 1.95], [-6.8, 3.2], [-11.7, 3.2]])); s.area(PAINT.pavement, ring([[-11.7, 10.5], [-6.8, 10.5], [-6.8, 12.1], [-11.7, 12.1]]));

  for (const [u, v] of STREET_PITS) s.bed(ring([[u - .5, v - .5], [u + .5, v - .5], [u + .5, v + .5], [u - .5, v + .5]]), PAINT.leaves, .07);

  // Under the trees between the walk and the street.
  s.area(PAINT.litter, [...ring([[-3.3, -3.6], [-2, -1.9], [-2, 1.95], [-60, 1.6]]), ...beside(ring(WALK), -WIDE)]);
  // Inside the gate; between its posts a band of paler stone.
  const inner = [[-2, 1.95], [9.8, 2.05], [9.8, -8.35], [5.1, -8.35], [5.6, -9.7], [2.3, -10.7], [1.1, -11], [-5.1, -11], [-5.9, -9.75], [-6.3, -5.93], [-3.4, -6], [-3.35, -4.7], [-3.3, -3.6], [-2, -1.9]];
  s.area(PAINT.setts, ring(inner), LEVEL.lot);
  for (const [a, b] of [[-1.25, 1.95], [2.65, 5.85], [6.55, 7.35]]) s.area(TAN, ring([[a, -1.6], [b, -1.6], [b, -.85], [a, -.85]]), LEVEL.paving);
  s.line(ring([[-3.4, -4.7], [-3.3, -3.6], [-2, -1.9]]), { paint: PAINT.kerb, width: .16, y: LEVEL.fill });
  s.bed(ring(rounded([[9.95, -2.7], [16.4, -2.7], [16.4, 1.7], [9.95, 1.7]], .5)), PAINT.litter, .14);

  // The lane: asphalt from the red walk to the coping, the walk with its row of pale lozenges, and a stone edge towards the trees.
  s.area(PAINT.road, ring([[-22, -5.55], [-6.3, -5.93], [-5.9, -9.75], [-7.45, -10.8], [-19.2, -8.65], [-22, -8.95]]));
  const walk = ring(WALK), middle = beside(walk, -WIDE / 2);
  s.strip(RED, walk, -WIDE, 0, LEVEL.lot); s.strip(PAINT.kerb, beside(walk, -WIDE), -.14, 0, LEVEL.paving);
  for (let k = 1; k < middle.length; k++) {
    const f = along(middle[k - 1], middle[k]);
    for (let u = .7; u < f.length - .3; u += STEP) s.area(ROSE, [f.at(u - .36), f.at(u, .26), f.at(u + .36), f.at(u, -.26)], LEVEL.paving);
  }
  // A few cars stand along the coping, where no bays are drawn.
  for (const [u, v] of [[-15.2, -8.85], [-12.2, -9.35], [-9.3, -9.85]]) { const d = [1.25, -.24], n = [.1, .52]; s.park(ring([[u - d[0] - n[0], v - d[1] - n[1]], [u + d[0] - n[0], v + d[1] - n[1]], [u + d[0] + n[0], v + d[1] + n[1]], [u - d[0] + n[0], v - d[1] + n[1]]]), 1); }

  // The yard below it at the corner of the house, and a band of red stone where the lane beside 인경호 begins.
  s.area(PAINT.lot, [...ring([[-20.3, -10.2], [-18.2, -9.95], [-7.25, -12.1], [-6.2, -12.15], [-5.2, -11]]), ...two([[75.2, .1], [73.6, 1.25], [70.6, 1.25], [70.4, -1.2], [69.4, -2]]), ...ring([[-14.6, -17.9], [-22, -16], [-22.6, -12.4]])], LEVEL.lot);
  s.area(RED, [...ring([[-5.15, -11], [1.1, -11]]), ...two([[75.2, 6.35], [75.2, .1]])], LEVEL.lot);
  s.area(PAINT.road, two([[75.2, .1], [75.2, 6.35], [71, 6.35], [71, 1.25], [73.6, 1.25]]));
  const van = [[-14.2, -12.05], [-11.6, -12.55], [-11.4, -11.45], [-14, -10.95]]; s.park(ring(van), 1);
}

/** Where a line of points meets the one through a frame. */
function cross(points, f) {
  const [px, pz] = f.at(0), [qx, qz] = f.at(1), d = [qx - px, qz - pz];
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1], [bx, bz] = points[k], e = [bx - ax, bz - az], det = e[0] * d[1] - e[1] * d[0], t = ((px - ax) * d[1] - (pz - az) * d[0]) / det;
    if (t >= -.01 && t <= 1.01) return [ax + e[0] * t, az + e[1] * t];
  }
  return points[0];
}
