import { studentConnectedFrame } from '../student-center-frame.js';

// 학생회관 above and beside the two floors people walk through, read from four
// aerial photographs: decks that step back towards the square of 비룡탑, a long
// flat top, a tall end with a round corner, the pink stair and the low wing on
// pillars. Places are metres in the frame of the building (x along its front, z
// towards the pond), heights campus units above its floor. The open map draws the
// house eight metres longer than the photographs, and the walls people know follow
// the map: the places in between are stretched to it. The lower decks reach less
// far out than the real ones, so that stairs and terrace keep the sky over them.

/** Where a deck begins, the floor on it, the top of its parapet. */
export const TIER = Object.freeze({
  terrace: [1.3, 2.02, 2.5], third: [4.42, 5.14, 5.5], fourth: [6.7, 7.4, 7.8], top: [8.85, 11.7, 12.1], wing: [4.42, 6.9, 7.3]
});
/** The tall end: its roof over the round corner, and where the slanted glass behind it ends. */
export const END = Object.freeze({ low: 12.5, high: 14.3, slope: [-3.9, -8.8], back: -14.2, west: -45.7, east: -40.5, center: [-42.8, -3.3], radius: 2.8 });

export const TOP = [[33.7, 6.8], [15.2, 6.2], [4.9, -4.7], [-10.8, -4.3], [-40.5, -.4], [-40.5, -10], [-32.3, -10.3], [-32.2, -13.4], [-28.1, -17], [-.4, -16.9], [13.8, -18.4], [34.6, 1.6]];
export const FOURTH = [[15.2, 9.5], [3.7, 9.5], [-9.9, -4.6], [-40.5, -.45], [-40.5, -14.2], [-44.5, -14.2], [-44.5, -17.3], [-38.9, -16.6], [-37.8, -18.1], [2.6, -20], [13.8, -18.4], [34.6, 1.6], [33.7, 6.8], [15.2, 6.2]];
export const THIRD = [[15.6, 11.3], [-4, 11.3], [-13.2, 1.2], [-40.5, -.4], [-40.5, -14.2], [-44.5, -14.2], [-44.5, -18.6], [-29.6, -18.6], [-29.6, -20.6], [-19.9, -20.6], [-19.9, -29], [22.9, -29], [22.9, -26.8], [25.3, -26.8], [25.3, -20.3], [30.3, -20.3], [30.3, -4.5], [41.6, -4.5], [41.6, 6], [15.6, 6]];
export const WING = [[15.6, 12.4], [15.9, 22.6], [20.6, 27.3], [37.8, 27.1], [48.1, 37.6], [67.2, 37.6], [66.9, 26.1], [72.9, 26.1], [72.6, 19.3], [66.2, 19.3], [66.2, -1.9], [41.6, -1.7], [41.6, 8], [33.6, 7.4], [33.7, 6.8], [15.2, 6.2]];
/** Closed down to the ground: beside the terrace at the tall end, between the pink stair and the passage, and beyond the passage. */
export const WEST = [[-31, -.7], [-40.5, -.7], [-40.5, -14.2], [-44.5, -14.2], [-44.5, -18.6], [-31, -18.6]];
export const MIDDLE = [[16, 11.45], [16.2, 22.4], [20.8, 26.9], [28.6, 26.8], [28.6, 11.45]];
/** The same block above the terrace, where the railing stands before it. */
export const MIDDLE_ABOVE = [[16, 12.4], ...MIDDLE.slice(1, 4), [28.6, 12.4]];
/** A small annexe behind the tall end, and the lower part beside it. */
export const ANNEXE = Object.freeze({ tall: [[-44.5, -18.6], [-40.3, -18.6], [-40.3, -21.3], [-44.5, -21.3]], low: [[-40.3, -18.6], [-38.2, -18.6], [-38.2, -20.9], [-40.3, -20.9]], heights: [5.2, 2.6] });
export const EAST = [[38.2, 1.2], [41.6, 1.2], [41.6, -1.7], [66.2, -1.9], [66.2, 19.3], [72.6, 19.3], [72.9, 26.1], [64.8, 26.1], [48.4, 24.2], [38.2, 12.2]];
/** Columns under the deck over the terrace, and pillars under the wing. */
export const COLUMNS = [[9.6, 10.4], [-7.2, 5.7], [-12.7, 1.3], [-19.7, .7], [-25, .5], [-30.7, .3]];
export const PILLARS = [[39.6, 18], [45, 24.15], [51, 30.6], [57, 31.05], [63.7, 31.18], [49.6, 35.8], [58, 36.4], [66, 36.4]];

/** The stair tower at the back: a long body across the top, with a round end that stands on the ground. */
export const SHAFT = Object.freeze({ body: [[13.35, -25.3], [11.9, -20.2], [13.6, -18.9], [3.3, -9.1], [-2.35, -14.2]], center: [11.25, -27.9], radius: 2.1, roof: 14, high: 14.4 });
/** Points of its round end between two angles in degrees, from its north-eastern side to its south-western one. */
export const shaftEnd = (from = 0, to = 180, steps = 8) => Array.from({ length: steps + 1 }, (_, k) => { const a = (from + (to - from) * k / steps) * Math.PI / 180; return [SHAFT.center[0] + Math.cos(a) * SHAFT.radius, SHAFT.center[1] - Math.sin(a) * SHAFT.radius]; });

const [tip, inner] = [[11.4, 26.2], [15.4, 12.6]], long = Math.hypot(inner[0] - tip[0], inner[1] - tip[1]), way = [(inner[0] - tip[0]) / long, (inner[1] - tip[1]) / long];
/** The pink wall the open stair winds around: `s` metres from its tip towards the house, `t` metres to its south-western side. */
export const PINK = Object.freeze({ long, half: .55, high: 9.3, reach: 3.2, turn: .6, landings: [1, 3.55, 6.25], flights: [13.2, 14.9, 16.6], from: 6.5 });
export const pinkAt = (s, t) => [tip[0] + way[0] * s + way[1] * t, tip[1] + way[1] * s - way[0] * t];
/** The outer edge of a landing, from the side of the wing around the tip of the wall to the side of the terrace. */
export const landingEdge = (reach = PINK.reach, steps = 10) => [
  pinkAt(4.6, -reach), ...Array.from({ length: steps + 1 }, (_, k) => { const a = (k / steps - .5) * Math.PI; return pinkAt(PINK.turn - Math.cos(a) * reach, Math.sin(a) * reach); }), pinkAt(PINK.from, reach)
];
/** The outline of the tall end, its round corner in `steps` pieces. */
export const endRing = (steps = 5) => [
  [END.east, -.4], ...Array.from({ length: steps + 1 }, (_, k) => { const a = k / steps * Math.PI / 2; return [END.center[0] - Math.sin(a) * END.radius, END.center[1] + Math.cos(a) * END.radius]; }), [END.west, END.back], [END.east, END.back]
];

const { toWorld } = studentConnectedFrame();
/** A place of the building on the campus. */
export const hallAt = (x, z) => { const [a, , b] = toWorld([x, 0, z]); return { x: a, z: b }; };

const square = ([x, z], half = .3) => [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]];
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Its outline on the maps: every floor and the terrace people walk on, without the stairs before it. */
const OUTLINE = [[-31, .2], [-31, 13], [-6, 13], [-6, 11.5], [11.9, 13], [8.5, 24.7], [10.7, 28.7], [13.8, 27.9], [15.8, 22.5], [20.6, 27.3], [37.8, 27.1], [48.1, 37.6], [67.2, 37.6], [66.9, 26.1], [72.9, 26.1], [72.6, 19.3], [66.2, 19.3],
  [66.2, -1.9], [41.6, -1.7], [41.6, -4.5], [30.3, -4.5], [30.3, -20.3], [25.3, -20.3], [25.3, -26.8], [22.9, -26.8], [22.9, -29], [-19.9, -29], [-19.9, -20.6], [-29.6, -20.6], [-29.6, -18.6], [-38.2, -18.6], [-38.2, -20.9], [-44.5, -21.3], [-45.1, -1.7]];
export const studentOutline = () => OUTLINE.map(([x, z]) => hallAt(x, z));

/** What stands in the way, as the obstacles the game knows. */
export function studentSolids() {
  const solids = [], put = (id, ring, minY, maxY) => solids.push({ id: `student_hall_${id}`, polygon: ring.map(place => hallAt(...place)), minY, maxY });
  const { terrace, third, fourth, top, wing } = TIER;
  put('west', WEST, 0, third[0]); put('end', endRing(), 0, END.low); put('east', EAST, 0, wing[0]);
  // Under the terrace the middle block stands against the glass of the lobby, above it behind the railing.
  put('middle', MIDDLE, 0, 1.75); put('middle_above', MIDDLE_ABOVE, 1.75, wing[0]);
  put('third', THIRD, third[0], third[1]); put('fourth', FOURTH, third[1], fourth[1]); put('top', TOP, fourth[1], top[1]); put('wing', WING, wing[0], wing[1]);
  put('stair', [...landingEdge(PINK.reach, 6), pinkAt(PINK.flights[0], PINK.reach), pinkAt(PINK.flights[0], -PINK.half)], 0, PINK.landings[2] + .85);
  put('pink', [pinkAt(0, PINK.half), pinkAt(0, -PINK.half), pinkAt(PINK.long, -PINK.half), pinkAt(PINK.long, PINK.half)], 0, PINK.high);
  put('shaft', [...SHAFT.body, ...shaftEnd(0, 180, 4).reverse()], third[1], SHAFT.high); put('shaft_foot', shaftEnd(30, 150, 4), 0, third[1]);
  put('core', rect(23, 30, -13.5, -6.5), 0, third[0]);
  put('annexe', ANNEXE.tall, 0, ANNEXE.heights[0]); put('annexe_low', ANNEXE.low, 0, ANNEXE.heights[1]);
  put('terrace_west', rect(-31.1, -30.75, .9, 13.1), terrace[0], terrace[2]); put('terrace_east', rect(30.75, 31.1, 1, 12.3), terrace[0], terrace[2]);
  COLUMNS.forEach((place, k) => put(`column_${k}`, square(place, .28), terrace[1] - .1, third[0]));
  PILLARS.slice(5).forEach((place, k) => put(`pillar_${k}`, square(place), 0, wing[0]));
  return solids;
}
/** Today's upper floors and today's wing, which stand elsewhere here. */
export const isOldStudent = ({ id, minY }) => /^student:(exterior:\d+:(SC[3-6]_|Terrace[3-5]Lip|ShadowLine|Rail_[34]F)|PondLeftWing(Upper|Lower)|RoofService|Candidate(RedCore|CoreB))/.test(id) || minY > 3 && /^student:exterior:\d+:(SC2_MainMass|RoundedCoreTower):/.test(id);
