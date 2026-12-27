import { campusReliefHeight } from '../campus-relief.js';
import { fiveAt, LANE_KERB } from './five-front.js';
import { KIND } from './ground-kinds.js';
import { SLOPE_TOP, standAt, standSurface } from './north-stand.js';
import { ASPHALT, BAYS, CROSSING, HEDGE, HUMPS, OPENINGS, ROUND, WALK } from './plane-avenue.js';
import { LEVEL, PAINT } from './road-tools.js';
import { EDGE } from './stand-plan.js';

// The avenue of planes above the stadium with all that lies beside it (places:
// plane-avenue.js). The drive before 5호관 is five-plan.js, the stand stand-plan.js.

const BRICK = Object.freeze({ kind: KIND.brick, paint: '#a67668' }), PALE = Object.freeze({ kind: KIND.marking, paint: '#ddcfae' }), CORE = Object.freeze({ kind: KIND.marking, paint: '#8a6450' }), SLATE = Object.freeze({ kind: KIND.setts, paint: '#a9b4ba' });
const ring = places => places.map(([a, out]) => standAt(a, out)), box = (a0, a1, o0, o1) => ring([[a0, o0], [a1, o0], [a1, o1], [a0, o1]]);
/** `out` along one edge of the asphalt. */
const edge = (line, a) => { const i = Math.max(1, line.findIndex(([at]) => at >= a)), [[p, q], [r, s]] = [line[i - 1], line[i]]; return q + (s - q) * (a - p) / (r - p); };

/** All of it lies on the hills but for the strip along the stand, where they are lower than the road; without hills on the lawn. */
export const planeAvenue = s => s.shaped((x, z, groundAt) => (groundAt && standSurface(x, z)) ?? (groundAt?.(x, z) ?? 0) + campusReliefHeight(x, z), () => avenue(s), { layers: true });

function avenue(s) {
  const { south, north } = ASPHALT, [first, second] = OPENINGS, five = places => places.map(([u, v]) => fiveAt(u, v));
  s.clear(box(-10.4, 66, 4.2, 9.7), [PAINT.white]);      // the lines of today's road, which run askew to these edges
  s.area(PAINT.road, ring([...south, ...[...north].reverse()]));

  // The first opening climbs to the drive between two kerbs; two cars stand beside it.
  const west = [[first[0], 8.95], [12.5, 10.2], [13.2, 13], [14.2, 16.2]], east = [[first[1], 8.95], [17.9, 10.2], [18, 13], [18.6, 16.4]];
  s.area(PAINT.road, [...ring(west), ...five([[-36.2, -6.5], [-35.1, LANE_KERB], [-31.7, LANE_KERB]]), ...ring([...east].reverse())]);
  s.zebra(standAt(12.9, 10.75), standAt(17.7, 10.75), 1.1); s.zebra(standAt(43.2, 10.75), standAt(49.4, 10.75), 1.05); s.zebra(standAt(CROSSING, 5.95), standAt(CROSSING, 8.8), 1.5);
  s.hatch(ring([[16.7, 12.1], [17.8, 12.1], [18.1, 14.3], [17.2, 14.3]]), standAt(16.8, 12.2), standAt(17.8, 13.4), { step: .45, width: .1, paint: PAINT.yellow });
  s.bays(standAt(13.05, 11.9), standAt(14.75, 17.2), { deep: 1.15, pitch: 2.75, front: true, share: 1 });

  // Yellow lines along both edges, humps, and where to turn off for the car park of the stadium.
  const line = (side, by, from, to) => s.line([from, ...side.map(([a]) => a).filter(a => a > from && a < to), to].map(a => standAt(a, edge(side, a) + by)), { paint: PAINT.yellow, width: .1 });
  line(north, -.14, -9.9, first[0] - .2); line(north, -.14, first[1] + .2, second[0] - .2); line(north, -.14, second[1] + .2, 66); line(south, .14, -2.5, 66);
  for (const a of HUMPS) {
    const across = side => standAt(a, edge(side, a) + (side === south ? .3 : -.3));
    s.hump(across(south), across(north), 1.15);
    for (const by of [-.86, .86]) s.line([standAt(a + by, edge(south, a) + .35), standAt(a + by, edge(north, a) - .35)], { width: .13 });
  }
  s.word('비룡/주차장', standAt(.45, 7.75), standAt(-9, 7.55), { size: .56, high: 1.16, gap: .13, width: .1 }); s.arrow(standAt(-1.1, 7.75), standAt(-3.3, 7.65), { bend: -1, paint: PAINT.yellow });
  s.line([standAt(67.7, 4.25), standAt(69.3, 4.2)], { width: .24 });

  // Beds with a hedge, the brick walk with its squares, and the lawn between the walk and the drive.
  for (const [from, to] of HEDGE.parts) s.bed(box(from, to, HEDGE.near, HEDGE.far), PAINT.soil, .09);
  const { near, far, parts, west: { to: end, off } } = WALK, bend = [parts[0][0], parts[0][0] - 1.5];
  const shapes = parts.map(([from, to], n) => n ? [[from, near], [to, near], [to, far], [from, far]] : [[end, near + off], [bend[1], near + off], [bend[0], near], [to, near], [to + .2, far], [bend[0] + .5, far], [bend[1] + .4, far + off], [end, far + off]]);
  shapes.push([[.9, edge(north, .9)], [2.2, edge(north, 2.2)], [2.2, near], [bend[0], near], [.9, near + .25]], [[end, edge(north, end)], [end + 1.3, edge(north, end + 1.3)], [end + 1.3, near + off], [end, near + off]]);
  for (const shape of shapes) s.area(BRICK, ring(shape), LEVEL.paving);
  for (const shape of shapes.slice(0, 3)) for (const side of [shape.slice(0, shape.length / 2), shape.slice(shape.length / 2)]) s.strip(PAINT.kerb, ring(side), -.05, .05, LEVEL.bed);
  const square = (a, out) => { for (const [half, paint, y] of [[.25, PALE, LEVEL.fill], [.13, CORE, LEVEL.line]]) s.area(paint, box(a - half, a + half, out - half, out + half), y); }, middle = (near + far) / 2;
  for (const [from, to] of [[2.2, parts[0][1]], ...parts.slice(1)]) for (let a = from + .5; a < to - .3; a += .96) square(a, middle);
  for (let a = end + .5; a < bend[1] - .2; a += .96) square(a, middle + off);
  for (const [from, to] of [[19, 43.3], [49.7, 70.7]]) s.clear(box(from, to, far, 12.3), [PAINT.soil]);
  const [a, out] = ROUND.at, disc = (radius, many = 20) => Array.from({ length: many }, (_, k) => { const t = k / many * 2 * Math.PI; return standAt(a + Math.cos(t) * radius, out + Math.sin(t) * radius); });
  s.area(PAINT.slab, box(a - .4, a + .4, far, out - ROUND.radius + .2), LEVEL.paving); s.area(PAINT.kerb, disc(ROUND.radius), LEVEL.bed); s.area(PAINT.slab, disc(ROUND.radius - .14), LEVEL.fill);
  s.strip(SLATE, ring([[1.2, far + .7], [2.5, 15.2], [2.75, 16.05]]), -.42, .42, LEVEL.paving);

  // Down to the car park along the bollards, and a row of cars above the lawn.
  // The stone between them and the asphalt goes on from the uppermost row of the stand.
  const [, p, q, r] = SLOPE_TOP, turn = p[0] - .35, kerb = [[r[0] - .31, r[1] + .16], [q[0] - .3, q[1] + .19], [turn, edge(south, turn)]];
  s.area(PAINT.road, ring([south[0], [-8.8, 4.2], [-8.2, 3.3], [-10, .1], [-11.95, -3.6], [-13.1, -3.4], [-12.3, -8.4], [-11.4, -7.8], ...kerb]));
  s.area(EDGE, ring([...SLOPE_TOP.map(([a, out]) => [a, out]), ...kerb, south[1], south[2]]));
  s.area(PAINT.lot, box(BAYS.from - .2, BAYS.to + .2, BAYS.far - .1, BAYS.near + .08)); s.bays(standAt(BAYS.from, BAYS.near), standAt(BAYS.to, BAYS.near), { deep: BAYS.near - BAYS.far, front: true, share: 1 });
}
