import { inward, partOf } from './building-shapes.js';
import { bump, flat, skin } from './neighbour-kit.js';

// The technical college next to the campus, house by house, and the front house of the
// aviation high school beside it, as far as aerial photographs of November 2026 show them. Outlines and names come from the open map,
// heights were measured on the walls (about a metre more or less). Backs that no
// photograph shows repeat the front. Names and emblems on the houses are left out.

const WHITE = '#efeeea', PANEL = '#e8e5de', CONCRETE = '#b9b7b1', TEAL = Object.freeze({ color: '#3d7c76', style: 'cafe_dark', least: 0 }), SOLAR = Object.freeze({ color: '#5d6b80', style: 'solar' });
const edge = ({ walls }, k) => walls.find(({ index }) => index === k);

/** Every wall of the outline from the ground to the roof: `looks` by the number of its side, the others wear `rest`. */
function walls(s, h, rest, looks = {}) {
  for (const wall of h.walls) { const look = wall.index in looks ? looks[wall.index] : {}; if (look) skin(s, wall, h.low, 0, h.high, { floors: h.floors, ...rest, ...look }); }
}
/** Panels for sunlight lying flat on a roof, in fields along a wall. */
function panels(s, wall, fields, [v0, v1], y) {
  for (const [u0, u1] of fields) { const p = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(([u, v]) => wall.at(u, v)); s.face(p.map(({ x, z }) => [x, y, z]), [0, 1, 0], { ...SOLAR, cells: [[0, 0], [u1 - u0, 0], [u1 - u0, (v1 - v0) / 1.6], [0, (v1 - v0) / 1.6]], size: [1, 1.6] }); }
}
/** The head of a staircase on a roof. */
const head = (s, wall, us, vs, y, high = 1.3, color = WHITE) => s.box(wall, us, vs, [y - .4, y + high], { color, lid: { color: '#dfe3e2' } });

/** 본관: a long narrow white house of five floors, all windows, with a tall portal and three broad pillars; its roof has a pale blue edge. */
function mainHall(s, h) {
  const { ring, low, high, floors } = h, front = edge(h, 1), end = edge(h, 0), [a, b] = [14.2, 22.5], top = 3.75, storey = high / floors;
  walls(s, h, { color: WHITE, style: 'school', bay: 3 }, { 0: { style: 'plain' }, 1: { style: 'school_frames', bay: 1.5 } });
  for (let k = 0; k < floors; k++) s.wall(partOf(end, 2.3, 3.2, .02), storey * k + .75, storey * k + 1.4, { color: '#3b464b' });
  flat(s, ring, high, '#dfe3e2', { rim: .4, wide: .32, cap: '#bcd8e8' });
  s.body(ring.slice(12, 18), high - .4, high + 1.5, { color: WHITE, lid: { color: '#dfe3e2' } });
  head(s, front, [33.5, 36.8], [-4.4, -1.9], high); s.box(front, [23.2, 27.4], [-3.9, -1.7], [high - .4, high + .35], { color: '#dfe8ee', lid: { color: '#46678f' } });
  s.wall(partOf(front, a + .4, b - .2, .03), 0, 2.75, { color: '#d9dcd8', style: 'shop', bay: 1.7 });
  s.box(front, [a, b], [0, 1.7], [top - .8, top], { color: '#f4f3ef', under: true });
  for (const u of [a, 18.5, 20.2, 21.9]) s.box(front, [u, u + .6], [.95, 1.6], [low, top - .8], { color: '#f4f3ef', lid: false });
}

/** 5호관: two white wings with green windows, and between them a round tower of concrete with open landings. */
function roundTower(s, h) {
  const { ring, high } = h, front = edge(h, 6), slit = { color: CONCRETE, style: 'two_slot', bay: 2, least: 0 }, open = { color: CONCRETE, style: 'law_balcony', bay: 1.6, least: 0 }, blank = { style: 'plain' };
  walls(s, h, { color: WHITE, style: 'school', bay: 2.6 }, { 1: blank, 2: blank, 3: blank, 4: blank, 5: blank, 7: slit, 8: slit, 9: slit, 10: open, 11: open, 12: open, 14: blank, 15: blank, 16: { ...TEAL, bay: 1.4 }, 17: blank });
  flat(s, ring, high, '#cdd3d5', { rim: .4, wide: .28, cap: '#f2f2ee' });
  // The round top stands a little above the roofs of the wings.
  const [p, q, r] = [ring[8], ring[10], ring[13]], [px, pz, qx, qz] = [q.x - p.x, q.z - p.z, r.x - p.x, r.z - p.z], d = 2 * (px * qz - pz * qx), e = px * px + pz * pz, f = qx * qx + qz * qz, c = { x: p.x + (qz * e - pz * f) / d, z: p.z + (px * f - qx * e) / d };
  const from = front.at(0), u = (c.x - from.x) * front.along.x + (c.z - from.z) * front.along.z, v = (c.x - from.x) * front.out.x + (c.z - from.z) * front.out.z;
  s.post(front, u, v, [high - .45, high + .4], Math.hypot(p.x - c.x, p.z - c.z) + .04, { color: CONCRETE, sides: 14, lid: '#dadcda' });
  head(s, edge(h, 13), [9.6, 12.6], [-4.6, -2.2], high, 1.1);
}

/** 도서관(7호관): bands of windows on beige walls, parted by two tall dark strips. */
function library(s, h) {
  const { ring, high } = h, dark = { color: '#5d4a42', style: 'plain' }, front = edge(h, 11);
  walls(s, h, { color: '#e0dbce', style: 'office_band', bay: 1.5 }, { 6: { style: 'plain' }, 9: dark, 13: dark, 17: { style: 'plain' } });
  flat(s, ring, high, '#e4e3dc', { rim: .4, wide: .28, cap: '#f0eee6' });
  head(s, front, [4.2, 8.6], [-5.6, -2.6], high, 1.1, '#e6e2d8'); head(s, front, [-2.6, -.6], [-5, -3.2], high, .8, '#e6e2d8');
}

/** 6호관: a long hall of two floors under a pale blue metal roof. */
function longHall(s, h) {
  const { ring, high } = h, front = edge(h, 2), deep = edge(h, 1).length;
  walls(s, h, { color: '#f1eee4', style: 'school', bay: 2.3 }, { 1: { style: 'plain' }, 3: { style: 'plain' } });
  s.gable(front, [0, front.length], [-deep, 0], high, 1.65, { color: '#8fbbdf', end: '#f1eee4', over: .55 }); s.shades([ring], high + .5);
}

/** 4호관: the big one. White panels, blank above the fourth floor, and green glass round the western corner. */
function bigHall(s, h) {
  const { ring, low, high } = h, front = edge(h, 2), side = edge(h, 1), long = front.length, cut = 4.3, rows = 8.3, end = side.length - 2.7;
  const glass = (wall, out = 0) => { skin(s, partOf(wall, 0, wall.length, out), low, 0, high - .5, { ...TEAL, bay: 1.4, floors: 6 }); s.wall(partOf(wall, 0, wall.length, out), high - .5, high, { color: PANEL }); };
  glass(partOf(front, 0, cut)); glass(partOf(side, end, side.length));
  skin(s, partOf(side, 0, end), low, 0, high, { color: PANEL, style: 'home_small', bay: 2.2, floors: 6 });
  skin(s, partOf(front, cut, long), low, 0, rows, { color: PANEL, style: 'office', bay: 1.95, floors: 4 });
  s.wall(partOf(front, cut, long), rows, high, { color: PANEL, style: 'slabs', size: [1.95, .85] });
  s.wall(partOf(front, cut + .5, cut + 1.5, .02), rows + .8, rows + 1.7, { color: '#4a8a84' });
  s.wall(partOf(front, long - 7, long - .5, .05), high - 2.2, high - .7, { color: '#a3917f', style: 'slabs', size: [7, .3] });
  skin(s, partOf(front, long - 2.9, long - .5, .04), 2.1, 2.1, rows, { ...TEAL, bay: 1.2, floors: 3 });
  for (const k of [0, 3]) skin(s, edge(h, k), low, 0, high, { color: PANEL, style: 'office', bay: 2.6, floors: 6 });
  flat(s, ring, high, '#a9b0b6', { rim: .3, wide: .3, cap: '#eceae4' });
  panels(s, front, [[1.2, 9], [10, 18], [19, long - 1.2]], [-side.length + 1.2, -1.2], high - .14);
}

/** 10호관: three floors of broad windows, small square ones above them, and a link of dark glass to the big hall. */
function laboratory(s, h) {
  const { ring, walls: all, low, high } = h, upper = high * .76, south = edge(h, 1);
  for (const wall of all) { skin(s, wall, low, 0, upper, { color: WHITE, style: 'school', bay: 2.6, floors: 3 }); skin(s, wall, upper, upper, high, { color: WHITE, style: 'home_small', bay: 1.3 }); }
  flat(s, ring, high, '#e3e5e3', { rim: .35, wide: .26, cap: '#f4f4f0' });
  head(s, edge(h, 0), [15, 18.5], [-5.4, -2.6], high, 1.5);
  s.box(south, [south.length - 1.9, south.length], [0, 2.6], [low, high - .8], { ...TEAL, color: '#2f5f74', bay: 1.3, floors: 3, lid: { color: '#6f7d84' } });
}

/** 3호관: dark red brick behind a low terrace with yellow parasols; a strip of green glass under a bowed roof. */
function brickHall(s, h) {
  const { ring, low, high } = h, front = edge(h, 2), long = front.length, deep = edge(h, 1).length, back = 9.8, terrace = 2.1, eaves = terrace + 2.04 * 4, BRICK = '#96463b';
  s.box(front, [0, long], [-back, 0], [low, terrace], { color: '#74382f', lid: { color: '#b39a89', style: 'roof' } });
  s.box(front, [0, long], [-deep, -back], [low, high], { walls: ({ index, length }) => index ? { color: BRICK, style: length > 5 && index !== 3 ? 'office' : 'plain', bay: 1.95, floors: 5 } : null, color: BRICK, lid: { color: '#c9ccc8', style: 'roof' } });
  for (const [from, to, look] of [[0, 8.4, { color: BRICK, style: 'office', bay: 1.95 }], [8.4, 11.3, { ...TEAL, bay: 1.4 }], [11.3, long, { color: BRICK, style: 'office', bay: 1.95 }]]) {
    const wall = partOf(front, from, to, -back); skin(s, wall, terrace, terrace, eaves, { ...look, floors: 4 }); s.wall(wall, eaves, high, { color: look.style === 'office' ? BRICK : '#6e5a55' });
  }
  s.shades([ring], terrace);
  s.vault(inward(front, 2.1, -deep + .5, -back + .3), [0, deep - back - .2], [-9.9, 0], high - .05, 2, { color: '#57423e', end: '#7f4a40', segments: 7 });
  // A tower at the back corner, white balconies between it and the house.
  s.box(front, [-.2, 3], [-deep - .1, -deep + 4.6], [low, high + .9], { color: '#8d4036', lid: { color: '#7c6a64' } });
  for (let k = 1; k < 5; k++) s.box(front, [-.55, 0], [-deep + 4.6, -deep + 6.3], [terrace + 2.04 * k - .5, terrace + 2.04 * k + .1], { color: '#eceae6', under: true });
  for (const u of [1.6, 3.8, 6, 8.2, 10.4]) s.post(front, u, -1.8, [terrace + 1.1, terrace + 1.36], 1, { sides: 6, color: '#f2c04a' });
}

/** 2호관: a long house of dark brick with pairs of white windows; paler brick and glass at its southern end. */
function brickRow(s, h) {
  const { ring, low, high, floors } = h, long = edge(h, 1), end = edge(h, 2), DARK = '#7f3c34', PALE = '#b15c4d';
  for (const wall of h.walls) if (wall !== end) skin(s, wall, low, 0, high, { color: DARK, style: 'school_frames', bay: 2.4, floors });
  skin(s, end, low, 0, high, { color: PALE, style: 'plain' });
  skin(s, partOf(end, 3.2, 6.4, .03), low, 0, high - .6, { ...TEAL, color: '#2f6476', bay: 1.6, floors });
  s.wall(partOf(long, long.length - 3.4, long.length, .02), low, high, { color: PALE });
  flat(s, ring, high, '#9aa1a8', { rim: .3, wide: .24, cap: '#c9aca2' });
  panels(s, long, [[1.4, 8], [9, 16], [17, 23]], [-7.6, -1.4], high - .14);
}

/** 1호관: a long white front of four floors; the staircase is a white shaft with louvres beside it. */
function firstHall(s, h) {
  const { ring, low, high, floors } = h, front = edge(h, 1), LOUVRES = { color: '#cfd1ce', style: 'slabs', size: [9, .26] };
  walls(s, h, { color: WHITE, style: 'school', bay: 2.3 }, { 0: { style: 'plain' }, 1: null });
  for (const [from, to] of [[0, 4.2], [11, 37.8], [40.2, front.length]]) skin(s, partOf(front, from, to), low, 0, high, { color: WHITE, style: 'school', bay: 2.3, floors, least: .9 });
  for (const [from, to] of [[9.4, 11], [37.8, 40.2]]) s.wall(partOf(front, from, to, -.12), low, high, LOUVRES);
  s.box(front, [4.2, 9.4], [-3.4, .3], [low, high + 1.5], { color: '#f3f2ee', lid: { color: '#dfe3e2' } });
  bump(s, front, [3.4, 12.2], 2.3, [2.05, 2.4], { color: '#f3f2ee' });
  s.wall(partOf(front, 4.6, 9, .33), 0, 1.9, { color: '#7f8f92', style: 'shop', bay: 1.5 });
  flat(s, ring, high, '#a7adb2', { rim: .3, wide: .28, cap: '#f1f0ec' });
  panels(s, front, [[11.5, 20], [21, 30], [31, 40]], [-5.6, -1.1], high - .14);
}

/** The pale house south of 1호관: six floors of narrow upright windows, panels for sunlight on its roof. */
function slitHall(s, h) {
  const { ring, high } = h, long = h.walls.reduce((best, wall) => wall.length > best.length ? wall : best);
  walls(s, h, { color: '#dfe2e1', style: 'dream_slit', bay: 1.55 });
  flat(s, ring, high, '#b4bbc0', { rim: .3, wide: .26, cap: '#eceeec' });
  panels(s, long, [[1.4, 8.6], [10, long.length - 1.4]], [-3.9, -.9], high - .14);
}

/** The house beyond the yard with the aircraft: orange brick, a dark storey above it, a wide roof that climbs over a band of glass. */
function orangeHall(s, h) {
  const { ring, low } = h, front = edge(h, 4), BRICK = '#c98560', DARK = '#968775', GLASS = '#3f8d89', deep = 16.6, from = 9.4, to = 31.4, band = 5.6, eaves = 7.7, first = 8.5, last = 10.6;
  const rows = (wall, y = eaves) => { skin(s, wall, low, 0, band, { color: BRICK, style: 'school', bay: 2.7, floors: 2 }); skin(s, wall, band, band, y, { color: DARK, style: 'school', bay: 2.7 }); };
  for (const wall of h.walls) if (wall !== front) rows(wall);
  for (const [a, b] of [[0, from], [from, 14.6], [20.6, front.length]]) rows(partOf(front, a, b));
  flat(s, ring, eaves, '#e6e8e8', { rim: .2, wide: .24, cap: '#b5a897' });
  // The roof of the large hall climbs along the front; what is open below it is glass.
  const roofAt = u => first + (last - first) * (u - from) / (to - from), at = (u, v, y) => { const p = front.at(u, v); return [p.x, y, p.z]; }, o = front.out, a = front.along, slope = (last - first) / (to - from), n = Math.hypot(1, slope), wide = to - from;
  s.face([at(from - .3, .5, roofAt(from - .3)), at(to + .3, .5, roofAt(to + .3)), at(to + .3, -deep, roofAt(to + .3)), at(from - .3, -deep, roofAt(from - .3))], [-a.x * slope / n, 1 / n, -a.z * slope / n], { color: '#c9cdd0', style: 'seam', cells: [[0, 0], [wide / .55, 0], [wide / .55, deep], [0, deep]], size: [.55, 1] });
  s.shape(front, [[from, eaves], [to, eaves], [to, roofAt(to)], [from, roofAt(from)]], { color: DARK, out: -.02 });
  s.shape(front, [[14.6, eaves + .1], [to - .3, eaves + .1], [to - .3, roofAt(to) - .2]], { color: '#5b9a95', style: 'pane', bay: 1.1, tall: 3, out: .02 });
  s.wall(partOf(front, from, 14, .04), band, eaves + .75, { color: '#ecd394' }); s.wall(partOf(front, from + .35, from + 2.5, .06), band + .45, band + 1.45, { color: GLASS });
  for (const [u, side] of [[from, -1], [to, 1]]) s.face([at(u, 0, eaves), at(u, -deep, eaves), at(u, -deep, roofAt(u)), at(u, 0, roofAt(u))], [a.x * side, 0, a.z * side], { color: DARK });
  s.face([at(from, -deep, eaves), at(to, -deep, eaves), at(to, -deep, roofAt(to)), at(from, -deep, roofAt(from))], [-o.x, 0, -o.z], { color: DARK });
  // The portal: a gable of brick over a tall window and a door.
  s.box(front, [14.6, 20.6], [-.4, .55], [low, band + .1], { color: BRICK, lid: { color: '#e3dccb' } });
  s.shape(front, [[14.6, band + .1], [20.6, band + .1], [17.6, band + 1.5]], { color: BRICK, out: .55 });
  skin(s, partOf(front, 15.6, 19.6, .58), 1.9, 1.9, 5.2, { ...TEAL, color: '#4d6f74', bay: 1, floors: 3 });
  bump(s, front, [14.9, 20.3], 1.9, [1.55, 1.85], { color: '#ddd3c0' }); s.wall(partOf(front, 16, 19.2, .58), 0, 1.5, { color: '#54666a', style: 'shop', bay: 1.6 });
}

/**
 * How each of them is drawn, how high a floor is and what comes on top of the last
 * one, and the colour it has from afar. The open map calls most of them by number.
 */
export const COLLEGE = Object.freeze({
  college_main: { draw: mainHall, tall: [1.95, .5], wall: WHITE }, college_1: { draw: firstHall, tall: [1.95, .5], wall: WHITE }, college_2: { draw: brickRow, tall: [1.9, .4], wall: '#7f3c34' },
  college_3: { draw: brickHall, tall: [2.1, .6], wall: '#96463b' }, college_4: { draw: bigHall, tall: [2, .5], wall: PANEL }, college_5: { draw: roundTower, tall: [1.95, .5], wall: WHITE },
  college_6: { draw: longHall, tall: [2.4, 0], wall: '#f1eee4' }, college_7: { draw: library, tall: [1.95, .5], wall: '#e0dbce' }, college_10: { draw: laboratory, tall: [1.95, .5], wall: WHITE },
  college_slab: { draw: slitHall, tall: [1.95, .4], wall: '#dfe2e1' }, aviation_school: { draw: orangeHall, tall: [2.57, 0], wall: '#c98560' }
});
