import { HALL_LANE, HALL_ROAD, YARD_BED } from './campus-ways.js';
import { KIND } from './ground-kinds.js';
import { DREAM_TERRACE, DREAM_YARD, dreamAt } from './house-annexes.js';
import { LEVEL, PAINT, along, beside, curve, rounded } from './road-tools.js';
import { hallAt } from './student-hall.js';

// The square before the student hall, the road at its southern end, the lane behind
// the house and the little wood across the road, read off two aerial photographs of
// November that were laid flat on the plan; the two agree within a metre. There the
// road lies one to two metres south of where the open map has it. The guide follows
// the map, so everything on the road is laid half way between the two. What stands
// at a house follows the house of the game.

/** The planted island between the yard beside 드림센터1 and the road. */
const YARD_ISLAND = [[144, -23.7], [151, -27.1], [149.4, -30.7], [143.3, -30]];
/** Between the back of the student hall and its lane, clear of the way to the rear door. */
const HALL_GARDEN = [[150.4, -12], [152.8, -7.6], [155.2, -9], [153.3, -12.4]];

const HALF = 1.95, LANE = 1.15, YELLOW = { paint: PAINT.yellow };
const steps = '소/방/차/전/용';                  // one letter behind the other, the first one farthest from the reader

/** Under all of it there is no lawn, neither on the flat nor on the low hump of the game's ground here. */
const OLD_LAWN = [[131.6, -35.2], [131.9, -33], [136.4, -23.9], [138.9, -21.2], [144, -20.6], [153.4, -26.6], [156.1, -28.6], [158.2, -29.6], [158.4, -40.4], [152, -46.4], [140, -46], [133, -40.4]];

/** A place in metres in the frame of the house, on the campus. */
const at = (x, z) => { const place = hallAt(x, z); return [place.x, place.z]; }, field = ring => ring.map(place => at(...place));
/** Between the asphalt of the square and the plane trees runs a strip of brick: both of its edges. The game has a promenade twice as wide there, which gives way. */
const STRIP = [[[-40, 30.2], [-34.9, 30.3], [-21.5, 31.1], [-8.6, 32.6], [5.3, 33.2], [18.7, 33.5], [31.6, 33.6], [36.1, 33.5]], [[-40, 32.4], [-34.9, 32.8], [-21.5, 33.6], [-8.6, 34.9], [5.3, 35.6], [18.7, 35.9], [31.6, 36.4], [36.3, 36.5]]];
const PROMENADE = [{ kind: KIND.brick, paint: '#cd957c' }, { kind: KIND.plaza, paint: '#d9ccb0' }];

function square(s) {
  const [start, ...rest] = HALL_ROAD, north = beside(HALL_ROAD, -HALF + .1), [inner, outer] = STRIP;
  s.clear(field([[-40, 25.5], [-8.6, 28], [19, 28], [31.6, 29.4], [38.6, 28.6], [39.6, 37], [18.7, 37], [-8.6, 36], [-40, 33.4]]), PROMENADE);
  s.area(PAINT.lane, [north[0], [124.7, -8.4], ...field([...inner, outer.at(-1), [36.3, 37.4], [37.4, 39.3], [37.4, 29.6], [38.3, 28.9], [38.3, 27.2], [28.4, 26.5], [20.8, 26.5], [6, 15], [-14, 13], [-35.5, 1.5]]), [143, -10.6], [145.4, -13.6], [143.9, -17.2], ...north.slice(1, 4).reverse()], LEVEL.road);
  s.area(PAINT.brick, field([...inner, ...[...outer].reverse()]), LEVEL.road);
  s.strip(PAINT.road, [along(start, rest[0]).at(6), ...rest.slice(0, 4), [153.4, -25.1]], -HALF, HALF, LEVEL.lot);
  // Up to the terrace, the entrance and the bed of 드림센터.
  s.area(PAINT.road, [[125.9, -11.3], [128.6, -12.4], [134, -15.4], [141.5, -19.4], [144, -20.6], [138.9, -21.2], [133.7, -17.7], [127.2, -14.5], [126, -13]], LEVEL.lot);
  // A yellow line leads from the stair beside the tall end around two bays for disabled people and on to the road.
  s.line([at(-39.5, 4.4), at(-39.4, 12.7), at(-55.3, 12.6), at(-55.2, 33.6)], { ...YELLOW, width: .13 });
  s.bays(at(-39, 6.1), at(-45.8, 6.1), { deep: 2.2, pitch: 1.7, blue: [0, 1], share: 0 });
  for (const out of [0, .2]) s.line(beside([[129, -15.1], [133.6, -17.5]], out), { ...YELLOW, width: .07 });
  s.word('차량진입금지', [125.4, -11.75], [124.9, -12.62], { size: .5, high: 1.3, gap: .26, paint: PAINT.yellow });
  // The place for the fire brigade; the white words inside it could not be read on any photograph.
  s.fire([[133.3, -15.45], [134.6, -13.35], [139.6, -15.95], [138.3, -18.65]], [144, -20], { words: '' });
  s.word('119', [135, -15], [139, -17.32], { size: .4, high: .8, gap: .15, width: .12, paint: PAINT.yellow });
  const sign = Array.from({ length: 17 }, (_, k) => [138 + Math.cos(k * Math.PI / 8) * .5, -16.95 + Math.sin(k * Math.PI / 8) * .5]);
  s.line(sign, { ...YELLOW, width: .13, y: LEVEL.letter }); s.line([sign[6], sign[14]], { ...YELLOW, width: .13, y: LEVEL.letter });
  s.word(steps, [136.95, -18.35], [141.5, -20.75], { size: .62, high: .92, gap: .1, paint: PAINT.yellow });
  s.hump([141.5, -17.25], [139.85, -20.25], .62);
  s.arrow([146.3, -21.15], [143.4, -19.9], { crossed: true });
  // Nobody may stop beside the tall end: three thin lines and slanting ones behind them.
  const edge = along([142.9, -17.7], [147.9, -20]);
  for (const out of [0, -.17, -.34]) s.line([edge.at(0, out), edge.at(edge.length, out)], { ...YELLOW, width: .07 });
  for (let u = .5; u < edge.length - .5; u += .74) s.line([edge.at(u, -.36), edge.at(u + .5, -1.3)], { ...YELLOW, width: .09 });
}

/** Dark red asphalt with yellow lines leads on to the college. */
function redRoad(s) {
  const from = [152.7, -24.75], way = [from, ...HALL_ROAD.slice(5), [168.4, -33]], f = along(from, HALL_ROAD[5]), g = along(HALL_ROAD[5], HALL_ROAD[6]);
  s.strip(PAINT.maroon, way, -HALF, HALF, LEVEL.paving);
  for (const out of [-HALF + .12, 0, HALF - .12]) s.line(beside(way, out), { ...YELLOW, width: out ? .1 : .13 });
  s.line([f.at(.15, -HALF + .1), f.at(.15, -.1)], { width: .3, y: LEVEL.letter });
  s.hump(f.at(2.5, HALF), f.at(2.5, -HALF), 1.05); s.zebra(g.at(8, -HALF + .2), g.at(8, HALF - .2), 1.7);
}

/** The lane behind the house, a long place for the fire brigade between two bumps. */
function lane(s) {
  const k = along(HALL_LANE[2], HALL_LANE[3]), half = LANE - .2;
  s.strip(PAINT.lane, HALL_LANE, -LANE, LANE, LEVEL.lot);
  s.zebra([148.1, -19.55], [152.2, -21.7], 1.15, { step: .6, bar: .3 });
  s.outline([k.at(.1, -half), k.at(5.3, -half), k.at(5.3, half), k.at(.1, half)], { ...YELLOW, width: .1 });
  s.word(steps, k.at(2.7), k.at(9), { size: .52, high: .84, gap: .07, paint: PAINT.yellow });
  s.bump(k.at(5.7, -LANE + .1), k.at(5.7, LANE - .1), .34); s.bump([149.75, -17.9], [151.85, -17.55], .34);
  // Pale paving at the foot of the tall end, a small garden behind the house, asphalt before the library of the college.
  s.area(PAINT.concrete, [[143.9, -17.2], [145.4, -13.6], [147.6, -14.2], [150.5, -12.2], [152.3, -13.5], [149.7, -17.5], [149, -19.3], [147.9, -18.8]], LEVEL.paving);
  s.strip(PAINT.leaves, [[149.9, -19], ...HALL_LANE.slice(1, 3)], -LANE - 1.3, -LANE, LEVEL.bed);
  s.bed(HALL_GARDEN, PAINT.leaves, .12);
  s.area(PAINT.lot, [[159.6, -8.4], [164.4, -1], [166.3, -4], [176, -9.4], [173.5, -14], [163.8, -8.7], [161.5, -9.8]]);
  const wall = along([166.6, -4.6], [175.4, -9.4]);
  for (let u = .3; u < 8.4; u += 1.5) s.park([wall.at(u + 1.2, .2), wall.at(u, .2), wall.at(u, 2.6), wall.at(u + 1.2, 2.6)]);
  // Pines on fallen needles and leaves between that and the road.
  s.area(PAINT.leaves, [[152, -22.4], [151.4, -20.8], [151.9, -17.6], [154, -15.1], [157.9, -11.2], [159.5, -8.6], [161.5, -9.8], [163.8, -8.7], [173.5, -14], [172.4, -31.6], ...beside(HALL_ROAD.slice(4), -HALF).slice(1).reverse(), [153.6, -23.2]], .03);
}

/** Across the road, beside 드림센터: a yard under orange zelkovas. */
function yard(s) {
  s.clear(OLD_LAWN, [PAINT.wild]);
  const { x, z, radius } = YARD_BED, wall = along([136.4, -23.9], [131.9, -33]);
  s.area(PAINT.yard, [[138.9, -21.2], [144, -20.6], [153.4, -26.6], [151.7, -27.9], [150.2, -33.7], [147.6, -35.5], [136, -36.7], [131.6, -35.2], [131.9, -33], [135.5, -23.7], [136.2, -22.3], [137.7, -21]], LEVEL.road);
  s.area(PAINT.leaves, [[151.7, -27.9], [153.4, -26.6], [156.1, -28.6], [163.9, -32.8], [163.1, -34.8], [158.4, -40.4], [159, -42.8], [152, -46.4], [140, -46], [133, -40.4], [131.6, -35.2], [136, -36.7], [147.6, -35.5], [150.2, -33.7]], .03);
  s.bed(rounded(YARD_ISLAND, .6), PAINT.leaves, .14); s.bed(curve([x, z], radius, 0, 337.5, 15), PAINT.leaves, .18);
  // Before both doors grey slabs, at the corner and along the wall shrubs in beds; two cars stand beside them.
  const { us: [from], set, end } = DREAM_TERRACE, back = (u, out) => { const place = DREAM_YARD.at(u, out); return [place.x, place.z]; };
  s.area(PAINT.cobble, [[127.2, -14.5], dreamAt(from, end[1][1]), dreamAt(from, set), dreamAt(.95, -4.6), [133.3, -19.45], [133.7, -17.7]], LEVEL.paving);
  s.bed(rounded([[134.1, -18], [138.5, -20.6], [138.6, -21.6], [136.5, -23.3], [135.7, -20.8], [133.8, -19.7]], .35), PAINT.leaves, .14);
  s.bed([back(0, 0), back(1.2, 1.3), back(4.1, 2.1), back(9.8, 2.1), back(9.8, 0)], PAINT.leaves, .1);
  s.area(PAINT.cobble, [back(9.9, 2.1), back(14, 2.1), back(14, 0), back(13.7, 0), back(13.7, -.9), back(10.1, -.9), back(10.1, 0), back(9.9, 0)], LEVEL.paving);
  s.area(PAINT.leaves, [back(14, 0), back(14, 2.1), [136.4, -23.7], [135.6, -20.7]], LEVEL.paving);
  for (const u of [5.4, 8.2]) s.park([wall.at(u, -.15), wall.at(u, -1.15), wall.at(u + 2.4, -1.15), wall.at(u + 2.4, -.15)]);
  const kerb = along(YARD_ISLAND[0], YARD_ISLAND[1]);
  for (const u of [1.6, 4.9]) s.park([kerb.at(u, -.35), kerb.at(u, -1.35), kerb.at(u + 2.4, -1.35), kerb.at(u + 2.4, -.35)]);
}

export function studentSquare(s) { yard(s); square(s); redRoad(s); lane(s); }
