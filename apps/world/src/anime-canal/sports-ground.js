import { FACILITIES } from '../campus-facilities.js';
import { wallFrom } from './building-shapes.js';
import { KIND } from './ground-kinds.js';

// The stadium and the courts around it, measured in seven aerial photographs of
// 2025 and 2026 with the depth of the floor taken into account; they agree to
// about three metres. What lies inside the stadium and west of it was read once more
// in one of November 2026 with the lines of the football pitch for a ruler, whose
// penalty and goal areas have the sizes of the rules: to about one unit there. The
// game draws its running track smaller than it is and about ten metres further west,
// and lacks the caged pitches. Here all of them stand at their real places; paint,
// posts and the maps on the screen read them from this file. The outlines of the
// grounds are the game's own, which are those of the open map. Places are [x, z]
// pairs in campus units.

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
/** The same the other way round: `u` and `v` of a place [x, z] at the stadium, and `a` along the foot of the northern stand with how far it lies behind that foot. */
const placeOf = (frame, [ox, oz]) => (x, z) => [(x - ox) * frame.along.x + (z - oz) * frame.along.z, (x - ox) * frame.out.x + (z - oz) * frame.out.z];
const measured = { stadium: placeOf(side([-91.1, -13.7], [-55.4, 51.8]), [-91.1, -13.7]), courts: placeOf(side(BASKET_RING[6], BASKET_RING[5]), BASKET_RING[6]) };
export const stadiumOf = (x, z) => { const [u, out] = measured.stadium(x, z); return [u, -out]; };
export const courtsOf = (x, z) => { const [a, b] = measured.courts(x, z); return [a, -b]; };
/** A box between two values along and two across. */
export const box = (at, [a, b], [c, d]) => [at(a, c), at(b, c), at(b, d), at(a, d)];

const court = paint => Object.freeze({ kind: KIND.court, paint });
/** What the grounds are painted with. */
export const SPORT = Object.freeze({
  runoff: court('#bd9c93'), turf: court('#58a464'), mown: court('#63ad6c'), track: court('#d67a6f'), teal: court('#5fc5b8'), lime: court('#7dc96f'), border: court('#d9857a'), rim: court('#4fa583'),
  strip: court('#3f8fdc'), light: court('#8cc6f0'), cream: court('#ded9cc'), hard: court('#3c74d2'), surround: court('#86b79b'), cage: court('#4b9a62'), crimson: court('#b9625f'),
  mauve: Object.freeze({ kind: KIND.brick, paint: '#c3a79c' }), lawn: Object.freeze({ kind: KIND.soil, paint: '#c9cf92' })
});

/** The floor of the stadium in the game. */
export const FLOOR = -.9;

/** The straights end at `from` and `to`, the western one runs on to `sprint`. The bends are flatter than half circles: `deep` from there to the inner edge of their middle. */
export const TRACK = Object.freeze({ from: 20.4, to: 54.3, middle: 20.9, inner: 17, deep: 17.05, lanes: 4, lane: .67, sprint: 84 });
export const TRACK_WIDTH = TRACK.lanes * TRACK.lane;
/** A line around the track, not closed, from the middle of its eastern side on: `radius` from the middle line on the straights, which is `radius - inner` beyond the inner edge everywhere. */
export function oval(radius, steps = 16) {
  const { from, to, middle, inner, deep } = TRACK, BENT = 2.5, beyond = radius - inner;
  const bend = (end, way) => Array.from({ length: steps + 1 }, (_, k) => {
    const a = Math.PI * k / steps, sin = k % steps ? Math.sin(a) : 0, cos = Math.cos(a), out = sin ** (2 / BENT), across = -Math.sign(cos) * Math.abs(cos) ** (2 / BENT);
    const n = [out ** (BENT - 1) / deep, Math.sign(across) * Math.abs(across) ** (BENT - 1) / inner], long = Math.hypot(...n) / beyond || Infinity;
    return inStadium(end + way * (out * deep + n[0] / long), middle + way * (across * inner + n[1] / long));
  });
  return [inStadium((from + to) / 2, middle - radius), ...bend(to, 1), ...bend(from, -1)];
}
/** The straight that runs on for the hundred metres. */
export const SPRINT = Object.freeze(box(inStadium, [TRACK.to, TRACK.sprint], [TRACK.middle + TRACK.inner, TRACK.middle + TRACK.inner + TRACK_WIDTH]));

/** The football pitch, 95.5 metres by 62.4: goal lines at `from` and `to`, side lines `half` from the middle. */
export const PITCH = Object.freeze({ from: 13.7, to: 61.4, middle: 21.1, half: 15.6, goal: 1.83 });
/** A small pitch in each bend of the track, with goals at the ends across the big one. */
export const SMALL = Object.freeze([{ us: [4.9, 11.8], vs: [14.65, 27.9] }, { us: [63.5, 70.4], vs: [14, 28.1] }].map(Object.freeze));
/** Mats for warming up before the western side: [from, to] along it, every one in three fields, and across. The one before last is paler. */
export const BLUE = Object.freeze([[26.25, 34.3], [34.3, 42.4], [53.15, 60.25], [61.4, 69.2], [73.45, 80]]), BLUE_ACROSS = Object.freeze([41.3, 44.7]);
/** Two white arcs around a place before the caged pitch in the west. */
export const ARCS = Object.freeze({ at: Object.freeze([21.7, 46]), radii: Object.freeze([3.8, 5.2]) });
/** Where no hills are drawn, the west side is that of today's walls: terraces, and a covered stand in the niche: [from, to], across. With hills it is that of stadium-west.js. */
export const TERRACES = Object.freeze([[54.8, 71.9], [72.6, 81.8]]), TERRACE_ACROSS = Object.freeze([44.5, 46.55]), STAND = Object.freeze([[40.7, 53.1], [47.2, 50.1]]);

/** Four basketball courts side by side: their middles along the stand, their end lines across; the last one is lime green in a red border. */
export const COURTS = Object.freeze({ middles: Object.freeze([5.5, 14.6, 23.8, 33.3]), from: .9, to: 14.9, half: 3.75 });
export const TEAL = Object.freeze(box(inCourts, [1.9, 28.6], [.15, 15.9])), BORDER = Object.freeze(box(inCourts, [28.6, 38.3], [.15, 15.6])), LIME = Object.freeze(box(inCourts, [29.5, 37.4], [1, 14.8]));

/** Two caged pitches between the stadium and the road, `u` and `v` as in the stadium: two courts end to end, and one across. */
export const CAGES = Object.freeze([Object.freeze({ along: [39.8, 77.4], across: [-2.9, -12.3], halves: 2 }), Object.freeze({ along: [80.3, 89.8], across: [-3.1, -22.6], halves: 1 })]);
/** The paved way between them, from the road to the stadium. */
export const PASSAGE = Object.freeze([[77.9, 80.1], [-2.6, -25]]);
/** Arched roofs over the ways from the road to the long pitch: their middle lines. */
export const SHELTERS = Object.freeze([[42, -22.65, -12.5], [50.7, -22.85, -12.5], [66.8, -23.2, -12.5], [75.5, -23.4, -12.5]].map(([u, from, to]) => Object.freeze([inStadium(u, from), inStadium(u, to)])));

/** West of the tennis lawn a bank comes down from the rim of the stadium; the courts are level from here on. */
export const TENNIS_BANK = 3.3;
const [, , tennisSouth, tennisNorth, tennisNotch] = TENNIS_RING;
/** The level part of the tennis lawn. */
export const TENNIS_LEVEL = Object.freeze([inStadium(33.6, -TENNIS_BANK), inStadium(5.4, -TENNIS_BANK), tennisSouth, tennisNorth, tennisNotch, inStadium(36.6, -TENNIS_BANK)]);
/** Middles of the tennis courts and their end lines. On the lawn four, along the stadium; the two southern ones follow from the spacing. On the hard court five, across. */
export const LAWN_COURTS = Object.freeze({ middles: Object.freeze([30.4, 22.9, 15.4, 7.9]), from: -16.5, to: -4.7 }), HARD_COURTS = Object.freeze({ middles: Object.freeze([-28.8, -21.3, -13.8, -6.3, 1.2]), from: -20.9, to: -9.1 });
export const TENNIS_HALF = 2.75;
/** Between the tennis lawn and the hard courts: a strip of grass with four trees under the fence of the lawn, a kerb, slanted bays along it, and the lane. All as `u`; the ends as `v`. */
export const COURT_LANE = Object.freeze({ fence: 4.25, trees: 3.2, kerb: 2.1, south: -4.75, bays: Object.freeze([-.9, -17.4]), deep: 2.3, lean: 1.9 });

// Fences as walls between two corners, seen with the court on the left: how high, what
// they are made of, and the openings along them. The long cage opens where the covered
// ways arrive, the short one at the corner beside the way up to the road, the tennis lawn
// where the game lets people through to the stadium.
const gate = (at, half = .75) => Object.freeze([at - half, at + half]);
function around(corners, openings, looks, shared) {
  return corners.map((p, i) => Object.freeze({ ...shared, ...looks[i], from: p, to: corners[(i + 1) % corners.length], gates: Object.freeze(openings[i] ?? []) }));
}
/** The corners of a caged pitch, with the pitch on the left. */
export const cageRing = ({ along: [a, b], across: [c, d] }) => [inStadium(a, c), inStadium(a, d), inStadium(b, d), inStadium(b, c)];
/** How high the fences around the caged pitches are. */
export const CAGE_HIGH = 3.1;
const [longCage, shortCage] = CAGES, lawnRing = TENNIS_RING, hardRing = SOUTH_RING;
export const FENCES = Object.freeze([
  ...around(cageRing(longCage), { 1: [42, 50.7, 66.8, 75.5].map(u => gate(u - longCage.along[0])) }, [{ board: 'dark' }, { board: 'dark' }, { board: 'dark' }, { board: 'light' }], { kind: 'cage', high: CAGE_HIGH }),
  ...around(cageRing(shortCage), { 3: [gate(8.4)] }, [{ board: 'dark' }, { board: 'dark' }, { board: 'pale' }, { board: 'light' }], { kind: 'cage', high: CAGE_HIGH }),
  ...around(lawnRing, { 0: [[13.5, 18.3]], 2: [[13.3, 18.1]] }, [{ screen: 1 }, { screen: 1 }, { screen: .5 }, { screen: 1 }, { screen: 1 }, { screen: 1 }], { kind: 'court', high: 1.8 }),
  ...around(hardRing, { 0: [gate(3.6, .9), gate(36.1, .9)] }, [{ screen: .5 }, { kind: 'wall' }, { screen: 1 }, { screen: .5 }], { kind: 'court', high: 1.8 })
]);
/** A net on posts behind either goal keeps the balls from the small pitches and the courts. */
export const BALL_NETS = Object.freeze([62.9, 12.15].map(u => Object.freeze([inStadium(u, 30.6), inStadium(u, 11.6)])));
/** Two pairs of white containers, one on the other, in the corner of the tennis lawn, and a small one beside the hard courts. */
export const HOUSES = Object.freeze([
  { along: [33.75, 35.5], across: [-12.05, -8.7], high: 2.83 }, { along: [33.75, 35.5], across: [-15.8, -12.95], high: 2.83 }, { along: [-23.85, -19.65], across: [4.5, 6], high: 1.35 }
].map(Object.freeze));

const thin = (from, to, a, b, half = .06) => { const wall = side(from, to); return [wall.at(a, half), wall.at(b, half), wall.at(b, -half), wall.at(a, -half)]; };
/** The parts of a line that its openings leave. */
export const stretches = (length, gates) => [...gates, [length, length]].reduce(({ out, from }, [a, b]) => ({ out: a - from > .1 ? [...out, [from, a]] : out, from: b }), { out: [], from: 0 }).out;
/** What of some fences nobody walks through; their gates are open. `floor` is the ground they stand on. */
export const fenceSolids = (fences, name, floor = 0) => fences.flatMap(({ from, to, gates, high }, i) => stretches(side(from, to).length, gates).map(([a, b], k) => ({ id: `${name}_${i}_${k}`, polygon: thin(from, to, a, b), minY: floor, maxY: floor + high })));
/** What of all this nobody walks through: { id, polygon, minY, maxY }. With `hills` the west side of the stadium is that of stadium-west.js. */
export function addedSports({ hills = true } = {}) {
  const ring = corners => corners.map(([x, z]) => ({ x, z }));
  const nets = (at, { middles, from, to }) => middles.map(m => [at(m - TENNIS_HALF - .45, (from + to) / 2), at(m + TENNIS_HALF + .45, (from + to) / 2)]);
  return [
    ...fenceSolids(FENCES, 'sports_fence'),
    ...[...nets(inStadium, LAWN_COURTS), ...nets((m, u) => inStadium(u, m), HARD_COURTS)].map(([p, q], k) => ({ id: `sports_net_${k}`, polygon: thin(p, q, 0, side(p, q).length, .04), minY: 0, maxY: .5 })),
    ...BALL_NETS.map((net, k) => ({ id: `sports_ball_net_${k}`, polygon: thin(...net, 0, side(...net).length), minY: FLOOR, maxY: FLOOR + 1.95 })),
    ...hills ? [] : [...TERRACES.map((along, k) => ({ id: `sports_terrace_${k}`, polygon: ring(box(inStadium, along, TERRACE_ACROSS)), minY: FLOOR, maxY: 0 })), { id: 'sports_stand', polygon: ring(box(inStadium, ...STAND)), minY: FLOOR, maxY: FLOOR + 2.85 }],
    ...HOUSES.map(({ along, across, high }, k) => ({ id: `sports_house_${k}`, polygon: ring(box(inStadium, along, across)), minY: 0, maxY: high }))
  ];
}
