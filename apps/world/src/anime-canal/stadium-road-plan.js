import { KIND } from './ground-kinds.js';
import { LEVEL, PAINT, rounded } from './road-tools.js';
import { SPORT } from './sports-ground.js';
import { ACROSS, BAND, BEDS, CAR_SPOTS, CORNER_BED, CROSSING, ENDS, GARDEN_BAYS, HATCHED, ISLAND, LONG_BAYS, onRoad, POINTED_BED, RED_STRIP, ROWS } from './stadium-road.js';

// Paint of the road between the library and the stadium (places: stadium-road.js).

const BAY = Object.freeze({ kind: KIND.asphalt, paint: '#5fa588' }), CREAM = Object.freeze({ kind: KIND.marking, paint: '#ecdfae' });
const ring = places => places.map(([u, out]) => onRoad(u, out)), box = (u0, u1, o0, o1) => ring([[u0, o0], [u1, o0], [u1, o1], [u0, o1]]);

export function stadiumRoad(s) {
  const { back, foot, front, middle, line, long, strip } = ACROSS, { lot, bays, south } = ENDS, yellow = { paint: PAINT.yellow, width: .1 };
  s.area(PAINT.road, ring([[3, -3], [lot, -3.12], [lot, front], [south, front], [south, line], [3, line]]));      // the lot beside the garden ends at a low kerb (fountain-plan.js)
  s.clear(box(79, 82, -2.2, 2.2), [PAINT.white]);
  s.area(PAINT.lot, box(lot, bays, back, front)); s.area(PAINT.lot, box(.8, HATCHED[1][3][0], line, long)); s.area(PAINT.cement, box(HATCHED[1][3][0], south, line, strip));
  s.area(PAINT.lot, box(HATCHED[1][0][0], HATCHED[1][3][0], long, strip)); s.area(SPORT.crimson, box(...RED_STRIP, long, strip));

  // Along the wall: groups of bays, most of them green, a bed with a ginkgo between every two.
  for (const [from, to, many, floor] of ROWS) {
    if (floor === 'green') s.area(BAY, box(from, to, foot, front), LEVEL.paving);
    s.bays(onRoad(from, foot), onRoad(to, foot), { deep: front - foot, pitch: (to - from) / many, front: floor === 'green', blue: floor === 'blue' ? [0, 1] : [], share: floor === 'green' ? .36 : .85 });
  }
  for (const [from, to] of BEDS) s.bed(box(from + .1, to - .1, back + .15, front - .2), PAINT.litter, .09);
  s.strip(PAINT.slab, [onRoad(14.4, back), onRoad(47.1, back)], -1.05, 0, LEVEL.lot);
  s.clear(box(...GARDEN_BAYS, back, front), [PAINT.lawn]); s.area(PAINT.lot, box(...GARDEN_BAYS, back, front)); s.bays(onRoad(GARDEN_BAYS[0], foot), onRoad(GARDEN_BAYS[1], foot), { deep: front - foot, pitch: 1.4, share: 1 });

  // The mouth of the drive.
  s.area(PAINT.pavement, ring(BAND), LEVEL.paving); s.area(PAINT.soil, ring(POINTED_BED), LEVEL.paving); s.bed(rounded(ring(ISLAND), .4), PAINT.lawn, .14);
  const stripes = (p, q, deep) => { s.strip(CREAM, [p, q], -deep / 2, deep / 2, LEVEL.fill); s.zebra(p, q, deep, { bar: .3, step: .62, y: LEVEL.line }); };
  stripes(onRoad(...CROSSING.from), onRoad(...CROSSING.to), CROSSING.deep);

  // The middle, what is written on both lanes, a frame that is kept free, humps and a crossing.
  const dashes = { paint: PAINT.yellow, dash: 1.45, gap: 1.52 };
  s.dashes(onRoad(1.5, middle), onRoad(16, middle), dashes); s.dashes(onRoad(23.5, middle), onRoad(72, middle), dashes);
  for (const [u, way, out] of [[3.5, 1, 1.25], [8.6, -1, -1.5], [62.6, 1, 1.1], [66.7, -1, -1.4]]) { const to = onRoad(u + way * 20, out); s.limit(20, onRoad(u, out), to, { radius: .8 }); s.word('천천히', onRoad(u + way * 1.75, out), to, { size: .6 }); }
  s.fire(box(16.5, 23, -1.75, 1.65), onRoad(60, middle), { words: '', band: .34 });      // what is written in it cannot be read in any picture
  s.hump(onRoad(-.8, -2.2), onRoad(-.8, 3), 2); s.zebra(onRoad(69.1, middle + .15), onRoad(69.1, line - .1), 1.5); stripes(onRoad(70.5, middle + .05), onRoad(70.5, line), 1.1);

  // Towards the stadium: long bays for coaches, cars across them, and the two hatched places.
  s.line([onRoad(HATCHED[0][0][0], line), onRoad(HATCHED[1][2][0], line)]);
  const { from, pitch, many, coach } = LONG_BAYS, end = from + pitch * many;
  for (let k = 0; k <= many; k++) s.line([onRoad(from + pitch * k, line), onRoad(from + pitch * k, long)]);
  s.line([onRoad(from, long - .05), onRoad(end, long - .05)]);
  s.coach(box(from + pitch * coach, from + pitch * (coach + 1), line, long), 'white');
  for (const u of CAR_SPOTS) s.park(box(u - .65, u + .65, strip - .06, line + .06), 1);
  for (const area of HATCHED) { const place = ring(area), [low, high] = [Math.min, Math.max].map(pick => pick(...area.map(([u]) => u))); s.outline(place, yellow); s.hatch(place, onRoad(low, line), onRoad(low + 2, line + 2.6), { ...yellow, step: high - low > 7 ? .82 : .7 }); }
  const { us, outs } = CORNER_BED; s.bed(rounded(box(...us, ...outs), .9), PAINT.litter);
  // Behind the kerb: brown soil up to the fence of the tennis lawn.
  s.area(PAINT.litter, box(43.6, 76.9, strip, 5.7)); s.strip(PAINT.kerb, [onRoad(.8, strip), onRoad(76.9, strip)], -.12, 0, LEVEL.paving);
}
