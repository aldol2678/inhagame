import { besides, wallFrom } from './building-shapes.js';
import { LIBRARY_LINE } from './library-front.js';
import { hillGround } from './raised-ground.js';

// Walls, railings and other upright things before a house, given in the frame of
// its front: `u` along it, `v` out to the road. Around 정석학술정보관 and behind 본관
// they stand on the hills, heights counted from the lawns of the canal.

export const COPING = '#efece4', RAILING = '#f4f4ef';

/** Points on a line of [u, v] places, no farther than `gap` apart. */
export const spread = (line, gap) => line.flatMap((p, i) => {
  if (!i) return [p];
  const from = line[i - 1], parts = Math.max(1, Math.round(Math.hypot(p[0] - from[0], p[1] - from[1]) / gap));
  return Array.from({ length: parts }, (_, k) => [0, 1].map(n => from[n] + (p[n] - from[n]) * (k + 1) / parts));
});

export function hillWalls(s, L = LIBRARY_LINE, ground = (u, v) => { const { x, z } = L.at(u, v); return hillGround(x, z); }) {
  const { x: ox, z: oz } = L.out, { x: ax, z: az } = L.along;
  const put = (u, v, y) => { const p = L.at(u, v); return [p.x, y, p.z]; }, line = (p, q) => wallFrom(L.at(...p), L.at(...q));

  /** An upright slab along [u, v] places; its foot and its top follow two functions. The pattern of its look stays on its sides. */
  const slab = (points, half, low, high, look = { color: COPING }) => {
    const [left, right] = besides(points, half), last = points.length - 1, cap = { ...look, style: 'plain' };
    for (let i = 1; i <= last; i++) {
      const [a, b] = [points[i - 1], points[i]], y0 = Math.min(low(...a), low(...b)), y = [high(...a), high(...b)], du = b[0] - a[0], dv = b[1] - a[1], long = Math.hypot(du, dv);
      for (const [side, sign] of [[left, 1], [right, -1]]) { const n = [-dv / long * sign, du / long * sign]; s.face([put(...side[i - 1], y0), put(...side[i], y0), put(...side[i], y[1]), put(...side[i - 1], y[0])], [ax * n[0] + ox * n[1], 0, az * n[0] + oz * n[1]], look); }
      s.face([put(...left[i - 1], y[0]), put(...left[i], y[1]), put(...right[i], y[1]), put(...right[i - 1], y[0])], [0, 1, 0], cap);
    }
    for (const [i, k] of [[0, 1], [last, last - 1]]) { const du = points[i][0] - points[k][0], dv = points[i][1] - points[k][1], long = Math.hypot(du, dv), y0 = low(...points[i]); s.face([put(...left[i], y0), put(...right[i], y0), put(...right[i], high(...points[i])), put(...left[i], high(...points[i]))], [(ax * du + ox * dv) / long, 0, (az * du + oz * dv) / long], look); }
  };
  /** A railing, white if nothing else is said: a post at every [u, v], a bar on top and one below it; `foot` tells what it stands on. */
  const rail = (points, foot, high = .44, color = RAILING) => points.forEach((p, i) => {
    const next = points[i + 1], wall = line(p, next ?? [2 * p[0] - points[i - 1][0], 2 * p[1] - points[i - 1][1]]), y = foot(...p);
    s.box(wall, [-.025, .025], [-.025, .025], [y - .04, y + high], { color });
    if (!next) return;
    const rise = foot(...next) - y, a = wall.at(0), b = wall.at(wall.length);
    for (const [low, top] of [[high - .02, high + .035], [high * .45, high * .45 + .04]]) {
      for (const side of [1, -1]) s.face([[a.x, y + low, a.z], [b.x, y + rise + low, b.z], [b.x, y + rise + top, b.z], [a.x, y + top, a.z]], [wall.out.x * side, 0, wall.out.z * side], { color });
      const [c, d, e, f] = [wall.at(0, .03), wall.at(wall.length, .03), wall.at(wall.length, -.03), wall.at(0, -.03)];
      s.face([[c.x, y + top, c.z], [d.x, y + rise + top, d.z], [e.x, y + rise + top, e.z], [f.x, y + top, f.z]], [0, 1, 0], { color });
    }
  });
  return { put, line, ground, slab, rail };
}
