import { moved, wallFrom, wallsOf } from './building-shapes.js';
import { FLIGHT, hallAt, landingRing, ROUND, spiralAt } from './student-hall.js';

// Shared by the drawings of 학생회관: its colours, and tools that take places in metres in
// the frame of the building (x along its front, z towards the pond) and heights in campus
// units above its floor.

export const CREAM = '#ecdabd', STONE = '#ead9be', WHITE = '#f5f3ec', ROOF = '#ecebe7', DECK = '#dacbb2', PAINTED = '#b9c5cb', ROOFED = '#b1a48f', PINK_WALL = '#e0978a', STEP = '#d2cfc7', TREAD = '#bba492', INSIDE = '#f2e6cf', DARK = '#4a5351', SHADED = '#e4dfd4';
const BAND = [[-.78, -.42, '#cba995'], [-.42, .42, '#a5a090'], [.42, .78, '#cba995']];
/** What hangs over people: only the olive light of the ground reaches it, so its white leans to violet to look grey. */
export const SOFFIT = Object.freeze({ color: '#ffe8fa' });
export const cream = Object.freeze({ color: CREAM }), stone = Object.freeze({ color: STONE }), white = Object.freeze({ color: WHITE });

export function hallKit(s) {
  const ringOf = list => list.map(place => hallAt(...place)), line = (a, b) => wallFrom(hallAt(...a), hallAt(...b));
  /** The walls along a line of places; with the outside to the right of the way. */
  const linesOf = list => list.slice(1).map((q, i) => line(list[i], q));
  const F = wallFrom(hallAt(0, 0), hallAt(-2, 0)), U = x => -x / 2, V = z => z / 2;               // the front seen from the pond: +x lies on the left
  const box = (x0, x1, z0, z1, y0, y1, look) => s.box(F, [U(x1), U(x0)], [V(z0), V(z1)], [y0, y1], look);
  /** A stretch [u0, u1] of a wall along a line of points whose corners look rounded. */
  const bent = (points, [u0, u1], y0, y1, { bays = 1, floors = 1, turned = false, ...look }) => {
    const walls = points.slice(1).map((q, i) => wallFrom(points[i], q)), size = [(u1 - u0) / bays, (y1 - y0) / floors];
    const lean = (a, b) => { const x = a.x + b.x, z = a.z + b.z, by = (turned ? -1 : 1) / (Math.hypot(x, z) || 1); return [x * by, 0, z * by]; };
    const normals = points.map((_, i) => lean((walls[i - 1] ?? walls[i]).out, (walls[i] ?? walls[i - 1]).out));
    let run = 0;
    walls.forEach((wall, i) => {
      const a = Math.max(u0, run), b = Math.min(u1, run + wall.length), at = u => { const t = (u - run) / wall.length, p = wall.at(u - run); return { p, n: normals[i].map((v, k) => v + (normals[i + 1][k] - v) * t), c: (u - u0) / size[0] }; };
      if (b - a > 1e-3) {
        const [l, r] = turned ? [at(b), at(a)] : [at(a), at(b)];
        s.face([[l.p.x, y0, l.p.z], [r.p.x, y0, r.p.z], [r.p.x, y1, r.p.z], [l.p.x, y1, l.p.z]], [l.n, r.n, r.n, l.n], { ...look, cells: [[l.c, 0], [r.c, 0], [r.c, floors], [l.c, floors]], size, many: [bays, floors], seed: 7 + Math.round(y0 * 5) % 40 });
      }
      run += wall.length;
    });
    return run;
  };
  const longOf = points => points.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - points[i].x, q.z - points[i].z), 0);
  /** A thin white rail on a parapet. */
  const rail = (wall, y) => {
    s.box(wall, [0, wall.length], [-.11, -.05], [y + .13, y + .18], { ...white, under: true });
    for (let u = .5; u < wall.length; u += 2.4) s.box(wall, [u, u + .05], [-.1, -.05], [y, y + .13], { color: '#d9dcd6', lid: false });
  };
  /** The walls of a ring but for those edges that lie in other parts of the house. */
  const edgesOf = ({ ring, inner = [] }) => wallsOf(ringOf(ring)).filter(({ index }) => !inner.includes(index));
  /** A deck with its parapet, a rail on it along the front and its underside; where a flight of the stair arrives it is open. */
  const deck = ({ ring: places, open = [], inner = [] }, [low, floor, high], { rails = [], color = DECK, bands = [] } = {}) => {
    const ring = ringOf(places), inside = moved(ring, -.14);
    for (const wall of wallsOf(ring)) {
      const { index: i } = wall, a = inside[i], b = inside[(i + 1) % ring.length], p = wall.at(0), q = wall.at(wall.length);
      if (inner.includes(i)) continue;
      if (open.includes(i)) { s.wall(wall, low, floor, cream); continue; }
      s.wall(wall, low, high, cream);
      s.face([[p.x, high, p.z], [q.x, high, q.z], [b.x, high, b.z], [a.x, high, a.z]], [0, 1, 0], white);
      s.wall(wallFrom(b, a), floor, high, { color: SHADED, open: .85 });
      if (rails.includes(i)) rail(wall, high);
    }
    s.level([ring], floor, { color });
    s.level([ring], low, { up: false, ...SOFFIT });
    // Bands of darker slabs between two edges of rose, cut off along both of the lines that bound them.
    for (const [[x, z], [dx, dz], ...bounds] of bands) {
      const size = Math.hypot(dx, dz), ends = by => bounds.map(([[ax, az], [bx, bz]]) => { const px = x + dz * by / size, pz = z - dx * by / size, ex = bx - ax, ez = bz - az, t = ((ax - px) * ez - (az - pz) * ex) / (dx * ez - dz * ex); return [px + dx * t, pz + dz * t]; });
      for (const [from, to, paint] of BAND) { const [a, b] = ends(from), [d, c] = ends(to); s.level([ringOf([a, b, c, d])], floor + .012, { color: paint }); }
    }
  };
  /**
   * A flight of steps between two sides, seen from the side of its foot: `foot` and `head` are the two corners of the first and
   * of the last riser, left and right. Treads and risers; below it a sloped underside, `thick` under the treads, if it hangs free.
   */
  const flight = ([fl, fr], [hl, hr], many, y0, y1, look, thick = 0) => {
    const put = (a, b, t, y) => { const { x, z } = hallAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); return [x, y, z]; }, rise = (y1 - y0) / many, { out } = line(fl, fr);
    for (let k = 0; k < many; k++) {
      const t = k / (many - 1), next = (k + 1) / (many - 1), y = y0 + rise * k;
      s.face([put(fl, hl, t, y), put(fr, hr, t, y), put(fr, hr, t, y + rise), put(fl, hl, t, y + rise)], [out.x, 0, out.z], { ...look, open: .8 });
      if (k < many - 1) s.face([put(fl, hl, t, y + rise), put(fr, hr, t, y + rise), put(fr, hr, next, y + rise), put(fl, hl, next, y + rise)], [0, 1, 0], look);
    }
    if (thick) { const { x, z } = out, n = [x * .5, -.86, z * .5]; s.face([put(fl, hl, 0, y0 - thick), put(fr, hr, 0, y0 - thick), put(fr, hr, 1, y1 - rise - thick), put(fl, hl, 1, y1 - rise - thick)], n, SOFFIT); }
  };
  /** A landing of the stair around the pink wall: half a round with a white parapet. */
  const landing = place => {
    const { under, floor, top } = place, outer = ringOf(landingRing(place)), inner = ringOf(landingRing(place, .22));
    bent(outer, [0, longOf(outer)], under, top, white); bent(inner, [0, longOf(inner)], floor, top, { color: SHADED, open: .85, turned: true });
    outer.slice(1).forEach((q, i) => s.face([outer[i], q, inner[i + 1], inner[i]].map(({ x, z }) => [x, top, z]), [0, 1, 0], white));
    s.level([outer], floor, { color: TREAD }); s.level([outer], under, { up: false, ...SOFFIT });
  };
  /**
   * A flight between a landing and a deck, each given as [underside, floor, top of the parapet], from `s0` at the landing to `s1`; south-west of the
   * pink wall (`side` 1) or on its other side (-1). The white parapet climbs with it. `ground` is the foot of a flight that does not hang free.
   */
  const stairway = (side, [s0, s1], at, to, many, ground = null) => {
    const ends = [[s0, at], [s1, to]], [low, high] = at[1] < to[1] ? ends : [...ends].reverse(), across = a => FLIGHT.map(t => spiralAt(a, t * side)), [[a, p], [b, q]] = side > 0 ? ends : [...ends].reverse();
    flight(across(low[0]), across(high[0]), many, low[1][1], high[1][1], { color: TREAD });
    const wall = line(spiralAt(a, ROUND * side), spiralAt(b, ROUND * side)), n = wall.length, back = wallFrom(wall.at(n, -.11), wall.at(0, -.11)), put = (u, y, v) => { const { x, z } = wall.at(u, v); return [x, y, z]; };
    s.shape(wall, [[0, p[0]], [n, q[0]], [n, q[2]], [0, p[2]]], white);
    s.shape(back, [[0, q[1]], [n, p[1]], [n, p[2]], [0, q[2]]], { color: SHADED, open: .85 });
    s.face([put(0, p[2], 0), put(n, q[2], 0), put(n, q[2], -.11), put(0, p[2], -.11)], [0, 1, 0], white);
    if (ground === null) { const wide = -(ROUND - FLIGHT[0]) / 2; s.face([put(0, p[0], 0), put(n, q[0], 0), put(n, q[0], wide), put(0, p[0], wide)], [0, -1, 0], SOFFIT); }
    else s.shape(wall, [[0, ground], [n, ground], [n, q[0]], [0, p[0]]], { color: PINK_WALL });
  };
  return { ringOf, line, linesOf, F, U, V, box, bent, longOf, rail, edgesOf, deck, flight, landing, stairway };
}
