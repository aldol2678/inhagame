import { GATE_LANE } from './campus-ways.js';
import { CANAL_ENDS, CANAL_SIDES, canalAt } from './canal-roads.js';
import {
  BUS_STOP, CHEVRON, EAST_KERB, EAST_LAWN, EAST_YARD, FOOTPATH, FOOTPATH_LINK, FOOTPATH_WIDTH, GRASS_ISLAND, HALF_MOON, HEDGE_ISLANDS, LAWN_TIP, REFUGE, SOUTH_KERB, STREET_END, streetAt, streetRing, TREE_STRIP, WEST_BACK, WEST_KERB, WEST_STREET, WEST_YARD, YARD_MOUTH
} from './gate-front.js';
import { groundPaint } from './ground-kinds.js';
import { EVENING_EDGE } from './house-annexes.js';
import { LEVEL, PAINT, along, rounded } from './road-tools.js';

// The ground at the main gate: 소성로 between its real kerbs with its two crossings,
// the mouth of the gate with its islands, the red half-moon for people on foot, the
// lane to 6·9호관, and the yards across the street. Read off aerial photographs that
// were laid flat on the plan (gate-front.js). Words that cannot be read there are
// left out: one before the crossing in the lane out, one in the bay of the street and
// one in the yard of the petrol station.

const at = streetAt, WHITE = PAINT.white, END = STREET_END + .7;
/** A line of points with a second one beside it. */
const pairOf = (s, points, gap, more) => { for (const out of [-gap, gap]) s.strip(more.paint, points, out - more.width / 2, out + more.width / 2, LEVEL.line); };
const yellow = { paint: PAINT.yellow, width: .075 };
/** Short dashes along a bent line. */
function dotted(s, points, { dash = .5, gap = .5, width = .1 } = {}) {
  let left = 0;
  for (let i = 1; i < points.length; i++) {
    const f = along(points[i - 1], points[i]);
    for (let u = -left; u < f.length; u += dash + gap) { const [a, b] = [Math.max(0, u), Math.min(f.length, u + dash)]; if (b - a > .05) s.line([f.at(a), f.at(b)], { width }); left = f.length - u - dash - gap; }
    left = left > 0 ? 0 : -left;
  }
}

/** In the west the street comes in with the darker asphalt of the game's own road (real-ground.js); its first units lead over to the asphalt laid here. */
function seam(s) {
  const old = groundPaint('campus-material-#666f70').paint, rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), many = 8, reach = 14;
  const edge = (list, u) => { const i = list.findIndex(([v]) => v >= u), [b, q] = list[i], [a, p] = list[i - 1] ?? [b - 1, q]; return p + (q - p) * (u - a) / (b - a); }, north = [[0, 5], [4, 4.3], [9, 2.9], [12, 2.65], [20, 2.64]], south = [[0, -5], [4, -5.55], [10, -6.3], [21, -6.3]];
  for (let k = 0; k < many; k++) {
    const t = (k + .5) / many, paint = '#' + rgb(old).map((v, i) => Math.round(v + (rgb(PAINT.road.paint)[i] - v) * t).toString(16).padStart(2, '0')).join('');
    const [a, b] = [k, k + 1].map(i => i / many * reach), bends = (list, from, to) => list.map(([u]) => u).filter(u => u > from && u < to);
    s.area({ kind: PAINT.road.kind, paint }, streetRing([...[a, ...bends(north, a, b), b].map(u => [u, edge(north, u) - .02]), ...[b, ...bends(south, a, b).reverse(), a].map(u => [u, edge(south, u) + .02])]), LEVEL.road + .0004);
  }
}

/** 소성로 and the mouth of the main gate. */
export function gateSquare(s) {
  const lane = along(GATE_LANE[3], GATE_LANE[4]), { line, bow } = HALF_MOON;
  // One sheet of asphalt from kerb to kerb, over the straight road of the game and its markings. In the east it laps over the street of the open map.
  s.area(PAINT.road, [...WEST_KERB, lane.at(9.35), ...LAWN_TIP, ...line, ...EAST_LAWN, [59.6, -80.4], [64.6, -69.3], [66.4, -71.6], ...EAST_KERB, ...[...SOUTH_KERB].reverse()]);
  s.area(PAINT.road, streetRing([[STREET_END - 1, -4.96], [END, -4.55], [END, 5.3], [STREET_END - 1, 4.96]])); seam(s);
  s.area(PAINT.lawn, [...LAWN_TIP, line[0], canalAt(CANAL_ENDS.gate, CANAL_SIDES.west.lawn), canalAt(CANAL_ENDS.gate + 1, -12.6), [-8, -68.6]]);
  s.area(PAINT.lawn, [canalAt(CANAL_ENDS.gate, CANAL_SIDES.east.lawn), line[1], ...EAST_LAWN, [58.4, -82.3], [56.9, -83.2], [20, -85.1], canalAt(CANAL_ENDS.gate, 12.5)]);

  // The half-moon, and crossings to both sides of it.
  s.area(PAINT.red, [line[0], ...bow, line[1]], LEVEL.paving);
  s.line([[-.95, -74.57], [15.4, -83.37]], { width: .15 }); s.line(bow, { width: .15 });
  s.zebra([-1.35, -76.6], [-7.75, -80.75], 1.2, { bar: .25, step: .43 }); s.zebra([13.75, -85], [12.1, -90.1], 1.65, { bar: .24, step: .485 });
  s.line([[-4.5, -81.25], [-2.52, -80.02]], { width: .2 }); s.word('일단/정지', [-3.02, -81.43], [-5.02, -78.23], { size: .72, high: .48, gap: .12, width: .085 });
  s.arrow([-10.15, -75.25], [-9.1, -77]);                         // the word behind it stands half under a tree
  s.word('일방통행', [7.55, -88.9], [11, -88.95], { size: .33, high: 1.08, gap: .08, width: .06 }); s.arrow([8.35, -89.1], [10.6, -89.15]);
  s.word('출구', [7.87, -75.33], [4.9, -74.2], { size: .4, high: 1.5, gap: .12, width: .075 }); s.arrow([6.8, -75.3], [4.9, -74.15]);

  // Lanes out of the gate: one turns off to the west behind the yellow lines, two wait for the light.
  for (let k = 0; k < 8; k++) { const t = k / 7, a = [-14.55 + 3.4 * t, -92.6 - 1.9 * t]; s.line([a, [a[0] + 1.9, a[1] + .75]], { width: .2 }); }
  s.line([[-10.65, -91.45], [-8.2, -93.2]], { width: .2 }); s.arrow([-6.15, -88.9], [-7.75, -90.7], { bend: 1 }); s.word('양보', [-8.5, -91.45], [-10.6, -93.6], { size: .4, high: 1.2, gap: .1, width: .075 });
  const { tip, left, right, bars } = CHEVRON;
  s.line([tip, ...left], { ...yellow, width: .12 }); s.line([tip, ...right], { ...yellow, width: .12 }); for (const bar of bars) s.line(bar, { ...yellow, width: .13 });
  s.line([[-5.27, -94.2], [-2.1, -95.95]], { width: .22 }); s.line([[-1.27, -90.7], [-1.86, -91.7]], { width: .1 }); s.line([[-2.55, -92.9], [-3.7, -94.9]], { width: .1 });
  s.arrow([-1.5, -92.9], [-2.6, -95], { bend: -1 }); s.arrow([-3.1, -91.8], [-4.2, -93.8]);
  // Lanes in: one to the west, one to the east of the half-moon.
  s.arrow([2.5, -91.2], [3.25, -89.4], { bend: -1 }); s.arrow([3.85, -92.05], [4.7, -90.2], { bend: 1 });
  for (const [p, q] of [[[2.95, -92.05], [2.27, -93.35]], [[1.6, -94.7], [1, -95.85]], [[.32, -97.2], [-.3, -98.4]]]) s.line([p, q], { width: .1 });
  s.zebra([-5.95, -95.45], [1.35, -99.8], 1.35, { bar: .19, step: .37 });
  // Yellow lines run along both kerbs and around the strip of grass.
  pairOf(s, [[-6.05, -84.4], [-6.1, -85.3], [-6.5, -86.5], [-7.05, -87.65], [-7.85, -88.65], [-8.8, -89.75], [-9.8, -90.4], [-12, -91.2], [-13.1, -91.65]], .1, yellow); pairOf(s, [[-14.3, -92.35], [-15.3, -92.75], [-16.4, -93.1], [-17.3, -93.1], [-18.7, -92.75]], .1, yellow);
  pairOf(s, [[10.45, -90.45], [8.95, -90.6], [7, -91.15], [5.9, -91.85], [5.1, -92.4], [4.3, -93.35], [3.65, -94.35], [3.2, -95.25], [2.9, -96.3], [2.6, -97.2], [2.27, -98.3], [2, -99.6]], .1, yellow);
  const { from, to, half } = GRASS_ISLAND, g = along(from, to), end = (u, turn) => Array.from({ length: 7 }, (_, k) => { const a = turn + k * Math.PI / 6; return g.at(u + Math.cos(a) * half, Math.sin(a) * half); });
  s.bed([...end(half, Math.PI / 2), ...end(g.length - half, -Math.PI / 2)], PAINT.lawn, .12);
  s.line([[-.45, -92], [-.5, -93], [-2.73, -97.05]], yellow); s.line([[.5, -90.2], [1, -89.95], [1.5, -90.25], [1.72, -90.8], [1.6, -91.25], [.7, -92.75], [-.23, -93.35], [-2.5, -97.2]], yellow); s.line([[.5, -90.2], [-.45, -92]], yellow);
  s.bed(REFUGE, PAINT.concrete, .12); s.area(PAINT.yellow, [[-8.9, -95.45], [-8.7, -94.75], [-7.7, -94.75], [-7.9, -95.55]], LEVEL.fill);

  // 소성로: three lanes to the west and two to the east at either crossing; between them cars turn in along dotted lines.
  for (const u of [17.3, 19.25]) s.zebra(at(u, 2.25), at(u, -5.95), 1.7, { bar: .3, step: .55 });
  for (const u of [44.6, 46.05]) s.zebra(at(u, 4.1), at(u, -5.4), 1.28, { bar: .28, step: .52 });
  pairOf(s, streetRing([[0, 0], [2, -.2], [5, -1.05], [8, -1.9], [10.5, -2.2], [15.9, -2.25]]), .12, yellow); pairOf(s, streetRing([[47.4, -1.05], [98, -1.1], [110, -.45], [END, .44]]), .12, yellow);
  s.line([at(15.2, -2.45), at(15.2, -6)], { width: .24 }); s.line([at(48.3, 3.9), at(48.3, -.85)], { width: .24 });
  const row = (points, look = {}) => { for (let i = 1; i < points.length; i++) s.dashes(at(...points[i - 1]), at(...points[i]), { dash: 1.5, gap: 2.3, width: .11, ...look }); };
  row([[0, 2.5], [4, 1.6], [15.6, 1.05]]); row([[4.6, -.3], [15.6, -.3]]); row([[0, -2.5], [4.8, -3.4]]);
  s.line([at(5.2, -3.6), at(15, -3.55)], { width: .11 }); s.line([at(6, -5.15), at(15, -5.1)], { width: .11 });
  s.arrow(at(11.7, -4.4), at(13.8, -4.4)); s.arrow(at(11.8, -5.75), at(14, -5.75)); s.arrow(at(11.8, -5.75), at(13.1, -5.75), { bend: 1 });
  for (const n of [.39, 1.97]) s.line([at(48.6, n), at(55.8, n)], { width: .11 });
  for (const n of [-.33, 1.18, 2.85]) s.arrow(at(51.8, n), at(49.6, n));
  row([[57.4, .39], [98, .7]]); row([[57.4, 1.97], [98, 2.3], [END - .3, 2.94]]); row([[49.6, -3], [98, -3.1], [END - .3, -2.06]]);
  dotted(s, [[-19, -97], [-13.6, -98.9], [-8, -99.7], [-5.4, -99.3], [-3.5, -98.5]]); dotted(s, [[-2.5, -100], [-2.35, -103]]);
  s.outline(streetRing([[74.9, 3.2], [79.6, 3.2], [79.6, 4.25], [74.9, 4.25]]), { width: .09 });
  s.strip(PAINT.yellow, streetRing([[49.5, 4.15], [108, 4.15], [END, 5]]), -.05, .05, LEVEL.line); s.strip(PAINT.yellow, streetRing([[END, -4.15], [106, -5.2], [60, -5.2], [48, -5.5]]), -.05, .05, LEVEL.line);
}

/** The pavements to both sides of the gate: slabs of granite before the walls with the name, red brick beside the lanes, small stones along the street. */
export function gatePavement(s) {
  const granite = PAINT.flags, kerbOf = (list, a, b) => list.slice(a, b);
  // West: the kerb from the street to the brick, then the pale line behind the slabs.
  s.area(granite, [at(17.4, 2.64), ...kerbOf(WEST_KERB, 4, 13), [-9.3, -87.2], [-11.6, -88.4], [-16.95, -90.45], [-19.2, -89.4]], LEVEL.paving);
  s.area(PAINT.brick, [...kerbOf(WEST_KERB, 12, 17), [-6.65, -84], [-7.5, -85.2], [-8.6, -86.9], [-9.3, -87.2]], LEVEL.paving);
  s.line([[-17.5, -91.8], [-16, -91], [-14, -90.25], [-10, -89], [-8.7, -88.2]], { paint: PAINT.yellow, width: .32, y: LEVEL.bed });
  s.line([[-21.2, -88.35], [-16.95, -90.45], [-11.6, -88.4], [-9.3, -87.2]], { paint: PAINT.kerb, width: .2, y: LEVEL.bed });
  s.area(PAINT.cobble, [...streetRing([[0, 5], [4, 4.3], [9, 2.9], [12, 2.65], [17.4, 2.64]]), [-19.2, -89.4], ...streetRing([[17, 4.45], [15.7, 4.35], [9, 4.75], [4, 5.7], [0, 6.2]])], LEVEL.paving);
  s.area(PAINT.litter, streetRing([[0, 6.2], [4, 5.7], [9, 4.75], [15.7, 4.35], [17, 4.45], [18.6, 5.3], [15.7, 5.15], [9, 5.55], [4, 6.4], [0, 7]]), LEVEL.paving);
  // East: brick around the booth, slabs along the wall, and at the corner the green pavement that follows the street under its plane trees.
  const booth = [[5.05, -95.2], [5.9, -96.85], [6.7, -96.6], [10.2, -95.6], [10.5, -93.1], [10.45, -90.75]];
  s.area(PAINT.brick, [...booth, ...kerbOf(EAST_KERB, 11, 18)], LEVEL.paving);
  s.area(granite, [...kerbOf(EAST_KERB, 17, 26), [7.05, -104.95], [8.3, -103], [8.1, -102.5], [6.65, -98.75], [5.9, -96.85], [5.05, -95.2]], LEVEL.paving);
  s.line([[5.9, -96.85], [6.65, -98.75], [8.15, -102.5]], { paint: PAINT.kerb, width: .2, y: LEVEL.bed });
  s.area(PAINT.teal, [[7, -104.9], [8.3, -103], [9.1, -103.6], [7.9, -105.3]], LEVEL.paving);
  s.strip(PAINT.teal, streetRing([[50, 6.3], [108, 6.3], [END, 6.85]]), -.95, .95, LEVEL.paving);
  const [gap, on] = BUS_STOP.gap;
  s.area(PAINT.litter, [[7.1, -105], [7.9, -105.3], ...streetRing([[50, 5.35], [gap, 5.35], [gap, 4.49], [60, 4.5]])], LEVEL.paving); s.area(PAINT.teal, streetRing([[gap, 4.5], [gap, 5.35], [on, 5.35], [on, 4.48]]), LEVEL.paving);
  s.area(PAINT.litter, streetRing([[on, 5.35], [108, 5.35], [END, 5.9], [END, 5.2], [STREET_END - 1, 4.9], [108, 4.45], [on, 4.48]]), LEVEL.paving);
  // In the west the trees stand in a strip of earth behind the kerb; at the back of the pavement a bed full of shrubs goes on along the car park of 로스쿨관.
  s.strip(PAINT.litter, WEST_STREET, -.95, -.2, LEVEL.bed);
  s.area(PAINT.litter, [...WEST_BACK, [-36.4, -76.2], [-32.5, -73.1], [-34.7, -71.95], [-36, -72], [-49.3, -67.8], [-52.4, -64.6], [-59.4, -65.4]], .03);
  // The slope before 평생교육관.
  s.area(PAINT.litter, [...streetRing([[73.5, 7.25], [103, 7.25]]), [56.9, -125.9], [52.9, -121.5], [46.6, -119.1], [36.7, -112.5], [27.4, -109]]);
  // Leaves cover the ground of both woods.
  s.area(PAINT.litter, [[-6.65, -84], [-7.5, -85.2], [-8.6, -86.9], [-9.3, -87.2], [-11.6, -88.4], [-16.95, -90.45], [-19.2, -89.4], ...streetRing([[18.6, 5.3], [15.7, 5.15], [9, 5.55], [4, 6.4], [0, 7]]), [-36.4, -76.2], [-30, -71.6], [-24.6, -68.9], [-19.6, -65.6], [-10.9, -80.2], [-8.6, -83.9]]);
  s.area(PAINT.litter, [[8.3, -103], [8.1, -102.5], [6.65, -98.75], [5.9, -96.85], [6.7, -96.6], [10.2, -95.6], [10.5, -93.1], [10.45, -90.75], [19.2, -90.6], [45.8, -90.65], [46, -93.8], ...EVENING_EDGE, [24.6, -104.4], [27.4, -109.6], ...streetRing([[73.5, 7.25], [50, 7.25]]), [9.1, -103.6]]);
}

/** The lane from the gate to the wood before 6·9호관, where it really runs, and the narrow path of brown brick beside it. */
export function eastLane(s) {
  for (const n of [-88.4, -90.35]) s.line([[16.4, n], [49.4, n - .06]], { width: .09 });
  s.line([[49.4, -90.41], [52.6, -90.15], [55.4, -89.15], [57.35, -87.4], [59.05, -85.05], [61.3, -80.9], [63.1, -77.4], [65.2, -73.4]], { width: .09 }); s.line([[49.4, -88.46], [52.7, -88], [54.6, -87.1], [56.1, -85.95], [57.4, -84.5], [59.7, -80.6]], { width: .09 });
  s.strip(PAINT.kerb, FOOTPATH, -FOOTPATH_WIDTH / 2, FOOTPATH_WIDTH / 2, LEVEL.lot); s.strip(PAINT.walkway, FOOTPATH, .12 - FOOTPATH_WIDTH / 2, FOOTPATH_WIDTH / 2 - .12, LEVEL.paving);
  s.strip(PAINT.cobble, FOOTPATH_LINK, -.45, .45, LEVEL.lot);
}

/** Across the street: hedges with the public path between them, the asphalt of a petrol station, and the pale floor of one that is closed. */
export function gateYards(s) {
  // Everything here takes the place of the pavement of the game, which runs straight past.
  s.area(PAINT.yard, WEST_YARD); s.area(PAINT.yard, YARD_MOUTH); s.area(PAINT.apron, EAST_YARD);
  s.area(PAINT.yard, streetRing([[46.4, -6], [54.6, -5.8], [54.4, -28], [46.8, -28]]), LEVEL.lot);
  s.area(PAINT.litter, TREE_STRIP, .0325);
  // Trees stand close around the brown roof behind both yards, and between the drive and 생활관.
  s.area(PAINT.litter, [[-26.4, -123.7], [-17.6, -124.8], [-7, -130.2], [.6, -129.4], [3.2, -133.6], [2.4, -141], [-6, -144.4], [-17, -145], [-29.4, -138], [-31, -130.4], [-28.8, -129.2]]);
  s.bed([[-44.6, -94.6], [-42.4, -94.4], [-42.2, -97.4], [-44.4, -97.6]], PAINT.soil); s.area(PAINT.litter, [[-43.4, -116.2], [-41.9, -116], [-37.6, -118.3], [-40.4, -124.4], [-45, -121.6]], LEVEL.bed);
  for (const { ring, path } of HEDGE_ISLANDS) {
    s.area(PAINT.kerb, ring, LEVEL.lot); s.area(PAINT.soil, rounded(ring.map(([x, z]) => { const m = ring.reduce((sum, p) => [sum[0] + p[0] / ring.length, sum[1] + p[1] / ring.length], [0, 0]), long = Math.hypot(m[0] - x, m[1] - z); return [x + (m[0] - x) / long * .2, z + (m[1] - z) / long * .2]; }), .2), LEVEL.paving);
    s.strip(PAINT.walkway, streetRing(path), -.62, .62, LEVEL.bed);
  }
  // Pavement goes on in front of the wood before 생활관.
  s.area(PAINT.cobble, streetRing([[54.6, -5.7], [60, -5.5], [106, -5.5], [STREET_END, -5], [END + .5, -4.6], [END + .5, -6.3], [STREET_END, -6.8], [106, -7.2], [54.6, -7.2]]), LEVEL.paving);

  s.line([[-38, -97.6], [-36.5, -106.2]], { width: .13 }); s.line([[-37.5, -100], [-35.4, -102.6]], { width: .13 }); s.line([[-33, -103], [-26.8, -106.3]], { width: .13 });
  s.bays([-19.7, -107.6], [-21.2, -110.4], { deep: 2.3, pitch: 1.5 }); s.bays([-21.3, -111.2], [-22.7, -114], { deep: 2.3, pitch: 1.5 });
  s.park([[-10.5, -110.9], [-9.4, -111.4], [-10.6, -113.8], [-11.7, -113.3]]); for (const [x, z] of [[-2.2, -125.6], [.9, -126.3]]) s.park([[x - .1, z + 1.35], [x + 1, z + .85], [x - .1, z - 1.55], [x - 1.2, z - 1.05]]);
  // The car park of the neighbour in the west, behind a wall.
  s.area(PAINT.lot, [[-53.4, -97.6], [-45.9, -96.8], [-45, -107], [-43.2, -115.4], [-44.6, -119.6], [-53.4, -118.4]]); s.bays([-45.9, -98], [-45, -108], { deep: 2.4 }); s.bays([-53.2, -116.8], [-53.2, -99], { deep: 2.4 });
}
