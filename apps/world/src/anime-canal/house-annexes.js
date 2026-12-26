import { AGORA } from '../roadview-layout.js';
import { block, joined, wallsOf } from './building-shapes.js';
import { placed } from './placed-houses.js';

// What some houses really have in front of the walls that the game knows: an
// entrance hall, low links in a court, the terrace of a shop, a parapet. The
// house plans draw them, the zones of the ground lay floors around them, the
// solids keep people out of them. Places are [along the wall from its left
// end, out in front of it], read off aerial photographs of 2026.

const wall = (id, index) => wallsOf(placed(id).parts[0]).find(one => one.index === index), freeze = rows => Object.freeze(rows.map(Object.freeze));
const pair = ({ x, z }) => [x, z];

/**
 * Before 서호관: a hall of one storey with the shop, askew at its northern end. Its
 * parapet, the roof behind it, and at its southern end the porch, open to the front,
 * where stairs as wide as the opening climb into the house. Measured in an aerial
 * photograph of April 2026, as [along the front of the house, out]; the northern end
 * is not on it.
 */
export const WEST_HALL = Object.freeze({ wall: 4, corners: freeze([[22.4, 3.95], [38.35, 3.95], [38.35, 0], [18.85, 0]]), top: 3.5, roof: 2.97 });
export const WEST_PORCH = Object.freeze({ us: Object.freeze([34.45, 37.9]), lintel: 2.46, risers: 9, rise: .08, run: .165 });
/** The front of 서호관, and the places of its forecourt as [x, z] of the campus. */
export const WEST_FRONT = wall('bldg_seoho', WEST_HALL.wall), westAt = (u, out) => pair(WEST_FRONT.at(u, out));
/** The terrace before the shop: from, to along the front, its depth, and the railings around it as lines of places. A pine hides its southern end. */
export const WEST_TERRACE = Object.freeze({ us: Object.freeze([27.3, 33.9]), out: 5.4, high: .5, rails: freeze([[[27.35, 4], [27.35, 5.35]], [[28.3, 5.35], [33.85, 5.35], [33.85, 4]]]) });
/**
 * The forecourt: its edge with two low steps down to the garden in the west, that
 * towards the garden in the south, the bollards towards the lane in the east, and
 * the strip of the same stones that goes on along the terrace to the car park.
 * Bicycles stand along the southern edge, scooters on the grass beside the porch.
 */
export const WEST_COURT = Object.freeze({
  steps: freeze([[30.47, 8.15], [30.39, 8.9], [30.41, 9.6], [30.54, 10.3], [30.74, 10.8], [30.94, 11.3], [31.2, 11.67], [31.55, 11.8]]),
  garden: freeze([[32.8, 11.6], [33.9, 11.35], [35, 11.5], [36.3, 10.6], [36.6, 9.2], [37.3, 8.2], [38.4, 7.95], [39.6, 7.8]]),
  strip: freeze([[20.5, 6.35], [24.5, 6.8], [25.8, 7.1], [27.4, 7.7]]), bollards: freeze([[41.1, 4.2], [40.85, 5.35], [40.7, 6.4]]),
  lawn: freeze([[38.4, .05], [41.2, .05], [41.3, 1.6], [41, 3.7], [38.4, 3.7]]), mouth: freeze([[20.5, 6.35], [21.55, 3]])
});
const back = places => [...places].reverse();
/** Everything that is laid with its stones, walked round from the car park along the hall. */
export const WEST_STONES = freeze([WEST_COURT.mouth[1], [22.4, 3.95], [38.4, 3.95], [38.4, 3.72], [41, 3.72], ...WEST_COURT.bollards, ...back(WEST_COURT.garden), ...back(WEST_COURT.steps), ...back(WEST_COURT.strip)]);
/** How far they lie below the floor of the house: level before the porch, falling a little towards the garden, the car park and the lane; and the lane between the two houses as [along the front, out, its height]. */
export const westFall = (u, out) => .03 + Math.max(0, out - 4.4) * .05 + Math.max(0, 27.5 - u) * .06 + Math.max(0, u - 38.5) * .04;
export const WEST_LANE = freeze([[43.4, 9.1, 2.85], [43.2, 5.2, 3.12], [42.9, 0, 3.36], [42.3, -9, 3.48], [41.9, -15, 3.5]]);
/** The covered bridge to 5호관: [along the side of the house from its corner], how far it reaches, its floor, the foot of its round roof and the crown. On the other side it ends in a block of concrete below the glass of a stair. */
export const WEST_BRIDGE = Object.freeze({ us: Object.freeze([1.2, 2.95]), out: 4.36, floor: Object.freeze([2.95, 3.4]), sill: 3.9, crown: 4.9, end: Object.freeze([4.1, 6.2]) });

/** In both courts of 제1생활관 one low storey joins the stair with the wing beside it. */
export const DORM_LINKS = Object.freeze({ walls: Object.freeze([21, 13]), out: 1.5, top: 2.55 });
/** Its western court, seen from the middle wing, and the white parapet that closes it towards the south. */
export const DORM_COURT = wall('bldg_dorm1', 20), courtAt = (u, out) => pair(DORM_COURT.at(u, out));
export const DORM_PARAPET = Object.freeze({ line: freeze([[12.2, 2.1], [12.2, 4.4], [13.2, 4.4], [13.2, 6.9], [12.2, 6.9], [12.2, 8.5]]), high: .5, half: .08 });

/** The shrubs on both sides of its middle entrance as [place from the middle of the wall, out, radius], and the steel stairs in the notch at its south-western corner. */
export const DORM_BUSHES = Object.freeze({ wall: 5, places: freeze([[3.2, 3.8, .46], [4.1, 3.8, .52], [5, 3.8, .44], [-3.2, 3.8, .46], [-4.1, 3.8, .52], [-5, 3.8, .44]]) });
export const DORM_STAIRS = Object.freeze({ wall: 29, us: Object.freeze([.2, 3.1]), vs: Object.freeze([.2, 1.85]) });

/**
 * The end of 2호관 towards 인경호, as [along its front from the street, out]:
 * the strip of lawn before its wall with a path, a sunken ramp, a stair down
 * under a blue cover and a slim pillar, and the bollards that close the way into
 * the forecourt; the steps before the entrance of the wing, and the low parts
 * that fill the yard between the wing and 4호관 (they lie behind the front).
 */
export const TWO_STRIP = Object.freeze({ out: 1.95, path: Object.freeze([9.7, 10.5]), ramp: Object.freeze([6.5, 9.7]), cover: Object.freeze({ us: Object.freeze([7.3, 9.2]), vs: Object.freeze([.06, .85]), high: .5 }), pillar: Object.freeze([15.4, .95]), posts: freeze([[3.5, 3.2], [4.35, 3.2], [5.2, 3.2]]) });
export const TWO_STEPS = Object.freeze({ us: Object.freeze([25.3, 29]), out: 1.7 });
/** Timber steps from the lane before that entrance down the bank to the walk along the shore. */
export const TWO_PATH = Object.freeze({ u: 27.3, half: .85, from: 7.35, to: 11.6 });
export const TWO_YARD = Object.freeze({ us: Object.freeze([19, 40.3]), vs: Object.freeze([-18.35, -7.6]) });
const TWO = Object.freeze({ ring: placed('bldg_02_south').parts[0], four: placed('bldg_04').parts[0] }), corners = (house, ...list) => list.map(i => house[i]);
const EVENING_BACK = wall('bldg_continuing', 5);
/** 평생교육관 and its lot: [along the back of the house from its middle, away from it towards the lot]. The front stands at 10. */
export const eveningAt = (u, n) => { const { x, z } = EVENING_BACK.at(u, -n); return [x, z]; };
/** The edge of the lot towards the wood in the west, down to the wall of the house. */
export const EVENING_EDGE = freeze([[-3, 20.9], [-5.4, 20.3], [-7.3, 18], [-8.6, 12], [-9.3, 9.6], [-10, 8]].map(([u, n]) => eveningAt(u, n)));
/** The hedge between the two rows of cars in its middle: read by the plants. */
export const EVENING_HEDGE = freeze([eveningAt(-1.7, 17), eveningAt(18.6, 17)]);
/** The front of 북관 towards 60주년기념관, and its end at the car park. */
export const NORTH_FRONT = wall('bldg_02_north', 4), NORTH_END = wall('bldg_02_north', 5);
export const TWO_FRONT = joined(wall('bldg_02_south', 5), wall('bldg_02_south', 6)), twoAt = (u, out) => pair(TWO_FRONT.at(u, out));

/**
 * The court of 나빌레관, as [along the gallery of its western wing from the south,
 * out from it]: a blue wall with the white stair that winds around it, a maple with
 * a bench round its trunk; the long flight along the eastern wing, counted along
 * and out from that wing; and the low house that closes the gap to 서호관.
 */
export const NABI_COURT = wall('bldg_nabille', 4), NABI_EAST = wall('bldg_nabille', 6), nabiAt = (u, out) => pair(NABI_COURT.at(u, out));
export const NABI_STAIR = Object.freeze({ u: 8.5, half: .07, from: .25, to: 1.78, wide: 1.15, reach: 2.95, foot: 7.6, end: 10, high: 4.35 });
export const NABI_FLIGHT = Object.freeze({ us: Object.freeze([0, 4.6]), out: 1.42 });
export const NABI_TREE = Object.freeze({ u: 11.7, out: 3.3, bench: .72 });
export const NABI_LINK = Object.freeze({ wall: 10, us: Object.freeze([3.6, 5.4]), out: 6.35, top: 4.9 });

/**
 * The ends of 6호관 and 9호관: [from, to] of a recess of glass along the wall, before
 * it a white shaft, on two of them a box of glass above it. The shafts stand out half
 * as far as in truth: the game's road leaves no more room before the walls.
 */
const end = (house, index, more) => Object.freeze({ house, index, open: Object.freeze([2.15, 8.6]), us: Object.freeze([4.4, 6.05]), out: 1.1, top: 9.25, ...more });
export const HALL_ENDS = Object.freeze({
  six: end('bldg_06', 3, { digit: [6, 5.4] }), sixBack: end('bldg_06', 1, { box: 10.4 }),
  nine: end('bldg_09', 5, { open: Object.freeze([2.35, 9.4]), us: Object.freeze([5.05, 6.8]), top: 9.15, box: 10.4, digit: [9, 1.05] })
});
/** Where the court wall of 6호관 meets the wing of 9호관 stands a tower of blue glass: [along that wall, out into the yard]. */
export const HALLS_TOWER = Object.freeze({ us: Object.freeze([18.9, 21.4]), out: 1.35 });
/**
 * The raised yard between the two houses: [along its edge towards the road from
 * 9호관, back from that edge]. Floor, stairs and guards are the game's; its stairs are
 * wider than the real ones, so a bed with two round bushes takes the rest.
 */
const [SIX_NEAR, SIX_FAR, NINE_FAR, NINE_NEAR] = AGORA.ring;
export const HALLS_YARD = Object.freeze({ length: AGORA.frame.length, deep: 21, at: AGORA.frame.at, stairs: Object.freeze([11.2, AGORA.stairEnd]), bed: Object.freeze([AGORA.stairStart, 11.2]), path: Object.freeze([13.2, 16.2]) });
export const yardAt = (u, d) => {
  const s = u / HALLS_YARD.length, t = d / HALLS_YARD.deep, mix = axis => (NINE_NEAR[axis] * (1 - s) + SIX_NEAR[axis] * s) * (1 - t) + (NINE_FAR[axis] * (1 - s) + SIX_FAR[axis] * s) * t;
  return [mix('x'), mix('z')];
};
/** Four roofs on posts above tables, and two tables in the open. */
export const HALL_SEATS = freeze([[23.95, 25.35, 2.1, 4.6], [23.95, 25.35, 5.1, 7.6], [1.7, 3.1, 2.1, 4.6], [1.7, 3.1, 5.1, 7.6]]);
export const HALL_TABLES = freeze([[25.7, 14], [25.7, 16]]);

/** The front of 드림센터 1관 towards the walk under the planes, and the side with its other door. */
export const DREAM_FRONT = wall('bldg_dream1', 3), DREAM_YARD = wall('bldg_dream1', 1), dreamAt = (u, out) => pair(DREAM_FRONT.at(u, out));
/**
 * Grey slabs along that front, two planters on their edge, one at their northern end and
 * a low white wall, as [from, to]. The house stands closer to the walk than the real one,
 * so they are about half as deep.
 */
export const DREAM_TERRACE = Object.freeze({ us: Object.freeze([1.3, 16]), out: 1.8, set: -.45, beds: freeze([[2.4, 5.6], [7.3, 12.4]]), vs: Object.freeze([1.26, 1.8]), end: freeze([[1.3, 2.05], [.1, 1.1]]), low: Object.freeze([12.75, 16.7]) });

/**
 * The court between the wings of 로스쿨관, out from the wall of glass at its back:
 * how deep the hall before that wall is, where the wall stands that closes the
 * court, how high its floor lies above the ground and how high that wall is.
 */
export const LAW_COURT = Object.freeze({ wall: 6, from: 2.7, to: 12, floor: 1.42, top: 2.35 });

/** 로스쿨관's long wall towards its car park. */
export const LAW_SIDE = wall('bldg_lawschool', 13);

/** The long side of the tower of 하이테크센터 and the porch of glass before its door; the shaft of the lifts before its narrow end. */
export const HITECH_FRONT = joined(wall('bldg_hitech', 7), wall('bldg_hitech', 8)), HITECH_PORCH = Object.freeze({ us: Object.freeze([8.04, 11.56]), out: 1.1 });
export const HITECH_SHAFT = Object.freeze({ wall: 0, us: Object.freeze([3.4, 5.08]), out: 1.72, high: 29 });
/** The posts of porches, by the house: the wall they stand before, their places as [along it, out from it], half their width and their height. */
export const PORCHES = Object.freeze([
  ['bldg_02_south', TWO_FRONT, [[24.95, 2.6], [29.35, 2.6]], .09, 3.5], ['bldg_02_north', NORTH_END, [[4.4, 1.75], [7, 1.75]], .06, 1.75],
  ['bldg_02_north', wall('bldg_02_north', 6), [[2.2, 1.75], [5.8, 1.75], [9.3, 1.75]], .06, 1.75], ['bldg_06', wall('bldg_06', 2), [[12.25, 1.46], [14.55, 1.46]], .1, 2.55]
].map(([house, before, places, half, high]) => Object.freeze({ house, before, places: freeze(places), half, high })));
export const porchPosts = house => PORCHES.filter(porch => porch.house === house);
/**
 * C호관 is far lower than today's: `roof` counts from its floor. As an obstacle it is as
 * high as its railing: nobody bumps into walls that are not there, and no jump reaches the roof.
 */
export const HALL_C = Object.freeze({ id: 'bldg_c', roof: .8, high: 1.4 }), isLowered = ({ id }) => id.startsWith(`${HALL_C.id}_`);

const plain = ring => ring.map(({ x, z }) => ({ x, z }));
/** A thin wall along a line of places, one body for every piece of it. */
const fence = (id, frame, line, half, maxY) => line.slice(1).map(([u1, v1], k) => {
  const [u0, v0] = line[k], a = frame.at(u0, v0), b = frame.at(u1, v1), long = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / long * half, dz = (b.z - a.z) / long * half;
  return { id: `${id}_${k}`, polygon: [{ x: a.x - dx + dz, z: a.z - dz - dx }, { x: b.x + dx + dz, z: b.z + dz - dx }, { x: b.x + dx - dz, z: b.z + dz + dx }, { x: a.x - dx - dz, z: a.z - dz + dx }], minY: 0, maxY, finite: true };
});

/** As obstacles, in campus coordinates. */
export const annexSolids = () => [
  { id: 'annex_seoho', polygon: plain(WEST_HALL.corners.map(([u, v]) => WEST_FRONT.at(u, v))), minY: 0, maxY: WEST_HALL.top },
  ...WEST_TERRACE.rails.flatMap((line, k) => fence(`annex_seoho_rail_${k}`, WEST_FRONT, line, .05, WEST_TERRACE.high)),
  ...DORM_LINKS.walls.map((i, k) => { const link = wall('bldg_dorm1', i); return { id: `annex_dorm1_${k}`, polygon: plain(block(link, [0, link.length], [0, DORM_LINKS.out])), minY: 0, maxY: DORM_LINKS.top }; }),
  ...DORM_BUSHES.places.map(([u, v, r], k) => { const front = wall('bldg_dorm1', DORM_BUSHES.wall), { x, z } = front.at(front.length / 2 + u, v); return { id: `annex_dorm1_bush_${k}`, polygon: Array.from({ length: 6 }, (_, n) => ({ x: x + Math.cos(n * Math.PI / 3) * r, z: z + Math.sin(n * Math.PI / 3) * r })), minY: 0, maxY: r }; }),
  { id: 'annex_dorm1_stairs', polygon: plain(block(wall('bldg_dorm1', DORM_STAIRS.wall), DORM_STAIRS.us, DORM_STAIRS.vs)), minY: 0, maxY: 9 },
  ...fence('annex_dorm1_parapet', DORM_COURT, DORM_PARAPET.line, DORM_PARAPET.half, DORM_PARAPET.high),
  { id: 'annex_nabille_stair', polygon: plain(block(NABI_COURT, [NABI_STAIR.foot, NABI_STAIR.end], [0, NABI_STAIR.reach])), minY: 0, maxY: NABI_STAIR.high },
  { id: 'annex_nabille_flight', polygon: plain(block(NABI_EAST, NABI_FLIGHT.us, [0, NABI_FLIGHT.out])), minY: 0, maxY: 3.9 },
  { id: 'annex_nabille_bench', polygon: Array.from({ length: 8 }, (_, n) => { const a = n * Math.PI / 4, { x, z } = NABI_COURT.at(NABI_TREE.u, NABI_TREE.out); return { x: x + Math.cos(a) * NABI_TREE.bench, z: z + Math.sin(a) * NABI_TREE.bench }; }), minY: 0, maxY: .5 },
  { id: 'annex_nabille_link', polygon: plain(block(wall('bldg_nabille', NABI_LINK.wall), NABI_LINK.us, [0, NABI_LINK.out])), minY: 0, maxY: NABI_LINK.top },
  // The court of 로스쿨관 lies a floor above the ground, and no way leads into it from outside.
  { id: 'annex_lawschool_court', polygon: plain(block(wall('bldg_lawschool', LAW_COURT.wall), [0, wall('bldg_lawschool', LAW_COURT.wall).length], [0, LAW_COURT.to])), minY: 0, maxY: LAW_COURT.top },
  // The yard of 2호관 is closed all round: one body, so that nobody can be left standing inside.
  { id: 'annex_two_yard', polygon: plain([...corners(TWO.ring, 13, 12, 11), TWO_FRONT.at(TWO_YARD.us[1], TWO_YARD.vs[1]), TWO_FRONT.at(TWO_YARD.us[1], TWO_YARD.vs[0]), ...corners(TWO.four, 3, 2, 1), TWO.ring[14]]), minY: 0, maxY: 4.4 },
  { id: 'annex_two_steps', polygon: plain(block(TWO_FRONT, TWO_STEPS.us, [0, TWO_STEPS.out])), minY: 0, maxY: 1 },
  { id: 'annex_two_cover', polygon: plain(block(TWO_FRONT, TWO_STRIP.cover.us, [0, TWO_STRIP.cover.vs[1]])), minY: 0, maxY: TWO_STRIP.cover.high },
  { id: 'annex_two_pillar', polygon: plain(block(TWO_FRONT, [TWO_STRIP.pillar[0] - .3, TWO_STRIP.pillar[0] + .3], [TWO_STRIP.pillar[1] - .3, TWO_STRIP.pillar[1] + .3])), minY: 0, maxY: 1.3 },
  ...placed(HALL_C.id).parts.map((part, k) => ({ id: `annex_${HALL_C.id}_${k}`, polygon: plain(part), minY: 0, maxY: HALL_C.high })),
  { id: 'annex_hitech_shaft', polygon: plain(block(wall('bldg_hitech', HITECH_SHAFT.wall), HITECH_SHAFT.us, [0, HITECH_SHAFT.out])), minY: 0, maxY: HITECH_SHAFT.high },
  ...PORCHES.flatMap(({ house, before, places, half, high }, n) => places.map(([u, v], k) => ({ id: `annex_${house}_post_${n}_${k}`, polygon: plain(block(before, [u - half, u + half], [v - half, v + half])), minY: 0, maxY: high, finite: true }))),
  { id: 'annex_hitech_porch', polygon: plain(block(HITECH_FRONT, HITECH_PORCH.us, [0, HITECH_PORCH.out])), minY: 0, maxY: 2.6 },
  ...Object.values(HALL_ENDS).map(({ house, index, us, out }) => ({ id: `annex_${house}_shaft_${index}`, polygon: plain(block(wall(house, index), us, [0, out])), minY: 0, maxY: 9 })),
  { id: 'annex_halls_tower', polygon: plain(block(wall('bldg_06', 0), HALLS_TOWER.us, [0, HALLS_TOWER.out])), minY: 0, maxY: 10 },
  { id: 'annex_halls_bed', polygon: [[0, -.1], [1, -.1], [1, AGORA.run], [0, AGORA.run]].map(([k, out]) => plain([HALLS_YARD.at(HALLS_YARD.bed[k], out)])[0]), minY: 0, maxY: AGORA.height + .9 }
];
