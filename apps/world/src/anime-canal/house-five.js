import { joined, partOf, wallsOf, block } from './building-shapes.js';
import { CANOPY, FIVE_ANNEX, FIVE_BEDS, FIVE_HIGH, FIVE_MIDDLE, FIVE_POSTS, NICHE, POST } from './five-front.js';
import { doorSteps, FOOT, RIM, wallsBy, WHITE } from './house-kit.js';
import { NORTH_APPROACHES } from '../north-campus-layout.js';
import { eastSide, SIDE_DOOR } from './house-east.js';
import { WEST_BRIDGE } from './house-annexes.js';

// 5호관, a white square round a wooded court. Arches under light blue roofs look
// at the street with a clock tower in their middle; the roofs behind are green
// decks between low white walls, full of cooling units and solar panels. Read
// off six aerial photographs of 2026 and an elevation; heights are good to about
// one unit. Places are given in the frame of the street front, see five-front.js.

const PALE = '#dde1e1', TRAY = '#86c199', DECK = '#5cb488', SHADE = '#4a5a55', BLUE = '#93cdea', RIDGE = '#5b9fc9';

/** A tower with one or two dark strips of glass on each side, and a cross-shaped head whose corners are left out. */
function tower(s, ring, { foot = 0, glass, shoulder, top, notch: n, proud = 0, strips, low }) {
  const white = { color: WHITE }, walls = wallsOf(ring);
  walls.forEach((wall, k) => {
    const from = k < low.length ? low[k] : FIVE_HIGH;
    if (foot && !from) s.wall(wall, 0, foot, { ...white, style: 'five_gate', bays: 1 });
    s.front(wall, [glass, shoulder, from || foot], white, strips(k));
  });
  s.level([ring], shoulder, { color: '#e3e5e4' }); s.shades([ring], shoulder);
  const [front] = walls, wide = front.length, deep = walls[1].length, p = proud, at = (u, v) => front.at(u, -v);
  const head = [at(n, -p), at(wide - n, -p), at(wide - n, n), at(wide + p, n), at(wide + p, deep - n), at(wide - n, deep - n), at(wide - n, deep + p), at(n, deep + p), at(n, deep - n), at(-p, deep - n), at(-p, n), at(n, n)];
  s.around(head, shoulder, top, white); s.level([head], top, { color: '#e3e5e4' });
  return walls;
}

/** What hangs over the doors is lit from the pale slabs below, not from grass. */
const SOFFIT = { color: '#fff6f1', open: .9, style: 'slabs', size: [1.4, 1.4] };

export function hall5(s, { rings }) {
  const H = FIVE_HIGH, tops = [H, H + RIM], [ring, yard] = rings, W = wallsBy(ring), C = wallsBy(yard, true), white = { color: WHITE };
  const street = joined(W(6), W(7)), rect = (u0, u1, v0, v1) => block(street, [u0, u1], [-v1, -v0]), box = (u0, u1, v0, v1, y0, y1, look) => s.box(street, [u0, u1], [-v1, -v0], [y0, y1], look);
  s.plinth(rings, FOOT);
  s.core(ring, H - .1); s.core(yard, H - .1, { hole: true });

  // Four rows of windows and one of arches; elsewhere five long rows between slim piers, and stairs behind dark glass.
  const arches = bays => [[7.2, { ...white, style: 'five_row', floors: 4, bays }], [H, { ...white, style: 'five_arch', bays }]];
  const wing = { ...white, style: 'five_wing', bay: 3.8, floors: 5 }, dark = { ...white, style: 'five_stair', bays: 1 }, stair = [[2.5, { style: 'two_door', bays: 2 }], [H, { ...dark, floors: 7 }]], pier = [{}, .16];
  const small = [[1.15, {}], [8.9, { ...white, style: 'five_small', bays: 1, floors: 5 }], [H, {}]], narrow = [[2.5, {}], [5.4, { ...dark, floors: 3 }], [7.2, { ...white, style: 'five_side', bays: 1 }], [H, {}]];
  const M = FIVE_MIDDLE, half = 2.05;
  s.front(W(2), tops, white, [[0, arches(7)]]);
  s.front(street, tops, white, [[.2], [M - half - 1.4, arches(5)], [M - half, narrow], [M + half, null], [M + half + 1.4, narrow], [-.2, arches(5)], [0]]);
  // Rain pipes down the middle of the piers, each from a slot beside the arches; the number over the middle arch west of the tower.
  const pipes = (wall, from, to, bays) => {
    for (let k = 1; k < bays; k++) {
      const u = from + (to - from) * k / bays;
      s.box(wall, [u - .045, u + .045], [0, .1], [.05, 8.72], { color: '#e3e8ea' }); s.wall(partOf(wall, u - .075, u + .075, .012), 8.74, 9.24, { color: '#c4c7c5' });
    }
  };
  pipes(W(2), 0, W(2).length, 7); pipes(street, .2, M - half - 1.4, 5); pipes(street, M + half + 1.4, street.length - .2, 5);
  s.number(street, .2 + (M - half - 1.6) / 2 + .12, 9.44, .6, 5, { color: '#2f58ad' });
  s.front(W(3), tops, white, [[0]]); s.front(W(5), tops, white, [[0]]);
  s.front(W(4), tops, white, [[5.9, [[2.6, { style: 'two_door', bays: 3 }], [H, { ...dark, bays: 3, floors: 6 }]]], [6.3], [7.3, small], [0]]);
  // The gable, and beside it the stair tower with its own number.
  s.front(W(8), tops, white, [[0]]);
  s.front(W(9), tops, white, [[2.1], [3.3, small], [0]]);
  s.number(W(9), 2.45, 9.1, .8, 5, { color: '#b4babb' });
  s.front(W(10), tops, white, [[4.3], [8.1, stair], [8.5, ...pier], [0, wing]]);
  s.front(W(11), tops, white, [[3.6, [[SIDE_DOOR, {}], [SIDE_DOOR + 1.1, { style: 'two_door', bays: 2 }], [H, { ...wing, floors: 4 }]]], [0, wing]]);
  s.box(W(11), [.05, 3.55], [0, .16], [SIDE_DOOR + 1.1, SIDE_DOOR + 1.27], { color: '#7d4640', under: true });
  eastSide(s);
  s.front(W(12), tops, white, [[0]]); s.front(W(13), tops, white, [[0]]);
  s.front(W(14), tops, white, [[.86], [0, null]]);
  s.front(W(15), tops, white, [[6.75, null], [31, wing], [34.6, stair], [0, wing]]);
  s.front(W(0), tops, white, [[0, wing]]);
  // Towards 서호관 the last block before the avenue has single windows, and a stair behind dark glass over the end of the bridge.
  const lit = [[1.61, {}], [H, { ...white, style: 'five_small', bays: 1, floors: 5, least: .4 }]], slit = [[5.25, {}], [9.8, { ...dark, floors: 4 }], [H, {}]], far = W(1), end = [...WEST_BRIDGE.end].reverse().map(u => far.length - u);
  s.front(far, tops, white, [[14, wing], [17.6, stair], [-8.7, wing], [-6.9], [-6.3, lit], [-5.6], [-4.3, slit], [-3.5], [-2.8, lit], [-2.2], [-1.45, lit], [0]]);
  s.box(far, end, [0, .5], [2.35, 5.2], { color: '#d9d2c3', under: SOFFIT }); s.box(far, [end[1] - .28, end[1]], [0, .5], [0, 2.35], { ...white, lid: false });
  s.wall(partOf(far, end[0] + .1, end[1] - .28, .012), 0, 2.2, { ...white, style: 'two_door', bays: 2 }); s.wall(partOf(far, -2.65, -2.05, .012), .15, 1.3, { color: '#8a6a55' });
  // The court: a stair to the east and to the west, three arches as high as the house where the north-western wing ends.
  s.front(C(0), tops, white, [[0, wing]]);
  s.front(C(1), tops, white, [[21, wing], [24.4, stair], [0, wing]]);
  s.front(C(2), tops, white, [[11.5, wing], [22.2], [43, wing], [44, ...pier], [0, arches(3)]]);
  s.front(C(3), tops, white, [[24.5, wing], [28.1, stair], [0, wing]]);
  const { high } = FIVE_ANNEX, annex = rect(...FIVE_ANNEX.us, ...FIVE_ANNEX.vs);
  s.around(annex, 0, high, ({ index }) => [null, white, { ...white, style: 'five_hall', bays: 4 }, white][index]); s.level([annex], high, { color: PALE }); s.shades([annex], high);

  // The roofs: pale everywhere, on them the decks and the low walls between them.
  s.roof(rings, H, { color: PALE });
  const deck = (u0, u1, v0, v1, color) => s.level([rect(u0, u1, v0, v1)], H + .07, { color, style: 'roof' }), low = (u0, u1, v0, v1, high = .4) => box(u0, u1, v0, v1, H, H + high, white);
  for (const [u0, u1, v0, v1, color] of [[-4, 2.8, 5.9, 6.9, TRAY], [-5, 14.6, 7.2, 10.7, TRAY], [15.4, 27.3, 5.3, 9.4, DECK], [28.6, 39.8, 7.2, 10.7, TRAY], [40.2, 47.05, 8.4, 17.9, DECK], [40.3, 47.05, 5.2, 8, '#4aa679'], [36.3, 39.9, 11.1, 17.9, DECK], [36.3, 47.2, 18.3, 55, DECK], [25.4, 39, 55.3, 69.4, DECK], [-32.6, -20, 41, 55.6, '#e4e6e3']]) deck(u0, u1, v0, v1, color);
  for (const [u0, u1, v0, v1] of [[-5.2, 15, 6.95, 7.2], [28.4, 40, 6.95, 7.2], [-5.25, -5, 5.9, 11], [3, 3.25, 5.2, 7], [14.75, 15, 5.2, 11], [27.5, 27.75, 5.2, 9.6], [15, 27.6, 9.4, 9.65], [28.35, 28.6, 7, 11], [39.95, 40.2, 5, 18.1], [40.1, 47.1, 8.05, 8.35], [36.2, 47.1, 18.05, 18.3], [36.2, 47.3, 33, 33.25], [24.9, 25.2, 55.4, 70.2], [36, 47.6, 55.1, 55.35]]) low(u0, u1, v0, v1);
  // Light blue metal over the arches, a row of bars behind it; the blue barrel stands on the western wing.
  const sky = { color: BLUE, end: WHITE, segments: 6 }, eave = H + RIM - .06;
  for (const [u0, u1, bars] of [[.1, M - half - 1.4, [3.4, 14.8]], [M + half + .1, street.length - .35, [28.4, 39.6]]]) {
    s.vault(street, [u0, u1], [-5.1, .08], eave, .8, sky);
    s.level([rect(u0 + .05, u1 - .05, 2.42, 2.62)], eave + .82, { color: RIDGE });
    const [from, to] = bars;
    s.level([rect(from, to, 5.3, 6.8)], H + 1.15, { color: '#d8d6cc', style: 'five_bars', size: [.62, .75] });
    s.wall(wallsOf(rect(from, to, 5.3, 6.8))[0], H, H + 1.15, { color: '#cfcdc2', style: 'five_bars', bay: .62, tall: .6 }); s.wall(wallsOf(rect(from, to, 5.3, 6.8))[2], H, H + 1.15, { color: '#cfcdc2', style: 'five_bars', bay: .62, tall: .6 });
  }
  s.box(W(1), [17.5, 43.5], [-9.3, -.4], [H, H + .8], { ...white, style: 'five_slot', bay: .95, lid: false });
  s.vault(W(1), [17.5, 43.5], [-9.4, -.3], H + .8, 1.5, { color: '#7fb1e6', end: WHITE, segments: 8 });
  // Cooling units: a pale box each, its fan a dark patch on the lid.
  const unit = (u, v, wide = .72, deep = .62, lean = 0) => {
    const at = (a, b) => street.at(u + a + b * lean, -(v + b)), [x, y] = [wide / 2, deep / 2];
    s.body([at(-x, -y), at(x, -y), at(x, y), at(-x, y)], H, H + .95, { color: '#e2e4e2', lid: { color: '#8f999b' } });
  };
  const units = (from, to, step, rows, ...how) => { for (const v of rows) for (let u = from; u <= to; u += step) unit(u, v, ...how); };
  units(4.2, 11.4, .9, [8.2, 9.9], .5, 1.15, .55); units(29.4, 36.6, .9, [9], .5, 1.2, .55);
  units(38.4, 45.6, 1.2, [42.4, 44.1, 45.8, 47.5, 49.2]); units(-31, -26, 1.25, [43.5, 46, 48.5, 51]); units(-21.4, -15.4, 1.2, [6.2, 7.6]);
  // Solar panels lean to the avenue; those of the northern wing lie along the court.
  const lean = { deep: 2.5, tilt: .3 };
  for (const v of [18.9, 22.5, 26.1, 29.7, 34.3, 37.9]) for (const [u0, u1] of [[v > 34 ? 36.8 : 37.4, 40.5], [v > 37 ? 43.8 : 41.1, 46.9]]) s.solar(street, [u0, u1], [-v - 2.5, -v], H + .07, lean);
  for (const [w0, w1] of [[1, 9.8], [15.4, 42.6], [44, 55.6]]) s.solar(C(0), [w0, w1], [-11.7, -.8], H + .07, { deep: 2.7, step: 3.6, tilt: .26 });
  s.solar(street, [-32.4, -9], [-3.6, -.9], H, lean); s.solar(street, [-24, -9], [-10.8, -8.2], H, lean); s.solar(street, [-14, -9], [-7.6, -5], H, lean);
  // The heads of the stairs.
  for (const [u0, u1, v0, v1, high, lid] of [[39.5, 42.1, 14.3, 17.8, 1.6, SHADE], [40, 43.6, 50.8, 54.8, 1.5, '#dcd9cc'], [-8.2, -4, 57, 62.5, 1.9, '#e9ebea']]) box(u0, u1, v0, v1, H, H + high, { ...white, lid: { color: lid } });
  box(40.5, 41.9, 6.4, 7.9, H, H + .95, { color: '#46a271', lid: { color: '#cf8f55' } });

  // The clock tower, whose dark glazing runs from the entrance to the clock.
  const glazed = { ...dark, floors: 9 }, clocked = tower(s, block(street, [M - half, M + half], [-2 * half + .14, .14]), {
    glass: 17.1, shoulder: 18.6, top: 20.1, notch: .58, low: [0], strips: k => [[1.15], [-1.15, k ? glazed : [[2.5, { style: 'two_door', bays: 1 }], [17.1, { ...dark, floors: 18 }]]], [0]]
  });
  s.clock(clocked[0], half, 19.05, .88);
  // The tower at the back gate's corner: two strips on each side, open arches at its foot, the number high on its shoulder.
  const corner = tower(s, block(W(14), [.86, 7.66], [-6.72, .08]), {
    foot: 3.6, glass: 18, shoulder: 18.8, top: 20.4, notch: 2.5, proud: .1, low: [0, 0], strips: k => { const strip = { ...dark, floors: k < 2 ? 18 : 10 }; return [[1.3], [2.5, strip], [4.3, {}, .1], [5.5, strip], [0]]; }
  });
  for (const wall of corner.slice(0, 2)) for (const u of [1.15, 4.15]) s.box(wall, [u, u + 1.5], [0, .24], [3.52, 3.74], { ...white, under: true });
  s.number(corner[0], 3.13, 19.2, .92, 5, { out: .16 });

  // The entrance: three steps up to the doors, and before them a white slab on four posts.
  doorSteps(s, street, NORTH_APPROACHES.find(({ owner }) => owner === 'bldg_05'), '#d9d2c4');
  box(M - 4, M + 3.8, -4.1, .1, CANOPY.under, CANOPY.top, { ...white, under: SOFFIT, lid: { color: '#d9d6cc' } });
  for (const [u, v] of FIVE_POSTS) box(u - POST, u + POST, v - POST, v + POST, -.5, CANOPY.under, { ...white, lid: false });
  // The niche beside the street front: a slab over its doors, and steps as wide as the niche down to the lane.
  const porch = [[-7.45, 5.3], [-7.45, -1.7], [-4.4, -2.4], [.25, -2.4], [.25, 5.45]].map(([u, v]) => street.at(u, -v));
  s.body(porch, CANOPY.under, CANOPY.top - .1, { ...white, under: SOFFIT });
  const { us: [left, right], top: crown, foot } = NICHE;
  for (let k = 1; k < 6; k++) box(left, right, crown + (foot - crown) * k / 5, crown + (foot - crown) * (k - 1) / 5, -1, -.1 * k, { color: '#cfc5b4' });
  // Low white walls keep the beds.
  const kerb = { color: '#e9e9e4' }, { west, hedge, east } = FIVE_BEDS;
  box(west[0][0], west[0][1], west[1][0] - .22, west[1][0], -1, .06, kerb); box(west[0][1], left - .08, -2.85, -.35, -1, .24, kerb);
  box(hedge[0][0] + .9, hedge[0][1] + .2, hedge[1][0] - .28, hedge[1][0], -1, .1, kerb); box(hedge[0][1], hedge[0][1] + .2, hedge[1][0], hedge[1][1], -1, .1, kerb);
  box(east[0][0], east[0][1], east[1][0] - .24, east[1][0], -1, .1, kerb); box(east[0][1], 49.3, -.42, -.2, -1, .1, kerb);
}
