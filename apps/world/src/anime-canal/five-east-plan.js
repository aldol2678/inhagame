import { BIKES, eastAt as at, farWall, LANDING, LOW_ROOF, PAVED, SHELTERS, SLABS, STAIRS, WAY_FROM, WAY_SOUTH, WING, YARD_BED } from './five-east.js';
import { KIND } from './ground-kinds.js';
import { LEVEL, PAINT, rounded } from './road-tools.js';

// The ground between the eastern wing of 5호관 and 60주년기념관 (five-east.js): the yard in the
// corner with its stairs, the lawn along the wall, the ground under the shelters, and the
// way of large pale slabs. The marks at its southern end are those of the photograph.

// Concrete in one piece, blue-grey, and the green coat of the low roof.
const DECK = Object.freeze({ kind: KIND.court, paint: '#ccd1d3' }), COAT = Object.freeze({ kind: KIND.court, paint: '#63ad6c' });
const ring = places => places.map(p => at(...p)), box = (u0, u1, v0, v1) => ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);

export function fiveEast(s) {
  const joint = (a, b) => s.line([at(...a), at(...b)], { paint: PAINT.edge, width: .07, y: LEVEL.bed });
  // The yard: pale slabs level with the doors, tan paving with the benches, the green coat of the low roof, and the stairs.
  s.area(DECK, ring(SLABS), LEVEL.paving); s.area(PAINT.sandstone, ring(PAVED), LEVEL.paving); s.area(COAT, ring(LOW_ROOF), LEVEL.paving);
  joint([-4.9, 1.75], [3.75, 1.75]); joint([-4.9, 3.6], [3.85, 3.6]); for (const u of [-1.9, 1.2]) joint([u, 0], [u, 5.35]);
  const [a, b, c, d] = STAIRS, middle = (p, q) => at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  s.steps(middle(a, b), middle(d, c), 3.2, { step: .36 });
  s.bed(ring(YARD_BED), PAINT.litter, .12); s.area(PAINT.sandstone, box(BIKES.from - .5, 4.6, 6.2, 7.5), LEVEL.lot);

  // The lawn at the foot of the wing with a gutter along it; beyond the hedge brown slabs under the shelters, and grass between them.
  const [north, south] = [WING, 9.02];
  s.area(PAINT.lawn, box(south, north, 0, 1.95), LEVEL.road);
  for (const [from, to] of [[south, LANDING.us[0]], [LANDING.us[1], north]]) s.line([at(from, .72), at(to, .72)], { paint: PAINT.edge, width: .12, y: LEVEL.bed });
  s.area(PAINT.wild, box(south, north, 1.95, WAY_FROM), LEVEL.road);
  for (const [u0, u1, v0, v1] of SHELTERS) s.area(PAINT.loam, box(u0 - .3, u1 + .3, v0 - .15, WAY_FROM), LEVEL.paving);
  s.area(PAINT.concrete, box(LANDING.us[0] - .9, LANDING.us[1], 2.1, WAY_FROM), LEVEL.paving);
  s.area(PAINT.concrete, box(LANDING.us[0] + .1, LANDING.us[1] - .1, .1, 2.1), LEVEL.paving);      // under the slab of the landing, so that no grass grows through it

  // The way: slabs with their joints up to the foot of 60주년기념관, tan brick before its doors.
  s.area(PAINT.flagstone, ring([[WAY_SOUTH, WAY_FROM], [WING, WAY_FROM], [66.9, 5.4], [66.9, 13.3], [33.5, 13.5], [WAY_SOUTH, 12.45]]), LEVEL.lot);
  for (let u = WAY_SOUTH + 2.5; u < 66; u += 2.5) joint([u, u > WING ? 5.8 : WAY_FROM], [u, farWall(u)]);
  joint([WAY_SOUTH, 9.2], [66.9, 9.2]);
  s.area(PAINT.blush, ring([[56.4, 11.8], [66.9, 11.8], [66.9, 13.3], [56.4, 13.35]]), LEVEL.paving);
  for (const [u, long] of [[59.4, 3.2], [63.2, 2.4]]) s.bed(rounded(box(u - long / 2, u + long / 2, 3, 4.9), .7), PAINT.litter, .12);

  // Its southern end is asphalt: a yellow box, and a blue bay with hatching at the foot of the tower.
  s.area(PAINT.road, ring([[4.6, 7.5], [4.6, 6.3], [WAY_SOUTH, 6.3], [WAY_SOUTH, 12.4], [4.9, 12.1]]));
  const mark = box(8.1, 11, 6.55, 7.35);
  s.outline(mark, { paint: PAINT.yellow, width: .12 }); s.hatch(mark, at(8.1, 6.55), at(11, 7.35), { step: .62, width: .09, paint: PAINT.yellow });
  s.area(PAINT.sign, box(8.4, 11.4, 10.3, 11.6), LEVEL.fill); s.outline(box(8.4, 11.4, 10.3, 11.6), { width: .1 }); s.hatch(box(10.5, 11.4, 10.3, 11.6), at(10.5, 10.3), at(11.4, 11.6), { step: .4, width: .08 });
}
