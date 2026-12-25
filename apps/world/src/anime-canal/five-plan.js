import { FIVE_BEDS, FIVE_RINGS, fiveAt as at, LANE_KERB } from './five-front.js';
import { LEVEL, PAINT, rounded } from './road-tools.js';

// The ground before 5호관: the one-way lane with its slanting bays, the beds below the
// walls, the tiled entrance with a crossing and stairs down to the avenue, the raised
// crossing at the mouth of the link road; and the court. Places are [u, v] along the
// street front and behind it (five-front.js), read off an aerial photograph that was
// laid flat on the plan. There the house, its lane and the café lie some two units
// farther back than in the game; everything here is measured from the wall.

const ring = places => places.map(([u, v]) => at(u, v)), box = (u0, u1, v0, v1) => ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
/** Grass or soil where the game has asphalt. */
const over = (s, paint, places, y) => { s.clear(places, [PAINT.road]); s.area(paint, places, y); };

/** Cars stand between the house and the lane, all of it one way to the north-west. */
export function fiveLane(s) {
  const K = LANE_KERB, away = u => at(u - 9, -4.5);
  // Behind the lane brown soil under the bushes; the short road beside the entrance is a stair here.
  over(s, PAINT.wild, box(21.4, 25.4, -13.25, -9.2));
  over(s, PAINT.soil, ring([[1.9, K], [45.4, K], [46.9, -8.1], [47.3, -9.2], [1.1, -9.2], [1.9, -8.2]]));
  over(s, PAINT.soil, ring([[-34.8, K], [-14, K], [-11.2, -7.3], [-8, -11.6], [-32.5, -11.6]]));
  s.area(PAINT.road, ring([
    [-36.2, -1.3], [-34.4, -1.1], [-34.3, -.35], [43.9, -.35], [45.6, -2], [45.6, K], [1.9, K], [1.9, -8.2], [-.6, -10.6], [-2.2, -13.9], [-6.6, -13.9], [-8, -11.6], [-11.2, -7.3], [-14, K], [-35.1, K], [-36.2, -6.5]
  ]));
  for (const [[u0, u1], [v0, v1]] of Object.values(FIVE_BEDS)) s.bed(box(u0, u1, v0, v1), PAINT.soil, .1);
  s.area(PAINT.concrete, box(43.95, 49.35, -.3, 4.65), LEVEL.bed);

  // From the north-west to the south-east. Fronts are one white line where the photograph shows one.
  s.bays(at(-30.9, -2.62), at(-17.38, -2.62), { deep: 2.05, pitch: 1.69, lean: 1.75, front: true, share: .95 });
  s.area(PAINT.sign, box(-15, -12.75, -4.35, -2.6), LEVEL.fill); s.hatch(box(-15, -12.75, -4.35, -2.6), at(-15, -4.35), at(-13.6, -2.6), { step: .5, width: .1 });
  s.bays(at(-12.75, -2.6), at(-9.85, -2.6), { deep: 1.75, pitch: 2.9, blue: [0], front: true, share: 1 });
  s.bays(at(7.25, -.6), at(15.05, -.6), { deep: 2.65, pitch: 1.56, lean: 1.7, front: true, share: .95 });
  const slant = { deep: 2.75, lean: 1.7 };
  for (const [from, to] of [[27.65, 28.2], [29.85, 30.4]]) {
    const strip = ring([[from, -.5], [to, -.5], [to + slant.lean, -.5 - slant.deep], [from + slant.lean, -.5 - slant.deep]]);
    s.area(PAINT.sign, strip, LEVEL.fill); s.hatch(strip, at(from, -3), at(from + 1, -1.6), { step: .5, width: .09 });
  }
  s.bays(at(28.2, -.5), at(29.85, -.5), { ...slant, pitch: 1.65, blue: [0], share: .3 }); s.bays(at(30.4, -.5), at(31.9, -.5), { ...slant, pitch: 1.5, blue: [0], share: .3 });
  s.bays(at(31.9, -.5), at(34.9, -.5), { ...slant, pitch: 1.5, share: 1 });
  s.bays(at(36.3, -1.42), at(45.3, -1.42), { deep: 1.3, pitch: 3, front: true, share: 1 });
  s.bays(at(45.35, -.6), at(48.15, -.6), { deep: 2.65, pitch: 1.4, share: 1 });
  s.park(ring([[26.3, -2.35], [26.3, -3.35], [28.4, -3.35], [28.4, -2.35]]), 1);

  // Lettering: only what could be read, for drivers going north-west.
  const one = { size: .32, high: 1.1, gap: .08, width: .062 };
  s.arrow(at(31.3, -4.5), at(28.8, -4.5)); s.word('일방/통행', at(33.25, -4.5), away(33.25), { size: .5, high: 1.15, gap: .14, width: .085 });
  s.arrow(at(13.9, -4.6), at(11.4, -4.6)); s.word('일방통행', at(14.75, -4.55), away(14.75), one);
  s.arrow(at(-.9, -5), at(-2.7, -5)); s.word('일방통행', at(0, -4.95), away(0), one);

  // Before the doors: tiles under the canopy with two yellow lines to feel, a crossing, a landing and stairs down to the avenue.
  const feel = { paint: PAINT.yellow, width: .17 };
  s.area(PAINT.tiles, box(17.85, 24.75, -4.4, -.05), LEVEL.paving); s.line([at(18.1, -4.24), at(24.6, -4.24)], feel); s.line([at(20.35, -3.3), at(24.5, -3.3)], feel);
  s.zebra(at(21.75, -4.5), at(21.75, K), 3.5, { step: .4, bar: .22 });
  s.area(PAINT.slab, box(19.9, 23.8, -7.4, K), LEVEL.paving); s.steps(at(21.85, -7.38), at(21.85, -9.4), 3.3, { step: .34 });
  s.area(PAINT.concrete, box(20.5, 23.2, -13.2, -9.4), LEVEL.paving);
  s.line([at(-7.4, -2.68), at(-3.55, -2.68)], feel);

  // The raised crossing between the lane and the avenue, with a yellow rim and white teeth on the side people come from.
  const table = box(-7.25, -3.95, -10.2, -3.75);
  s.area(PAINT.tiles, table, LEVEL.paving); s.outline(box(-7.1, -4.1, -10.05, -3.9), { paint: PAINT.yellow, width: .3 });
  s.zebra(at(-7.62, -4.1), at(-7.62, -7.35), .7, { step: .64, bar: .34, y: LEVEL.letter });
  // In the north-west the lane ends at pale paving, and steps lead down through the verge.
  s.area(PAINT.tiles, ring([[-36.7, -1.95], [-36.7, -6.5], [-43.6, -10.25], [-43.6, -5.45]]), LEVEL.paving);
  s.steps(at(-35.5, -6.35), at(-35.5, -10.6), 1.7, { step: .5 }); s.strip(PAINT.cobble, [at(-35.5, -10.55), at(-35.5, -16.9)], -.65, .65, LEVEL.paving);
}

/** The court nobody enters: a lane along the walls with cars, and a small wood in the middle. */
export function fiveCourt(s) {
  const wood = rounded(ring([[-15.6, 17.2], [29.7, 17.2], [29.7, 50], [-15.6, 50]]), 1.4);
  s.area(PAINT.lot, FIVE_RINGS[1].map(({ x, z }) => [x, z])); s.bed(wood, PAINT.litter, .2);
  s.strip(PAINT.soil, ring([[-14.6, 33], [2, 30], [12, 36], [28.6, 34]]), -.7, .7, LEVEL.fill);
  s.area(PAINT.concrete, box(29.95, 35.8, 45.5, 50.2), LEVEL.paving);
  s.bays(at(13.6, 11.2), at(-6, 11.2), { deep: 2.5, pitch: 1.3, blue: [-1], share: .85 }); s.bays(at(-8.4, 11.2), at(-14.4, 11.2), { deep: 1.2, pitch: 3, front: true });
  s.bays(at(29.85, 17.8), at(29.85, 44.6), { deep: 1.15, pitch: 2.95, front: true, share: .7 }); s.bays(at(35.8, 44.8), at(35.8, 34.6), { deep: 1.15, pitch: 2.9, blue: [0], front: true, share: .8 });
}
