import { block as area, inward, keepsShape, moved, partOf } from './building-shapes.js';

// What the houses around the campus are put together from (neighbour-houses.js, college-houses.js).

const TANK = ['#4b86c4', '#e3bd4d', '#d9dcdb'];

/** Numbers that belong to a place: the same house looks the same every time. */
export const dice = (x, z) => k => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
export const pick = (list, chance) => list[Math.min(list.length - 1, Math.floor(chance * list.length))];
export const sizeOf = ring => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.x * q.z - q.x * p.z; }, 0)) / 2;
export const isBox = walls => walls.length === 4 && walls.every((wall, i) => Math.abs(wall.along.x * walls[(i + 1) % 4].along.x + wall.along.z * walls[(i + 1) % 4].along.z) < .2);
export const longest = walls => walls.reduce((best, wall) => wall.length > best.length ? wall : best);

/** One face from below the ground up to `y1`; the rows of windows are counted from the floor of the house. */
export function skin(s, wall, low, y0, y1, { color, style, bay = 2.4, floors = 1, least = 1.5, ...rest }) {
  const a = wall.at(0), b = wall.at(wall.length), across = Math.max(1, Math.round(wall.length / bay)), size = [wall.length / across, (y1 - y0) / floors], foot = (low - y0) / size[1];
  s.face([[a.x, low, a.z], [b.x, low, b.z], [b.x, y1, b.z], [a.x, y1, a.z]], [wall.out.x, 0, wall.out.z], {
    color, style: wall.length < least ? 'plain' : style, cells: [[0, foot], [across, foot], [across, floors], [0, floors]], size, many: [across, floors],
    seed: Math.round(Math.abs(a.x * 13.7 + a.z * 21.1 + y0 * 3.3)) % 61, ...rest
  });
}

/** A flat roof whose rim is the top of the walls, which end at `y`. */
export function flat(s, ring, y, color, { rim = .32, wide = .2, cap = '#e9e5da' } = {}) {
  if (rim && keepsShape(ring, moved(ring, -wide - .1))) s.roof([ring], y - rim, { color, rim, wide, cap, shade: 0 });
  else { s.level([ring], y, { color, style: 'roof' }); s.shades([ring], y); }
}
/** What stands on it: the head of the stairs and a water tank. */
export function upstairs(s, front, deep, y, color, d) {
  if (front.length < 3 || deep < 3) return;
  const right = d(21) < .5, u = right ? front.length - .5 : .5, wide = 1.5 + d(22) * .5, us = right ? [u - wide, u] : [u, u + wide], v = -deep * .5 - .2;
  s.box(front, us, [v - .85, v + .85], [y, y + 1.15], { color, lid: { color: '#c9c6bb' } });
  if (d(23) < .55 && front.length > 4.2) { const at = right ? 1.1 : front.length - 1.1; s.box(front, [at - .38, at + .38], [v - .38, v + .38], [y + .12, y + .9], { color: pick(TANK, d(24)) }); }
}
/** Something flat on a wall: a board, a roof over a door, a cooling unit. Its back is left out. */
export function bump(s, wall, [u0, u1], out, [y0, y1], { color, under = true }) {
  const lid = area(wall, [u0, u1], [0, out]);
  s.wall(partOf(wall, u0, u1, out), y0, y1, { color });
  s.wall(inward(wall, u0, 0, out), y0, y1, { color }); s.wall(inward(wall, u1, out, 0), y0, y1, { color });
  s.level([lid], y1, { color });
  if (under) s.level([lid], y0, { up: false, color, open: .55 });
}
export const deepOf = (ring, front) => ring.reduce((most, { x, z }) => { const p = front.at(0); return Math.max(most, (p.x - x) * front.out.x + (p.z - z) * front.out.z); }, 0);
