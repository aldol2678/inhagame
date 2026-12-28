import { KIND } from './ground-kinds.js';
import { along, LEVEL, PAINT, rounded } from './road-tools.js';
import { COLLEGE_LOT, COLLEGE_SLOPE, FAR_LOT, sideAt as at, SLAB, YARD } from './side-lane.js';

// The ground of the lane beside C호관, of the yard with the trainer next to it, and of
// the lot between 6호관, the gym and the college (side-lane.js). The letters on the
// lane cannot be read in the photograph and are left out.

const TAR = Object.freeze({ kind: KIND.asphalt, paint: '#808186' }), SEAM = Object.freeze({ kind: KIND.asphalt, paint: '#9b999c' }), PALE = Object.freeze({ kind: KIND.court, paint: '#ded9cc' }), TEAL = Object.freeze({ kind: KIND.court, paint: '#5fc5b8' });
const ring = places => places.map(p => at(...p));

export function sideLane(s) {
  // Asphalt from the bushes along the house to the posts of the yard, with a seam of repairs along it.
  s.area(PAINT.lane, ring([[-12, 4.2], [-3.7, 3.75], [-2.4, 2.4], [-1.2, 1.2], [17.4, 1.2], [19.4, 2], [21.6, 2.5], [21.6, 5.5], [17, 5.8], [10.2, 6.2], [7.3, 6.5],
    [6.9, 7.8], [4.4, 8.2], [3.4, 9.1], [2.35, 9.75], [-2.8, 9.75], [-3.1, 9.2], [-5.4, 8.2], [-12, 7.4]]));
  s.strip(SEAM, ring([[-9, 7.4], [-4.9, 6.9], [-1.4, 6.1], [2.4, 5.2], [7.5, 4.5], [13.6, 3.4]]), -.13, .13, LEVEL.lot);
  s.bed(ring([[-1.1, .05], [17.3, .05], [17.3, 1.1], [-1.1, 1.1]]), PAINT.soil, .12);
  // Cars stand along the house and before a kerb across from it; the last place there is a blue one.
  s.bays(at(16.6, 1.3), at(-.9, 1.3), { deep: 1.15, pitch: 2.9, front: true });
  s.bays(at(10.4, 6.05), at(16.4, 5.7), { deep: 1.1, pitch: 2.95, front: true, blue: [0] });
  s.bed(ring([[9.9, 7.5], [10.2, 6.25], [17, 5.85], [23.4, 5.5], [23.6, 7.3], [10.6, 8.6]]), PAINT.litter, .14);
  s.outline(ring([[-1.4, 5.35], [5.2, 5.1], [5.2, 6.75], [-1.4, 7]]), { paint: PAINT.yellow, width: .13 });

  // Beds at both corners of the mouth, and the floor of the wood on both sides of the way that leads into it: a trodden one, without a kerb.
  s.area(PAINT.sand, ring([[7.3, 6.5], [10.2, 6.2], [9.8, 7.6], [9.9, 25], [6.9, 25], [6.9, 7.8]]));
  s.area(PAINT.litter, ring([[2.6, 11.6], [3.4, 9.9], [4.5, 8.5], [6.95, 8], [6.9, 36.5], [-1, 36.5], [-4, 31.6], [-3.6, 28.6], [-2, 24.7], [.1, 23.1], [.7, 17], [.9, 12.4]]), LEVEL.road);
  s.area(PAINT.litter, ring([[9.8, 7.6], [10.7, 8.7], [19, 8], [16, 36.5], [9.9, 36.5]]), LEVEL.road);
  s.bed(ring(rounded([[4.5, 8.35], [6.8, 8], [6.8, 10.2], [4.2, 10.4]], .6)), PAINT.soil, .14); s.bed(ring(rounded([[-5.4, 8.35], [-3.3, 9.3], [-3.5, 10.2], [-5.4, 10.3]], .5)), PAINT.soil, .14);
  s.area(PAINT.wild, ring([[-22, 8.5], [-5.6, 8.4], [-5.6, 11.2], [-11.1, 11.9], [-22, 11.7]]), LEVEL.road);

  // The yard: fresh dark asphalt, bays under the trees, others behind the slab, and the drive along the front of the next house.
  s.area(TAR, ring(YARD), LEVEL.lot); s.area(PAINT.lane, ring([[-4.55, 31.1], [-1.2, 31.6], [-.6, 62], [-3.6, 62]]), LEVEL.lot);
  const { us: [u0, u1], outs: [v0, v1] } = SLAB;
  s.area(PALE, ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), LEVEL.paving);
  s.bays(at(-.7, 22.4), at(-.7, 17), { deep: 2.4, pitch: 1.3, lean: -.9 }); s.line([at(.4, 11.9), at(-.6, 17)]); s.line([at(.4, 11.9), at(-.3, 11.6)]);
  s.bays(at(-12.1, 12), at(-21, 12), { deep: 2.5, pitch: 1.35 });
  s.bays(at(-9.5, 17), at(-9.5, 20.6), { deep: 2.25, pitch: 1.8, blue: [0, 1], share: 0 });
  // A broad blue band leads along the foot of the stairs, with a pale landing at its end.
  s.area(PAINT.sign, ring([[-7.1, 17.6], [-5.95, 17.6], [-5.95, 29], [-7.1, 29]]), LEVEL.fill); s.area(PALE, ring([[-7.1, 29.1], [-5.2, 29.1], [-5.2, 31], [-7.1, 31]]), LEVEL.paving);
}

/** Between the houses of the college: the lane with its green strip for people along 3호관, and the cars before 1호관. */
export function collegeYard(s) {
  const f = along(...COLLEGE_SLOPE), g = along(...COLLEGE_LOT), of = (line, places) => places.map(p => line.at(...p));
  s.area(PAINT.lane, of(f, [[-2.4, 4.6], [.6, 3.3], [19.8, 3.3], [19.8, -16], [24.7, -16], [24.7, 2.4], [32.4, 2.4], [33.2, 3.4], [46, 5.4], [46, 10.6], [-.4, 10.9]]));
  s.bed(of(f, [[1.6, .1], [17.4, .1], [17.4, 1.05], [1.6, 1.05]]));
  s.area(TEAL, of(f, [[1.6, 1.25], [19.6, 1.25], [19.6, 3.15], [1.6, 3.15]]), LEVEL.paving); s.area(TEAL, of(f, [[24.9, .2], [32.2, .2], [32.2, 2.2], [24.9, 2.2]]), LEVEL.paving);
  s.zebra(f.at(19.9, 2.2), f.at(24.6, 1.3), 1.9); s.zebra(f.at(32.9, 1.2), f.at(38.4, 1.2), 1.9);
  // Two rows of cars back to back with young trees between them; a grove with dark red shrubs at the corner.
  s.area(PAINT.lot, of(g, [[-8.4, 2.2], [29, 2.2], [29, 16.4], [6.8, 16.4], [4.4, 8.4], [-6.6, 8.4]]), LEVEL.lot);
  s.bed(of(g, [[9.4, .2], [29, .2], [29, 1.7], [9.4, 1.7]])); s.bed(of(g, [[-3.6, .2], [.4, .2], [.4, 1.7], [-3.6, 1.7]])); s.bed(of(g, rounded([[9.4, 9.4], [28, 9.4], [28, 10.7], [9.4, 10.7]], .5)));
  s.bays(g.at(9.8, 6.9), g.at(27.6, 6.9), { deep: 2.35, pitch: 1.27, share: .9 }); s.bays(g.at(24, 13.2), g.at(9.8, 13.2), { deep: 2.35, pitch: 1.27, share: .8 });
  s.bays(g.at(-7.4, 6.6), g.at(-1.6, 6.6), { deep: 1.05, pitch: 2.9, front: true, share: 1 });
  s.bed(of(g, rounded([[-6.8, 9], [3.8, 9], [6.4, 16.6], [5.4, 19], [-7.4, 19]], .8)), PAINT.litter, .16);
}

export function farLot(s) {
  const { ring: lot, hedge, porch, gym } = FAR_LOT;
  s.area(PAINT.lot, lot, LEVEL.road);
  s.bays(...hedge, { deep: 2.4, pitch: 1.3, share: 1 }); s.bays(...porch, { deep: 2.4, pitch: 1.27, share: .9 }); s.bays(...gym, { deep: 2.3, pitch: 1.3, blue: [-1], share: 1 });
  s.bed([[138.2, -70], [131.7, -66.6], [131.2, -67.6], [137.6, -71]], PAINT.soil, .14);
}
