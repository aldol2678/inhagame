import { block } from './building-shapes.js';
import { METAL, WHITE } from './house-kit.js';
import { side, stretches } from './sports-ground.js';

// Parts that several things on the sports grounds are made of: bars, posts, panels,
// lamps, goals, fences and low walls. Fences are posts, rails and wires; the dark
// screens of the tennis courts are solid. Names and brands on boards and screens are
// left out.

export const DARK = '#3b464c', WIRE = '#5d6a70', PALE = '#e4e2da', STONE = '#d3ccbd';
const LIGHT = '#c3d8ea', SCREEN = '#4a5961';

/** A thin bar with three sides between two places given as [x, y, z]. */
export function bar(s, a, b, radius, color) {
  const d = b.map((v, i) => v - a[i]), long = Math.hypot(...d) || 1, [dx, dy, dz] = d.map(v => v / long);
  const e = Math.abs(dy) > .9 ? [1, 0, 0] : [0, 1, 0], f = [dy * e[2] - dz * e[1], dz * e[0] - dx * e[2], dx * e[1] - dy * e[0]], size = Math.hypot(...f), p = f.map(v => v / size);
  const q = [dy * p[2] - dz * p[1], dz * p[0] - dx * p[2], dx * p[1] - dy * p[0]], rim = [0, 1, 2].map(k => { const w = k * 2 * Math.PI / 3 + Math.PI / 2; return p.map((v, i) => v * Math.cos(w) + q[i] * Math.sin(w)); });
  rim.forEach((n, k) => {
    const m = rim[(k + 1) % 3], shift = (c, w) => c.map((v, i) => v + w[i] * radius), out = n.map((v, i) => v + m[i]), wide = Math.hypot(...out);
    s.face([shift(a, n), shift(b, n), shift(b, m), shift(a, m)], out.map(v => v / wide), { color });
  });
}
/** A wire: a flat ribbon, seen from both sides. */
function wire(s, wall, [u0, u1], y, color, wide = .024) {
  const p = wall.at(u0), q = wall.at(u1);
  for (const way of [1, -1]) s.face([[p.x, y - wide / 2, p.z], [q.x, y - wide / 2, q.z], [q.x, y + wide / 2, q.z], [p.x, y + wide / 2, p.z]], [wall.out.x * way, 0, wall.out.z * way], { color });
}
/** A square post on the ground. */
export const stake = (s, wall, u, v, [y0, y1], half, color) => s.body(block(wall, [u - half, u + half], [v - half, v + half]), y0, y1, { color });
/** A panel in the line of a wall, seen from both sides. */
export function panel(s, wall, [u0, u1], [y0, y1], color, v = 0) {
  for (const way of [1, -1]) { const p = wall.at(u0, v), q = wall.at(u1, v); s.face([[p.x, y0, p.z], [q.x, y0, q.z], [q.x, y1, q.z], [p.x, y1, p.z]], [wall.out.x * way, 0, wall.out.z * way], { color, open: .92 }); }
}
/** A lamp on a pole; `heads` are the places of its lights along the line of the wall. */
export function lamp(s, wall, u, v, high, { color = '#eceeec', heads = [-.28, .28] } = {}) {
  s.post(wall, u, v, [0, high], .055, { color, sides: 5 });
  s.box(wall, [u + Math.min(...heads) - .1, u + Math.max(...heads) + .1], [v - .035, v + .035], [high - .1, high - .03], { color, under: true });
  for (const h of heads) s.box(wall, [u + h - .13, u + h + .13], [v - .1, v + .16], [high - .06, high + .04], { color: '#fbf6e4', under: true });
}
/** A mast with a frame of floodlights at its top, which shine to the outer side of `wall`. */
export function floodlight(s, wall, high, radius = .11) {
  s.post(wall, 0, 0, [0, high], radius, { color: METAL, sides: 6 });
  for (const y of [high - .95, high - .55, high - .15]) {
    s.box(wall, [-.8, .8], [-.03, .03], [y, y + .06], { color: METAL });
    for (const u of [-.65, -.22, .22, .65]) s.box(wall, [u - .15, u + .15], [.04, .2], [y - .1, y + .16], { color: '#f6f3e6', under: true });
  }
}
/** A football goal: `wall` runs from post to post as seen from the pitch. */
export function goal(s, wall, high, deep, radius, strand) {
  const long = wall.length, place = (u, v, y) => { const { x, z } = wall.at(u, v); return [x, y, z]; };
  for (const u of [0, long]) { bar(s, place(u, 0, 0), place(u, 0, high), radius, WHITE); bar(s, place(u, 0, high), place(u, -deep * .4, high), radius * .6, WHITE); bar(s, place(u, -deep * .4, high), place(u, -deep, 0), radius * .6, WHITE); bar(s, place(u, 0, .03), place(u, -deep, .03), radius * .6, WHITE); }
  bar(s, place(-radius, 0, high), place(long + radius, 0, high), radius, WHITE);
  const many = Math.round(long / strand);
  for (let k = 1; k < many; k++) { const u = long * k / many; bar(s, place(u, 0, high), place(u, -deep * .4, high), .011, '#dfe5e6'); bar(s, place(u, -deep * .4, high), place(u, -deep, 0), .011, '#dfe5e6'); }
  for (const t of [0, .33, .66]) bar(s, place(0, -deep * (.4 + .6 * t), high * (1 - t)), place(long, -deep * (.4 + .6 * t), high * (1 - t)), .011, '#dfe5e6');
}

/** A fence with its posts, rails and wires; the levels of the ground are taken for every bay. */
export function fence(s, { kind, high, board, screen = 0, from, to, gates }, lift) {
  const wall = side(from, to), every = kind === 'cage' ? 2.4 : 3;
  for (const [a, b] of stretches(wall.length, gates)) {
    const many = Math.max(1, Math.round((b - a) / every)), step = (b - a) / many;
    for (let k = 0; k <= many; k++) { lift(wall.at(a + step * k)); stake(s, wall, a + step * k, 0, [-.1, high], kind === 'cage' ? .05 : .04, DARK); }
    for (let k = 0; k < many; k++) {
      const u0 = a + step * k, u1 = u0 + step, p = wall.at(u0), q = wall.at(u1), rail = (y, radius) => bar(s, [p.x, y, p.z], [q.x, y, q.z], radius, DARK);
      lift(wall.at((u0 + u1) / 2));
      if (kind === 'wall') { s.box(wall, [u0, u1], [-.07, .07], [-.1, high], { color: '#efefea' }); continue; }
      rail(high, .035);
      if (board) { s.box(wall, [u0, u1], [-.04, .04], [-.05, .42], { color: { dark: '#454f53', light: LIGHT, white: '#f1f0ea' }[board] ?? PALE }); for (let y = .95; y < high - .2; y += .55) wire(s, wall, [u0, u1], y, WIRE); }
      if (screen) { panel(s, wall, [u0, u1], [.06, high * screen], SCREEN); if (screen < 1) for (const y of [1.2, 1.5]) wire(s, wall, [u0, u1], y, WIRE); }
    }
  }
}

/** A low wall along a line whose top follows `tops`, [part of the way, height]; it reaches down to `low`. */
export function ridge(s, p, q, tops, low, half, color) {
  const wall = side(p, q), long = wall.length, look = { color };
  for (let k = 1; k < tops.length; k++) {
    const [[t, y], [r, z]] = [tops[k - 1], tops[k]], us = [t * long, r * long];
    s.shape(wall, [[us[0], low], [us[1], low], [us[1], z], [us[0], y]], { ...look, out: half });
    s.shape(side(q, p), [[long - us[1], low], [long - us[0], low], [long - us[0], y], [long - us[1], z]], { ...look, out: half });
  }
  s.sheet(wall, tops.map(([t, y]) => [t * long, y]), [-half, half], look);
  for (const [[t, y], end] of [[tops[0], side(inPair(wall.at(0, -half)), inPair(wall.at(0, half)))], [tops.at(-1), side(inPair(wall.at(long, half)), inPair(wall.at(long, -half)))]]) if (y > low) s.wall(end, low, y, look);
}
const inPair = ({ x, z }) => [x, z];
