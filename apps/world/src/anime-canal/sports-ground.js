import { FACILITIES } from '../campus-facilities.js';
import { wallFrom } from './building-shapes.js';

// The stadium and the courts around it, measured in seven aerial photographs of
// 2025 and 2026 with the depth of the floor taken into account; they agree to
// about three metres. The game draws its running track smaller than it is and about
// ten metres further west, and lacks the caged pitches beside the road. Here all of
// them stand at their real places; paint, posts and the maps on the screen read
// them from this file. The outlines of the grounds are the game's own, which are
// those of the open map. Places are [x, z] pairs in campus units.

const pairs = id => FACILITIES.find(f => f.id === id).rings[0].map(({ x, z }) => [x, z]);
export const STADIUM_RING = pairs('fac_stadium'), BASKET_RING = pairs('fac_basketball'), TENNIS_RING = pairs('fac_tennis'), SOUTH_RING = pairs('fac_south_court');

/** A stretch between two places in the form the drawing kit takes; its outside is the right-hand side of the way. */
export const side = ([ax, az], [bx, bz]) => wallFrom({ x: ax, z: az }, { x: bx, z: bz });
const placeIn = frame => (u, out) => { const { x, z } = frame.at(u, out); return [x, z]; };
const eastWall = placeIn(side([-91.1, -13.7], [-55.4, 51.8])), northEdge = placeIn(side(BASKET_RING[6], BASKET_RING[5]));
/** A place at the stadium: `u` along its east wall from the southern end, `v` into the field; beyond the wall `v` is negative. */
export const inStadium = (u, v) => eastWall(u, -v);
/** A place on the basketball courts: `a` along the foot of the northern stand from the west, `b` away from it. */
export const inCourts = (a, b) => northEdge(a, b);
/** A box between two values along and two across. */
export const box = (at, [a, b], [c, d]) => [at(a, c), at(b, c), at(b, d), at(a, d)];

/** The floor of the stadium in the game. */
export const FLOOR = -.9;

/** Both bends turn around the middle line at `from` and `to`; the western straight runs on to `sprint`. The southern bend is not on any picture: it mirrors the northern one. */
export const TRACK = Object.freeze({ from: 21.2, to: 54, middle: 21, inner: 17.8, lanes: 5, lane: .6, sprint: 84 });
export const TRACK_WIDTH = TRACK.lanes * TRACK.lane;
/** The oval `radius` around the middle of both bends, from the middle of its eastern side on, not closed. */
export function oval(radius, steps = 14) {
  const { from, to, middle } = TRACK, bend = (u, start) => Array.from({ length: steps + 1 }, (_, k) => {
    const a = start + Math.PI * k / steps; return inStadium(u + Math.sin(a) * radius, middle - Math.cos(a) * radius);
  });
  return [inStadium((from + to) / 2, middle - radius), ...bend(to, 0), ...bend(from, Math.PI)];
}
/** The straight that runs on for the hundred metres. */
export const SPRINT = Object.freeze(box(inStadium, [TRACK.to, TRACK.sprint], [TRACK.middle + TRACK.inner, TRACK.middle + TRACK.inner + TRACK_WIDTH]));

/** The football pitch: goal lines at `from` and `to`, side lines `half` from the middle. */
export const PITCH = Object.freeze({ from: 12.7, to: 62.4, middle: 21.1, half: 15, goal: 1.83 });
/** Blue strips for warming up before the western terraces: [from, to] along the wall, and across. */
export const BLUE = Object.freeze([[31.5, 46.5], [57.5, 69.3], [73, 80.8]]), BLUE_ACROSS = Object.freeze([41.95, 44.15]);
/** The terraces along the west side, and the covered stand in its niche: [from, to], across. */
export const TERRACES = Object.freeze([[54.8, 71.9], [72.6, 81.8]]), TERRACE_ACROSS = Object.freeze([44.5, 46.55]), STAND = Object.freeze([[40.7, 53.1], [47.2, 50.1]]);

/** Four basketball courts side by side: their middles along the stand, their end lines across; the last one is lime green in a red border. */
export const COURTS = Object.freeze({ middles: Object.freeze([5.5, 14.6, 23.8, 33.3]), from: .9, to: 14.9, half: 3.75 });
export const TEAL = Object.freeze(box(inCourts, [1.9, 28.6], [.15, 15.9])), BORDER = Object.freeze(box(inCourts, [28.6, 38.3], [.15, 15.6])), LIME = Object.freeze(box(inCourts, [29.5, 37.4], [1, 14.8]));

/** Two caged pitches between the stadium and the road, `u` and `v` as in the stadium: two courts end to end, and one across. */
export const CAGES = Object.freeze([Object.freeze({ along: [39.8, 77.4], across: [-2.9, -12.3], halves: 2 }), Object.freeze({ along: [80.3, 89.8], across: [-3.1, -22.6], halves: 1 })]);
/** The paved way between them, from the road to the stadium. */
export const PASSAGE = Object.freeze([[77.9, 80.1], [-2.6, -25]]);
/** Arched roofs over the ways from the road to the long pitch: their middle lines. */
export const SHELTERS = Object.freeze([[42, -20.5, -12.5], [50.7, -20.7, -12.5], [66.8, -21, -12.5], [75.5, -21.2, -12.5]].map(([u, from, to]) => Object.freeze([inStadium(u, from), inStadium(u, to)])));

/** West of the tennis lawn a bank comes down from the rim of the stadium; the courts are level from here on. */
export const TENNIS_BANK = 3.3;
const [, , tennisSouth, tennisNorth, tennisNotch] = TENNIS_RING;
/** The level part of the tennis lawn. */
export const TENNIS_LEVEL = Object.freeze([inStadium(33.6, -TENNIS_BANK), inStadium(5.4, -TENNIS_BANK), tennisSouth, tennisNorth, tennisNotch, inStadium(36.6, -TENNIS_BANK)]);
/** Middles of the tennis courts and their end lines. On the lawn four, along the stadium; the two southern ones follow from the spacing. On the hard court five, across. */
export const LAWN_COURTS = Object.freeze({ middles: Object.freeze([30.4, 22.9, 15.4, 7.9]), from: -16.5, to: -4.7 }), HARD_COURTS = Object.freeze({ middles: Object.freeze([-28.8, -21.3, -13.8, -6.3, 1.2]), from: -20.9, to: -9.1 });
export const TENNIS_HALF = 2.75;

// Fences as walls between two corners, seen with the court on the left: how high, what
// they are made of, and the openings along them. The cages open where the covered ways
// arrive, the tennis lawn where the game lets people through to the stadium.
const gate = (at, half = .75) => Object.freeze([at - half, at + half]);
function around(corners, openings, looks, shared) {
  return corners.map((p, i) => Object.freeze({ ...shared, ...looks[i], from: p, to: corners[(i + 1) % corners.length], gates: Object.freeze(openings[i] ?? []) }));
}
/** The corners of a caged pitch, with the pitch on the left. */
export const cageRing = ({ along: [a, b], across: [c, d] }) => [inStadium(a, c), inStadium(a, d), inStadium(b, d), inStadium(b, c)];
const [longCage, shortCage] = CAGES, lawnRing = TENNIS_RING, hardRing = SOUTH_RING;
export const FENCES = Object.freeze([
  ...around(cageRing(longCage), { 1: [42, 50.7, 66.8, 75.5].map(u => gate(u - longCage.along[0])) }, [{ board: 'pale' }, { board: 'pale' }, { board: 'dark' }, { board: 'dark' }], { kind: 'cage', high: 2.4 }),
  ...around(cageRing(shortCage), { 0: [gate(5), gate(14.5)] }, [{ board: 'pale' }, { board: 'pale' }, { board: 'dark' }, { board: 'dark' }], { kind: 'cage', high: 2.4 }),
  ...around(lawnRing, { 0: [[13.5, 18.3]], 2: [[13.3, 18.1]] }, [{ screen: 1 }, { screen: 1 }, { screen: .5 }, { screen: 1 }, { screen: 1 }, { screen: 1 }], { kind: 'court', high: 1.8 }),
  ...around(hardRing, { 0: [gate(3.6, .9), gate(36.1, .9)] }, [{ screen: .5 }, { kind: 'wall' }, { screen: 1 }, { screen: .5 }], { kind: 'court', high: 1.8 })
]);
/** Where the game lets people down into the stadium, as stretches of its walls: east and west. The fences leave them open. */
export const ENTRIES = Object.freeze([[17.6, 22.4], [25.6, 30.2]]);
