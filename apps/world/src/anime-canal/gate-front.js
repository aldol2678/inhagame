import { moved, wallFrom } from './building-shapes.js';
import { LANE_MOUTH } from './canal-roads.js';
import { MAIN_GATE_GUESTBOOK_COLLIDER as STAND } from '../guestbook/guestbook-world.js';

// The main gate and both sides of 소성로 before it: kerbs, islands, the guard's booth, the two low walls with the name of the
// university, and the yards across the street. Read off three aerial photographs, places to half a metre, heights to one.
//
// `s` runs east along the middle line of the game's road from where that begins, `n` north of it. The game has the street
// straight; really its middle and the crossings lie up to two units farther south. gate-plan.js lays the ground, house-gate.js
// draws what stands on it.

const STREET = wallFrom({ x: -37.38, z: -85.11 }, { x: -37.38 + .8725, z: -85.11 - .4887 });
/** A place of the street as [x, z]. */
export const streetAt = (s, n) => { const { x, z } = STREET.at(s, -n); return [x, z]; };
export const streetRing = points => points.map(([s, n]) => streetAt(s, n));
export function streetOf(x, z) {
  const dx = x + 37.38, dz = z + 85.11, { along, out } = STREET;
  return [dx * along.x + dz * along.z, -(dx * out.x + dz * out.z)];
}
/** Where the game's own street ends in the east. */
export const STREET_END = 121;

// ------------------------------------------------------ the trees of the street --

/** North kerb of 소성로 from the west, where the street of the open map bends into the one of the game (real-map.js), to the corner at the gate; and the back of the pavement in that bend. */
export const WEST_STREET = Object.freeze([
  [-65.53, -70.69], [-63.17, -71.74], [-60.65, -72.65], [-57.99, -73.44], [-55.2, -74.17], [-52.3, -74.86], [-49.32, -75.58], [-46.28, -76.36], [-43.19, -77.26], [-40.08, -78.35], [-36.98, -79.68],
  ...streetRing([[0, 5], [4, 4.3], [9, 2.9], [12, 2.65], [16.2, 2.64]])
].map(Object.freeze));
export const WEST_BACK = Object.freeze([[-59.4, -71.2], [-57.52, -71.75], [-54.77, -72.43], [-51.88, -73.08], [-48.87, -73.75], [-45.77, -74.5], [-42.6, -75.4], [-39.37, -76.5], [-36.11, -77.88]].map(Object.freeze));
/**
 * Planes cut into tall eggs stand in a low hedge along the kerb. In the west their places are distances along `WEST_STREET`, in the
 * east stations of the street. Seven could be counted in the west and ten in the east; the first one in the west and those east of
 * 93 go on in the same rhythm.
 */
export const STREET_TREES = Object.freeze({
  west: Object.freeze([6.3, 10.9, 15.3, 20.4, 27, 29.4, 33.9, 43.2, 47.5]),
  east: Object.freeze([54.4, 58.5, 62.4, 66, 70.1, 74.2, 79.6, 83.7, 87.6, 92.3, 96.6, 101, 109.2, 113.3, 117.4])
});
/** Where buses stop the green pavement reaches the kerb, and a shelter of dark glass stands on it. */
export const BUS_STOP = Object.freeze({ gap: Object.freeze([72.3, 79.2]), s: Object.freeze([75.9, 78.4]), n: Object.freeze([5.55, 6.6]), high: 1.28 });

// ------------------------------------------------------------------- the kerbs --

/** North of the street, from the west into the lane that leads out of the gate. */
export const WEST_KERB = Object.freeze([
  ...streetRing([[0, 5], [4, 4.3], [9, 2.9], [12, 2.65], [20, 2.64]]), [-17.6, -92.7], [-17, -92.9], [-16, -92.5], [-14.5, -91.9], [-12, -90.8], [-10, -90], [-9, -89.5], [-8.05, -88.4], [-7.6, -87.7], [-7, -86.7],
  [-6.5, -85.5], [-6.15, -84.3], [-6.55, -83.3], [-7.95, -81.05], [-9.4, -78.3]
].map(Object.freeze));
/** From the wood beside the lane from 6·9호관 past the booth and around the corner to the east. */
export const EAST_KERB = Object.freeze([
  [65.6, -73.4], [63.4, -77.5], [61.6, -81], [59.3, -85.2], [57.6, -87.6], [55.6, -89.4], [52.8, -90.4], [49.6, -90.65], [45.8, -90.65], [19.2, -90.6], [10.45, -90.75], [8.95, -90.95], [7.4, -91.35], [6.6, -91.85],
  [5.55, -92.55], [4.65, -93.35], [4.35, -93.9], [3.73, -95], [3.27, -96.2], [2.9, -97.35], [2.55, -98.45], [2.3, -99.7], [2.45, -100.75], [4.3, -102.9], [6.3, -104.6], [7.1, -105],
  ...streetRing([[60, 4.5], [108, 4.5], [STREET_END, 5]])
].map(Object.freeze));
/** South of the street, from west to east. */
export const SOUTH_KERB = Object.freeze(streetRing([[0, -5], [4, -5.55], [10, -6.3], [21, -6.3], [45, -5.9], [60, -5.5], [106, -5.5], [STREET_END, -5]]).map(Object.freeze));
/** Around the southern tip of the lawn between the two roads to the gate, and of the one east of the pool. */
export const LAWN_TIP = Object.freeze([[-9.35, -69.7], [-7.9, -72], [-5.14, -76.3], [-4.14, -76.8], [-2.86, -76.7], [-1.75, -75.95], [-1.15, -74.75]].map(Object.freeze));
export const EAST_LAWN = Object.freeze([[15.7, -83.5], [14.8, -84.8], [14.35, -85.9], [14.35, -86.65], [14.95, -87.6], [15.85, -88.07], [50.2, -88.2], [52.6, -87.75], [54.4, -86.9], [55.9, -85.75], [57.2, -84.3]].map(Object.freeze));

/** The lane from the gate to the wood before 6·9호관. In the game it runs up to four units farther north, across the lawn. Its middle line, for the maps and the guide. */
export const EAST_LANE = Object.freeze([[14.6, -89.25], [51.2, -89.4], [55.3, -87.9], [58.1, -85.2], [59.8, -81.8]].map(Object.freeze));
/** Where the game has that lane: the line across the lawn, its three points with their places here, and the mouth of the lane across the western lawns. */
export const NO_LANE = Object.freeze([[14.6, -87.61], [57.44, -85.62]].map(Object.freeze));
export const LANE_MOVES = Object.freeze([[NO_LANE[0], EAST_LANE[0]], [NO_LANE[1], EAST_LANE[2]], [Object.freeze([59.8, -83.95]), EAST_LANE[4]], LANE_MOUTH].map(Object.freeze));
/** A road of the open map as it really runs east of the gate; every other line is left as it is. */
export function eastWay(line) {
  const [from, to, bend] = LANE_MOVES.map(([old]) => old), near = (p, q) => !!p && Math.hypot(p[0] - q[0], p[1] - q[1]) < .3;
  if (!line.some((p, i) => near(p, from) && (near(line[i - 1], to) || near(line[i + 1], to)))) return line;
  return line.flatMap((p, i) => near(p, from) ? near(line[i + 1], to) ? EAST_LANE : [...EAST_LANE].reverse() : near(p, to) || near(p, bend) ? [] : [p]);
}
/** A narrow path of brown brick follows it, from the booth to the car park of 평생교육관; a short one joins them. */
export const FOOTPATH = Object.freeze([[10.4, -92.55], [45, -92.55]].map(Object.freeze)), FOOTPATH_WIDTH = 1.05, FOOTPATH_LINK = Object.freeze([[19.3, -90.7], [19.3, -92.1]].map(Object.freeze));

/** The red half-moon where people on foot go in, straight in the north, bent in the south; and the wood's edge in the west that the crossing leads to. */
export const HALF_MOON = Object.freeze({
  line: Object.freeze([[-1.07, -74.5], [15.5, -83.43]].map(Object.freeze)),
  bow: Object.freeze([[-1.5, -75.85], [-1, -76.9], [.14, -78.3], [1.7, -79.8], [3.57, -81.15], [5.3, -82.07], [7.15, -82.93], [8.86, -83.7], [10.7, -84.3], [12.86, -84.65], [14.8, -84.65]].map(Object.freeze))
});

// ----------------------------------------------------------------- the islands --

/** Yellow lines part the lane that turns off to the west from the others; on their wide end a kerb of concrete keeps those who wait apart from the cars. */
export const CHEVRON = Object.freeze({
  tip: Object.freeze([-3.48, -88.36]),
  left: Object.freeze([[-4.95, -90.1], [-6, -91.2], [-7.05, -92.1], [-8, -92.9], [-9, -93.8]].map(Object.freeze)),
  right: Object.freeze([[-3.45, -88.8], [-3.55, -89.9], [-3.73, -90.65], [-4.1, -91.65], [-4.6, -92.55], [-5.05, -93.6], [-5.7, -94.55], [-6.05, -95.45]].map(Object.freeze)),
  bars: Object.freeze([
    [[-4.3, -89.4], [-4.05, -89.35], [-3.6, -90.1]], [[-5.1, -90.3], [-4.6, -90.15], [-3.8, -91.1]], [[-6.05, -91.2], [-5.1, -91], [-4.3, -92]],
    [[-7.05, -92.05], [-5.65, -91.8], [-4.8, -93]], [[-7.8, -92.9], [-6.2, -92.5], [-5.45, -94]], [[-8.7, -93.6], [-6.8, -93.4], [-6.1, -94.7]]
  ].map(Object.freeze))
});
export const REFUGE = Object.freeze([[-10.3, -94.85], [-9.4, -94.15], [-7.4, -94.2], [-6.05, -94.85], [-5.9, -95.6], [-6.6, -96.4], [-7.2, -96.5], [-8.8, -95.9], [-10.3, -95.15]].map(Object.freeze));
/** Between the lanes in and out: a strip of grass in a kerb with a white stone of six sides. */
export const GRASS_ISLAND = Object.freeze({ from: Object.freeze([.18, -92.25]), to: Object.freeze([1.1, -90.45]), half: .4, stone: Object.freeze([.6, -91.4]) });
export const POLES = Object.freeze([[1.5, -89.95], [1.84, -89.81], [2.18, -89.67], [2.52, -89.53], [2.85, -89.4]].map(Object.freeze));

// ------------------------------------------------------- walls, booth, planters --

/** Both sign walls from left to right as one reads them, bent a little; `letters`: from, to along the wall. */
export const SIGN_WALLS = Object.freeze([
  { id: 'gate_sign_west', foot: [[-16.5, -89.75], [-15, -89], [-14, -88.55], [-11.9, -88.05]] },
  { id: 'gate_sign_east', foot: [[6.55, -97.35], [7.6, -99.15], [8.1, -100.5], [8.6, -102.05]] }
].map(({ id, foot }) => Object.freeze({ id, foot: Object.freeze(foot.map(Object.freeze)) })));
export const SIGN_HIGH = .82, SIGN_THICK = .24;

/** The guard's booth under its flat white roof. */
export const BOOTH = Object.freeze({ roof: Object.freeze([[5.53, -92.77], [8.97, -91.95], [9.6, -94.6], [6.18, -95.42]].map(Object.freeze)), inset: .24, high: 2 });
const spots = ring => ring.map(([x, z]) => ({ x, z }));
export const boothRing = () => moved(spots(BOOTH.roof), -BOOTH.inset);

const row = (many, [x0, z0], [x1, z1]) => Object.freeze(Array.from({ length: many }, (_, k) => Object.freeze([x0 + (x1 - x0) * k / (many - 1), z0 + (z1 - z0) * k / (many - 1)])));
/** Boxes with a clipped shrub along the straight side of the half-moon, small posts to both sides of it. */
export const PLANTERS = row(15, [-.4, -74.2], [15.2, -82.7]);
export const YELLOW_POSTS = row(8, [1.4, -74.55], [12.5, -80.6]);
export const WHITE_POSTS = Object.freeze([[-1.95, -78.4], [-1.05, -79.9], [-.2, -80.9], [.75, -81.5], [1.75, -82.15], [2.75, -82.8], [3.85, -83.4], [5.6, -84.5], [6.9, -85.1], [8.1, -85.5], [9.4, -85.85], [10.75, -86.05], [12.05, -86.1]].map(Object.freeze));

// ---------------------------------------------------------- the light and the lamps --

/** Where the masts of the traffic light stand. The game has the crossings elsewhere; its own masts are moved while the look is shown (signals.js). */
export const MASTS = Object.freeze({
  sosung_crossing_west_north: [-17.75, -92.35], sosung_crossing_west_south: [-22.6, -101.18], main_gate_approach_exit: [-6.95, -95.95],
  sosung_crossing_east_south: [-2.4, -112.1], sosung_crossing_east_north: [6.75, -104.15]
});

// ------------------------------------------------------------ the yards across --

const RING = points => Object.freeze(streetRing(points).map(Object.freeze));
/** Two islands of clipped hedges with the public path of brown brick between them: before the petrol station and before the closed one. */
export const HEDGE_ISLANDS = Object.freeze([
  { ring: RING([[6.9, -6.35], [20.9, -6.35], [21.1, -8.9], [20.5, -9.95], [8, -10.3], [7.4, -9.7]]), path: [[6.9, -7.85], [21.1, -7.85]], front: [[7.4, -6.8], [20.6, -6.75]], back: [[8, -9.3], [20.6, -9.25]] },
  { ring: RING([[34.6, -6.35], [35.6, -6.1], [43.7, -6.1], [43.9, -7.3], [43.2, -8.5], [36.6, -8.6], [34.9, -7.9]]), path: [[34.4, -7.35], [43.9, -7.05]], front: [[35.4, -6.5], [43.3, -6.4]], back: [[36, -8.1], [43, -7.95]] }
].map(Object.freeze));
/** The asphalt of the petrol station in the west and the pale concrete of the closed one in the east, a strip of trees between them. */
export const WEST_YARD = Object.freeze([[-41.6, -90.6], ...streetRing([[3, -5.2], [7, -6.2], [7, -10.2], [21, -10.2], [21, -6.2], [26.3, -6.2], [27.7, -11], [28.6, -18.5], [29.2, -25]]), [-26.6, -123.6], [-34.4, -120.4], [-41.9, -116], [-42.6, -114.5], [-44.4, -107], [-45.4, -96]].map(Object.freeze));
/** The mouth of the western yard, and of the drive that leads along the grey house next to it. The pavement of the street ends there with a round corner. */
export const YARD_MOUTH = Object.freeze([[-49, -85.86], [-47.17, -86.37], [-45.4, -86.94], [-43.7, -87.55], [-42.08, -88.23], [-40.53, -88.98], [-39.78, -89.38], ...streetRing([[0, -5], [3.2, -5.4], [3.2, -7.4]]), [-42, -92.6], [-44.6, -94.6], [-45.2, -97.4], [-47.95, -97.8], [-47.9, -88.3], [-48.05, -87.3], [-48.4, -86.5]].map(Object.freeze));
export const EAST_YARD = Object.freeze(streetRing([[30.4, -6.2], [34.5, -6.2], [34.5, -8.6], [43.9, -8.6], [43.9, -6.1], [54.6, -5.8], [54.4, -28], [45.6, -30], [32.5, -27.4], [31.6, -19], [30.9, -12]]).map(Object.freeze));
export const TREE_STRIP = RING([[26.3, -6.4], [30.4, -6.4], [30.9, -12], [31.6, -19], [32.5, -27.4], [29.4, -27.4], [28.6, -18.5], [27.7, -11]]);

/** Houses and roofs of the yards. `top` counts from the ground there. */
export const CANOPY = Object.freeze({ ring: Object.freeze([[-33.9, -110.5], [-29.8, -112.5], [-32.5, -117.9], [-36.4, -116]].map(Object.freeze)), under: 2.75, top: 3.3 });
export const VAULT = Object.freeze({ s: Object.freeze([19.7, 22.4]), n: Object.freeze([-19.8, -24.5]), side: 2.85, top: 3.6 });
export const SHOP = Object.freeze({ ring: Object.freeze([[-27.7, -114.3], [-23.3, -116.9], [-26.3, -121.6], [-29.7, -119.9]].map(Object.freeze)), top: 3.1 });
export const ANNEX = RING([[22.5, -23.6], [24.7, -23.6], [24.7, -27.2], [22.5, -27.2]]);
export const WASH = Object.freeze({ ring: Object.freeze([[-43, -102.9], [-39.9, -102.4], [-38.8, -109], [-41.5, -109.4]].map(Object.freeze)), top: 2.75 });
export const TANK = Object.freeze({ at: Object.freeze([-41.7, -113.2]), radius: .85, top: 2.5 });
export const SHEDS = Object.freeze({ ring: Object.freeze([[-37.4, -118.6], [-34.3, -120.4], [-26.6, -123.6], [-28.9, -129.4], [-37.6, -126.2], [-40.4, -124.6]].map(Object.freeze)), top: 3 });
export const FRAME = Object.freeze({
  ring: Object.freeze([[-7.6, -115.3], [-2.5, -117.7], [-5.6, -124.3], [-10.7, -121.6]].map(Object.freeze)), hole: Object.freeze([[-7.2, -116.3], [-3.8, -117.9], [-6.5, -123.8], [-9.8, -122.1]].map(Object.freeze)), under: 3.35, top: 4
});
export const STATION = Object.freeze({ ring: Object.freeze([[-15.5, -121.2], [-5.6, -126.1], [-6.9, -129.9], [-17.3, -124.6]].map(Object.freeze)), top: 5.1, stair: RING([[45.4, -22.4], [48.4, -22.4], [48.4, -25.2], [45.4, -25.2]]), stairTop: 6 });
export const SHELTER = Object.freeze({ from: Object.freeze([4.7, -124.7]), to: Object.freeze([2.2, -131.7]), wide: 1.9, high: 1.35 });
export const BARRIER = Object.freeze([[.7, -113.6], [7.4, -116.9]].map(Object.freeze));
export const TILED = Object.freeze({ s: Object.freeze([36, 45]), n: Object.freeze([-30.4, -37.4]), eave: 4.7, ridge: 7.1, wing: 48.5 });
export const YARD_WALL = Object.freeze([[-45.6, -96.5], [-44.7, -107], [-42.9, -115.2]].map(Object.freeze));
export const WHITE_POLES = Object.freeze([[-17.1, -103.6], [-16.4, -104.4]].map(Object.freeze));

/** Houses of the open map that stand in here are drawn from the photographs instead: those of both yards and the booth. */
export const YARDS = Object.freeze([[-45.4, -94], [-34.6, -90.6], [4.4, -92], [10.6, -90.4], [11.4, -98], [12.5, -120], [6.2, -138.5], [-6, -141.5], [-21, -136], [-42.5, -128], [-46.6, -118]].map(Object.freeze));
/** The grey house on the car park next door in the west, which the open map lacks. */
export const NEIGHBOUR = Object.freeze({ ring: Object.freeze([[-53, -89.8], [-53.1, -98], [-48.3, -98], [-48.2, -91.1]].map(Object.freeze)), look: 'grey', floors: 3, high: 0 });

// ------------------------------------------------------ what nobody walks through --

/** What stands elsewhere here: the game's booth, its two walls and the guestbook. */
export const isOldGate = ({ id }) => /^(gate_(security_booth|wall_-?1)|main_gate_guestbook_stand)$/.test(id);
/** How far the guestbook moves: from the road to the far edge of the red walk, on the axis of the canal. Its reader looks along the water. */
export const BOOK_MOVE = Object.freeze([11.57, 4.98]);
const box = (id, ring, maxY, minY = -.3) => ({ id, polygon: spots(ring), minY, maxY });
/** A wall along a line, one outline for each straight piece. */
function band(id, points, half, maxY) {
  return points.slice(1).map((q, k) => {
    const p = points[k], long = Math.hypot(q[0] - p[0], q[1] - p[1]), a = (q[1] - p[1]) / long * half, b = (q[0] - p[0]) / long * half;
    return box(`${id}_${k}`, [[p[0] + a, p[1] - b], [q[0] + a, q[1] - b], [q[0] - a, q[1] + b], [p[0] - a, p[1] + b]], maxY);
  });
}
/** Four posts below a roof, a little inside its corners. */
export const postsBelow = (ring, share = .16) => {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length, z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  return ring.map(p => [p[0] + (x - p[0]) * share, p[1] + (z - p[1]) * share]);
};
const POST = .17, around = ([x, z], half) => [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]];
export const tiledRing = () => streetRing([[TILED.s[0], TILED.n[0]], [TILED.wing, TILED.n[0]], [TILED.wing, TILED.n[1]], [TILED.s[0], TILED.n[1]]]);
/** The walls at the gate and the houses of the yards as the obstacles the game knows. Posts, planters and hedges are left out: people brush past them. */
export const gateSolids = () => [
  ...SIGN_WALLS.flatMap(({ id, foot }) => band(id, foot, SIGN_THICK / 2 + .04, SIGN_HIGH)),
  { id: 'gate_booth', polygon: boothRing(), minY: -.3, maxY: BOOTH.high }, box('gate_book', STAND.polygon.map(({ x, z }) => [x + BOOK_MOVE[0], z + BOOK_MOVE[1]]), STAND.maxY),
  ...[...postsBelow(CANOPY.ring), ...postsBelow(FRAME.ring, .1)].map((p, k) => box(`gate_yard_post_${k}`, around(p, POST), 3.4)),
  box('gate_yard_vault', streetRing([[VAULT.s[0], VAULT.n[0]], [VAULT.s[1], VAULT.n[0]], [VAULT.s[1], VAULT.n[1]], [VAULT.s[0], VAULT.n[1]]]), VAULT.top),
  box('gate_yard_shop', SHOP.ring, SHOP.top), box('gate_yard_annex', ANNEX, 1.9), box('gate_yard_wash', WASH.ring, WASH.top), box('gate_yard_tank', around(TANK.at, TANK.radius * .86), TANK.top),
  box('gate_yard_sheds', SHEDS.ring, SHEDS.top), box('gate_yard_station', STATION.ring, STATION.top), box('gate_yard_stair', STATION.stair, STATION.stairTop), box('gate_yard_tiled', tiledRing(), TILED.eave),
  ...band('gate_yard_barrier', BARRIER, .16, .62), ...band('gate_yard_wall', YARD_WALL, .12, 1.1),
  ...band('gate_yard_shelter', [SHELTER.from, SHELTER.to], SHELTER.wide / 2, SHELTER.high),
  box('gate_bus_stop', streetRing([[BUS_STOP.s[0], BUS_STOP.n[0]], [BUS_STOP.s[1], BUS_STOP.n[0]], [BUS_STOP.s[1], BUS_STOP.n[1]], [BUS_STOP.s[0], BUS_STOP.n[1]]]), BUS_STOP.high)
];
