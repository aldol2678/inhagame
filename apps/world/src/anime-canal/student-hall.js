import { studentConnectedFrame } from '../student-center-frame.js';

// 학생회관 above the two floors people walk through, read from nine photographs of 2025
// and 2026 whose cameras were solved together: five storeys of decks that step back
// towards the square of 비룡탑, the tall end with its half round front, the open stair
// that winds around a pink wall in three landings, and the wing beside it. What lies
// before the house up to the terrace is planned in student-front.js.
//
// Places are metres in the frame of the building (x along its front, z towards the
// pond), heights campus units above its floor. The house of the game is eight metres
// longer than the real one and stands six to eight metres nearer to the pond: places in
// between are stretched along the front, and the stair is pushed together by up to three
// metres. The lower galleries reach one and a half metres farther out at the south-western
// end than they do, because the stair hall of the game's upper floor lies behind them.

/** Where a deck begins, the floor on it, the top of its parapet. The terrace is that of the game. */
export const TIER = Object.freeze({
  terrace: [1.5, 2.0225, 2.55], third: [4.42, 4.76, 5.3], fourth: [6.45, 6.8, 7.4], fifth: [8.15, 8.95, 9.5], top: [10.4, 12.75, 13.15], wing: [5.73, 8.6, 9]
});
const frame = studentConnectedFrame();
/** A place of the building on the campus, and a place of the campus in the building. */
export const hallAt = (x, z) => { const [a, , b] = frame.toWorld([x, 0, z]); return { x: a, z: b }; };
export const hallOf = (x, z) => { const [a, , b] = frame.toLocal([x, 0, z]); return [a, b]; };

// ------------------------------------------------------------- the open stair --

const TIP = [7.15, 25.6], OUT = [-.6965, .7176];
/** The frame of the stair: `s` metres out along the pink wall, from the middle of the upper landing; `t` metres to its south-western side. */
export const spiralAt = (s, t) => [TIP[0] + OUT[0] * s - OUT[1] * t, TIP[1] + OUT[1] * s + OUT[0] * t];
export const spiralOf = (x, z) => [OUT[0] * (x - TIP[0]) + OUT[1] * (z - TIP[1]), -OUT[1] * (x - TIP[0]) + OUT[0] * (z - TIP[1])];
/** The pink wall: half as thick, where it ends in the house, its top; and its outer end between two heights, farther out the lower it stands. */
export const PINK = Object.freeze({ half: .4, inner: -14.7, high: 10.7, tips: Object.freeze([[-.6, 3.42, 6], [3.42, 5.42, 5.2], [5.42, 7.65, 2.6], [7.65, 10.7, 0]].map(Object.freeze)) });
/** Flights run between these two distances from the wall, on both of its sides; the landings are half round. */
export const FLIGHT = Object.freeze([.4, 3]), ROUND = 3.1;
/** The landings from below: the middle of the round, underside, floor and top of the parapet; and the flights that lead on into the house as [from, to, the floor they reach]: up on the south-western side, down on the other. */
export const LANDINGS = Object.freeze([
  { at: 5.2, under: 3.42, floor: 3.81, top: 4.4, up: [2.6, -1.6, 4.76], down: [2.6, -4, 2.0225] },
  { at: 2.6, under: 5.42, floor: 5.85, top: 6.4, up: [1.4, -2.8, 6.8], down: [1.4, -3.2, 4.76] },
  { at: 0, under: 7.65, floor: 8, top: 8.6, up: [0, -4.2, 8.95], down: [0, -4.8, 6.8] }
].map(Object.freeze));
/** The outline of a landing from its north-eastern corner around its front to the south-western one, `by` metres inside its edge. */
export const landingRing = ({ at, up: [from] }, by = 0, steps = 12) => {
  const r = ROUND - by, arc = Array.from({ length: steps + 1 }, (_, k) => { const a = (k / steps - .5) * Math.PI; return spiralAt(at + Math.cos(a) * r, Math.sin(a) * r); });
  return from === at ? arc : [spiralAt(from, -r), ...arc, spiralAt(from, r)];
};

// ----------------------------------------------------------------- the decks --

const P = (s, t) => spiralAt(s, t), MOUTH = [...FLIGHT].reverse();
/** Where a flight of the stair arrives: the two corners of its last step, seen from the deck on its left and its right. */
const arrival = (s, side) => (side > 0 ? FLIGHT : MOUTH).map(t => P(s, t * side));
/** The back of the house from the tall end to the passage: the edge of the third floor, whose walls stand on the ground but where people walk out of the rooms. */
export const BACK = [[-38.4, -14.4], [-44.5, -14.4], [-44.5, -18.6], [-29.6, -18.6], [-29.6, -20.6], [-19.9, -20.6], [-19.9, -29], [22.9, -29], [22.9, -26.8], [25.3, -26.8], [25.3, -20.3], [30.3, -20.3], [30.3, -4.5], [41.6, -4.5], [41.6, 6]];
/** Rings of the decks. They begin at the wing and follow the front to the tall end; `open` numbers the edges where a flight arrives, `inner` those that lie in other parts of the house. */
export const THIRD = Object.freeze({
  ring: [[17, 23.7], ...arrival(-3.2, -1), P(-4, 0), ...arrival(-1.6, 1), [4.8, 20.4], [-7.2, 19.9], [-16.1, 4.1], [-25, -1], [-38.4, -1.4], ...BACK, [16.2, 6]], open: [1, 4], inner: [2, 3, 10, 11, 24, 25, 26]
});
export const FOURTH = Object.freeze({
  ring: [[17, 23.7], ...arrival(-4.8, -1), P(-4.8, .4), ...arrival(-2.8, 1), [6.1, 20.4], [2.5, 20.3], [-18.9, -.2], [-20.3, -1.5], [-38.4, -1.9], [-38.4, -14.2], [-44.5, -14.2], [-44.5, -17.3], [-38.9, -16.6], [-37.8, -18.1], [2.6, -20], [13.8, -18.4], [34.6, 1.6], [33.7, 6.8], [15.9, 6.2]], open: [1, 4], inner: [2, 3, 11, 12, 17, 18, 19, 20]
});
/** The fifth lies before the wall of the top floor; behind their south-western halves both walls are one. */
export const FIFTH = Object.freeze({ ring: [...arrival(-4.2, 1), [11, 17.3], [-12.5, -5.6], [-10.8, -4.3], [4.9, -4.7], [15.2, 6.2], [17.1, 14.8]], open: [0], inner: [3, 4, 5, 6, 7] });
export const TOP = [[33.7, 6.8], [15.2, 6.2], [4.9, -4.7], [-10.8, -4.3], [-12.5, -5.6], [-38.4, -5.6], [-38.4, -10], [-32.3, -10.3], [-32.2, -13.4], [-28.1, -17], [-.4, -16.9], [13.8, -18.4], [34.6, 1.6]];
/** The walls behind the decks, from the stair to the tall end: on the terrace, on the third and on the fourth floor. */
export const WALLS = Object.freeze({
  terrace: [[-14.5, 3.4], [-20.4, .5], [-22.3, -1.5], [-29.6, -1.5], [-29.6, -3.9], [-35.4, -3.9]],
  third: [[16.2, 16.1], [6.4, 16.1], [-.5, 14.4], [-18.3, -3.4], [-38.4, -3.6]], fourth: [[17.4, 11], [7.1, 10.9], [-11, -7.5], [-38.4, -8.4]]
});
/** Bands of darker slabs across the decks: a place on each, its direction, and the two lines it runs between. On the third they lead out from the pillars, on the fourth they follow the pillars both ways. */
const OUTWARD = [-1, 1], [, , T0, T1] = WALLS.third, [, G0, G1, G2] = WALLS.fourth, edge = ({ ring }, i) => [ring[i], ring[i + 1]];
export const BANDS = Object.freeze({
  third: [[[-3.95, 10.95], OUTWARD, [T0, T1], edge(THIRD, 7)], [[-11.44, 3.46], OUTWARD, [T0, T1], edge(THIRD, 7)], [[-18.5, -3.6], OUTWARD, [T0, T1], edge(THIRD, 8)]],
  fourth: [
    [[4.9, 0], [0, 1], [G0, G1], edge(FOURTH, 6)], [[-3.3, 0], [0, 1], [G0, G1], edge(FOURTH, 7)], [[-11.1, 0], [0, 1], [G1, G2], edge(FOURTH, 7)], [[-18.8, 0], [0, 1], [G1, G2], edge(FOURTH, 7)], [[-25.9, 0], [0, 1], [G1, G2], edge(FOURTH, 9)],
    [[0, 10.3], [1, 0], [G0, G1], edge(FOURTH, 7)], [[0, 3.4], [1, 0], [G0, G1], edge(FOURTH, 7)]
  ]
});
/** Behind the top floor a gallery at the level of the fifth one lies over that of the fourth; both end at the stair tower. */
export const BEHIND = Object.freeze({ ring: [[-38.4, -10], [-38.4, -14.2], [-44.5, -14.2], [-44.5, -17.3], [-38.9, -16.6], [-37.8, -18.1], [5.6, -20.1], [1.4, -16.9], [-28.1, -17], [-32.2, -13.4], [-32.3, -10.3]], inner: [0, 1, 6, 7, 8, 9, 10], heights: [8.15, 8.75, 9.65] });
/** The room at the head of the stairs, and the piers beside it: between them the terrace goes on to the doors of the cafeteria. */
export const CORNER = [[-4, 13.4], [-4, 17.8], [3.3, 18.7], [4.9, 17.2], [4.9, 13.4]], PIERS = [[-8.1, 11], [-11.7, 7.2]];

// ------------------------------------------------------- the wing and the ends --

export const WING = [[15.6, 12.4], [15.9, 22.6], [20.6, 27.3], [37.8, 27.1], [48.1, 37.6], [67.2, 37.6], [66.9, 26.1], [72.9, 26.1], [72.6, 19.3], [66.2, 19.3], [66.2, -1.9], [41.6, -1.7], [41.6, 8], [33.6, 7.4], [33.7, 6.8], [15.2, 6.2]];
/** Closed down to the ground: behind the terrace at the tall end, between the pink stair and the passage with a shop set back under the wing, and beyond the passage. */
export const WEST = [[-29.6, -3.9], [-38.4, -3.9], [-38.4, -14.4], [-44.5, -14.4], [-44.5, -18.6], [-29.6, -18.6]];
export const MIDDLE = [[16, 11.45], [16.2, 22.4], [20.8, 26.9], [23.7, 26.85], [23.7, 24], [28.6, 24], [28.6, 11.45]];
export const EAST = [[38.2, 1.2], [41.6, 1.2], [41.6, -1.7], [66.2, -1.9], [66.2, 19.3], [72.6, 19.3], [72.9, 26.1], [64.8, 26.1], [48.4, 24.2], [38.2, 12.2]];
/** A small annexe behind the tall end, and the lower part beside it. */
export const ANNEXE = Object.freeze({ tall: [[-44.5, -18.6], [-40.3, -18.6], [-40.3, -21.3], [-44.5, -21.3]], low: [[-40.3, -18.6], [-38.2, -18.6], [-38.2, -20.9], [-40.3, -20.9]], heights: [5.2, 2.6] });
/** Under the slanted front of the wing: `t` metres along it from the passage, `by` metres behind it. */
export const slantAt = (t, by) => [37.8 + .7003 * t + .7139 * by, 27.1 + .7139 * t - .7003 * by];
/** An open gallery between the wing and the ground, beyond the passage: its ring, underside, floor and top of its parapet. Before the shop the wing's wall ends lower than the wing. */
export const GALLERY = Object.freeze({ ring: [slantAt(6.8, 1), [37.82, 25.7], [38.2, 12.2], [48.4, 24.2], slantAt(6.8, 3.1)], open: [4], inner: [2], heights: [2.33, 2.85, 3.42] }), LINTEL = 5.05;
/** From it a flight climbs on along the slanted front, `by` metres behind it, to a landing at the corner that reaches to `end`; heights of the landing. The broad stair of student-yard.js leads through below. */
export const RISE = Object.freeze({ by: Object.freeze([1, 3.1]), from: 6.8, to: 10.4, end: 14.25, many: 10, heights: Object.freeze([3.1, 3.58, 4.17]) });
/** Pillars under the wing: square ones beyond the passage, the last four in its front, and three round ones before the shop. */
export const PILLARS = [[39.6, 18], [45, 24.15], [51, 30.6], [57, 31.05], [63.7, 31.18], [43.2, 31.1], [48.5, 36.5], [58, 35.9], [66, 35.9]], COLUMNS = [[33.5, 26.6], [30.1, 26.5], [26.8, 26.4]];
/** Pillars behind the house where one walks out of the rooms under the floor above. */
export const DOOR_PILLARS = [[-26.4, -20.3], [-23.1, -20.3], [-20.2, -20.9], [25, -26.5], [25, -21]];
/** The tall end: half round towards the pond, with a low roof there and a slanted white one that climbs to the high back. */
export const END = Object.freeze({ low: 13.85, high: 15.25, slope: [-4.2, -8.8], back: -14.4, west: -45, east: -38.4, center: [-41.7, -2], radius: 3.3 });
export const endRing = (steps = 10) => [...Array.from({ length: steps + 1 }, (_, k) => { const a = k / steps * Math.PI; return [END.center[0] + Math.cos(a) * END.radius, END.center[1] + Math.sin(a) * END.radius]; }), [END.west, END.back], [END.east, END.back]];
/** The stair tower at the back: a long body across the top, with a round end that stands on the ground. */
export const SHAFT = Object.freeze({ body: [[13.35, -25.3], [11.9, -20.2], [13.6, -18.9], [3.3, -9.1], [-2.35, -14.2]], center: [11.25, -27.9], radius: 2.1, roof: 15.5, high: 15.9 });
/** Points of its round end between two angles in degrees, from its north-eastern side to its south-western one. */
export const shaftEnd = (from = 0, to = 180, steps = 8) => Array.from({ length: steps + 1 }, (_, k) => { const a = (from + (to - from) * k / steps) * Math.PI / 180; return [SHAFT.center[0] + Math.cos(a) * SHAFT.radius, SHAFT.center[1] - Math.sin(a) * SHAFT.radius]; });
