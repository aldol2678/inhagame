import { partitionCourtyard } from '../campus-facilities.js';
import { triangulatePolygon } from '../reality-adapter.js';
import { styleId } from './building-styles.js';
import { engravedStrokes } from './lettering.js';

// Walls, roofs and the small things on them, collected in campus coordinates (x east, z north, y up from the floor of the house).
// Everything here is plain numbers; buildings.js turns them into meshes.

const TOP = 99;                      // nothing juts out above this wall
const signedArea = ring => ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.x * q.z - q.x * p.z; }, 0) / 2;

/** A stretch of wall: `at(u, out)` lies `u` from its left end as seen from outside, and `out` in front of it. */
export function wallFrom(p, q, index = 0) {
  const length = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / length, dz = (q.z - p.z) / length;
  return { index, length, along: { x: dx, z: dz }, out: { x: dz, z: -dx }, at: (u, out = 0) => ({ x: p.x + dx * u + dz * out, z: p.z + dz * u - dx * out }) };
}

/** Part of a wall; a negative place counts from its right end. */
export function partOf(wall, from = 0, to = wall.length, out = 0) {
  const place = u => u < 0 ? wall.length + u : u;
  return wallFrom(wall.at(place(from), out), wall.at(place(to), out), wall.index);
}

/** The walls of a ring in walking order with the house on the left. `index` is the edge in the campus data. */
export function wallsOf(ring, { hole = false } = {}) {
  const edges = ring.map((p, index) => ({ index, p, q: ring[(index + 1) % ring.length] }));
  const turned = signedArea(ring) > 0 === hole;
  return (turned ? edges.reverse().map(({ index, p, q }) => ({ index, p: q, q: p })) : edges).map(({ index, p, q }) => wallFrom(p, q, index));
}

/** The corners of a ring after every wall has moved `by` outwards (negative: into the house). */
export function moved(ring, by, { hole = false } = {}) {
  const walls = wallsOf(ring, { hole });
  return walls.map((wall, i) => {
    const { out: a } = walls[(i + walls.length - 1) % walls.length], { out: b } = wall, corner = wall.at(0);
    const reach = by / Math.max(.35, 1 + a.x * b.x + a.z * b.z);
    return { x: corner.x + (a.x + b.x) * reach, z: corner.z + (a.z + b.z) * reach };
  });
}

/** Whether moving the walls left every one of them facing the same way. */
export const keepsShape = (before, after) => before.every((p, i) => {
  const q = before[(i + 1) % before.length], a = after[i], b = after[(i + 1) % after.length];
  return (q.x - p.x) * (b.x - a.x) + (q.z - p.z) * (b.z - a.z) > 0;
});

/** Several walls in one line taken as one, from the left end of the first to the right end of the last. */
export const joined = (first, last) => wallFrom(first.at(0), last.at(last.length), first.index);

/** A frame that runs into the house at `u`, from `v0` to `v1` before the wall; its outside is the wall's right. */
export const inward = (wall, u, v0, v1) => wallFrom(wall.at(u, v0), wall.at(u, v1), wall.index);

/** Four corners in the frame of a wall, walking with the inside on the left. */
export const block = (wall, [u0, u1], [v0, v1]) => [wall.at(u0, v1), wall.at(u1, v1), wall.at(u1, v0), wall.at(u0, v0)];

/** Points of a quarter turn or another arc in the plane of a wall; angles in degrees, 0 to the right, 90 up. */
export const arc = (u, y, radius, from, to, steps = 6) => Array.from({ length: steps + 1 }, (_, k) => {
  const a = (from + (to - from) * k / steps) * Math.PI / 180;
  return [u + Math.cos(a) * radius, y + Math.sin(a) * radius];
});

/** Two lines beside a line in the plane of a wall, `half` away from it, with mitred corners. */
export function besides(points, half) {
  const shift = points.map((p, i) => {
    const a = points[i - 1] ?? p, b = points[i + 1] ?? p, before = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, after = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const d = [(p[0] - a[0]) / before + (b[0] - p[0]) / after, (p[1] - a[1]) / before + (b[1] - p[1]) / after], long = Math.hypot(...d) || 1;
    const reach = half / Math.max(.45, points[i - 1] && points[i + 1] ? long / 2 : 1);
    return [-d[1] / long * reach, d[0] / long * reach];
  });
  return [1, -1].map(sign => points.map(([u, y], i) => [u + shift[i][0] * sign, y + shift[i][1] * sign]));
}

// House numbers as strokes in a box .56 wide and 1 high.
const DIGITS = Object.freeze({
  2: [[.03, .72], [.08, .9], [.22, 1], [.38, .99], [.51, .88], [.53, .7], [.44, .52], [.04, .03], [.56, .03]],
  4: [[.42, 0], [.42, 1], [0, .3], [.58, .3]],
  5: [[.52, .98], [.1, .98], [.06, .55], [.28, .63], [.46, .55], [.55, .34], [.47, .1], [.28, 0], [.1, .04], [0, .16]],
  6: [[.5, .88], [.38, .99], [.22, .96], [.07, .7], [.02, .38], [.08, .12], [.26, 0], [.44, .06], [.54, .26], [.48, .48], [.3, .58], [.12, .5], [.03, .34]]
});
const strokesOf = digit => digit === 9 ? DIGITS[6].map(([x, y]) => [.56 - x, 1 - y]) : DIGITS[digit];

// The name of the university, drawn with straight strokes in a box 1 wide and 1 high.
const RING = (x, y, r) => Array.from({ length: 9 }, (_, k) => [x + Math.sin(k * Math.PI / 4) * r, y + Math.cos(k * Math.PI / 4) * r]);
const H_TOP = y => [[[.2, y + .47], [.5, y + .47]], [[.05, y + .33], [.65, y + .33]], RING(.35, y + .1, .15)];
const LETTERS = Object.freeze({
  인: [RING(.28, .7, .22), [[.82, 1], [.82, .34]], [[.2, .32], [.2, .04], [.9, .04]]],
  하: [...H_TOP(.42), [[.8, 1], [.8, 0]], [[.8, .5], [1, .5]]],
  대: [[[.48, .82], [.08, .82], [.08, .22], [.52, .22]], [[.68, .98], [.68, .04]], [[.95, 1], [.95, 0]], [[.68, .52], [.95, .52]]],
  학: [...H_TOP(.53), [[.8, 1], [.8, .36]], [[.8, .66], [1, .66]], [[.2, .26], [.8, .26], [.8, 0]]],
  교: [[[.12, .9], [.86, .9], [.8, .52]], [[.34, .5], [.34, .12]], [[.62, .5], [.62, .12]], [[0, .1], [1, .1]]]
});

const known = new Map();
/** The three bytes of a colour. */
function bytes(hex) {
  if (!known.has(hex)) known.set(hex, [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
  return known.get(hex);
}

export class Shell {
  position = []; normal = []; color = []; cell = []; span = []; index = [];
  /** The bodies that throw a shadow: {ring, height above the ground}. */
  blocks = [];
  /** Houses that share a mesh may stand at levels of their own: how many 64ths of a unit above the level of the mesh. */
  raise = 0;
  /** `floor` is how high the floor of the house lies above the ground it stands on. */
  constructor({ floor = 0 } = {}) { this.floor = floor; }
  get triangles() { return this.index.length / 3; }

  /** Notes a body for the shade that is painted on the ground. Flat roofs do this by themselves. */
  shades(rings, height) { for (const ring of rings.length > 1 ? partitionCourtyard(rings) : rings) this.blocks.push({ ring, height: height + this.floor }); }

  /**
   * One convex face with one normal, or with one for every corner. `cells` are the places of its corners in the pattern of the
   * style, one cell being `size` large; without them the pattern lies on the campus itself. `top` and `eave` say what juts out
   * above and how far, `open` how much of the sky the corners see, `many` how many bays and floors there are, `seed` which rooms
   * are lit.
   */
  face(corners, normal, { color, style = 'plain', cells = null, size = [1, 1], many = [0, 0], top = TOP, eave = 0, seed = 0, open = 1 }) {
    const own = Array.isArray(normal[0]), [nx, ny, nz] = own ? normal[0] : normal;
    const first = this.position.length / 3, level = Math.abs(ny) > .7, kind = styleId(style) + 128 * (many[0] + 256 * many[1]), [red, green, blue] = bytes(color);
    const flat = Math.hypot(nx, nz) || 1, alongX = -nz / flat, alongZ = nx / flat, [wide, tall] = size, high = top === TOP ? TOP : top + this.floor, lit = seed + 64 * this.raise;
    for (let i = 0; i < corners.length; i++) {
      const [x, y, z] = corners[i], n = own ? normal[i] : normal, cell = cells?.[i];
      this.position.push(x, y + this.floor, z);
      this.normal.push(n[0], n[1], n[2]);
      this.color.push(red, green, blue, Math.round((Array.isArray(open) ? open[i] : open) * 255));
      if (cell) this.cell.push(cell[0], cell[1], wide, tall); else if (level) this.cell.push(x / wide, z / tall, wide, tall); else this.cell.push((x * alongX + z * alongZ) / wide, y / tall, wide, tall);
      this.span.push(high, eave, lit, kind);
    }
    for (let k = 2; k < corners.length; k++) this.index.push(first, first + k - 1, first + k);
  }

  /** One wall between two heights, divided into bays of about `bay` and into `floors` rows, or rows about `tall`. */
  wall(wall, y0, y1, { color, style = 'plain', bay = 3, bays = 0, tall = 0, floors = tall ? Math.max(1, Math.round((y1 - y0) / tall)) : 1, least = .9, ...rest }) {
    if (wall.length < 1e-3 || y1 - y0 < 1e-3) return;
    const { x: nx, z: nz } = wall.out, a = wall.at(0), b = wall.at(wall.length), narrow = !bays && wall.length < least;
    const across = bays || Math.max(1, Math.round(wall.length / bay)), size = [wall.length / across, (y1 - y0) / floors];
    this.face([[a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z]], [nx, 0, nz], {
      color, style: narrow ? 'plain' : style, cells: [[0, 0], [across, 0], [across, floors], [0, floors]], size, many: [across, floors],
      seed: Math.round(Math.abs(a.x * 13.7 + a.z * 21.1 + y0 * 3.3)) % 61, ...rest
    });
  }

  /** Rows from the bottom up: [height where the row ends, look]. */
  rows(wall, y0, rows, shared = {}) {
    let from = y0;
    for (const [to, look] of rows) { this.wall(wall, from, to, { ...shared, ...look }); from = to; }
  }

  /**
   * A front from left to right. Every strip is [where it ends, look, out]: the place counts from the left, or from the right end
   * when it is zero or less. The look is one for all floors, a list of rows, nothing for a plain wall or null to leave the strip
   * open. Floors end at `high`, the wall at `top`; both start at `low`. A strip that steps out or back gets its sides.
   */
  front(wall, [high, top, low = 0], plain, strips) {
    let from = 0;
    for (const [end, look = {}, out = 0, side = plain] of strips) {
      const to = end <= 0 ? wall.length + end : end;
      if (look) {
        const rows = Array.isArray(look) ? look : [[high, look]], last = rows.at(-1)[0];
        this.rows(partOf(wall, from, to, out), low, last < top - .01 ? [...rows, [top, {}]] : rows, plain);
        if (Math.abs(out) > .01) {
          const height = Math.max(last, top);
          for (const [p, q] of [[wall.at(from), wall.at(from, out)], [wall.at(to, out), wall.at(to)]]) this.wall(wallFrom(p, q), low, height, { ...side, style: 'plain' });
          if (out > 0) this.level([block(wall, [from, to], [0, out])], height, { color: plain.color });
        }
      }
      from = to;
    }
  }

  /** What stands below the floor where the ground falls away, with a lid for walls that step back. */
  plinth(rings, color, low = -1) {
    rings.forEach((ring, k) => this.around(ring, low, 0, { color, open: .8 }, { hole: k > 0 }));
    this.level(rings, 0, { color, open: .7 });
  }

  /** A plain body inside the walls. It closes hairlines between parts and stops looks through deep openings. */
  core(ring, y1, { color = '#8d8f8c', in: by = .6, hole = false } = {}) { this.around(moved(ring, -by, { hole }), -1, y1, { color, open: .5 }, { hole }); }

  /** The walls around a ring; `look` may be a function of the wall, and may return nothing to leave a wall out. */
  around(ring, y0, y1, look, { hole = false } = {}) {
    for (const wall of wallsOf(ring, { hole })) {
      const own = typeof look === 'function' ? look(wall) : look;
      if (Array.isArray(own)) this.rows(wall, y0, own);
      else if (own) this.wall(wall, y0, y1, own);
    }
  }

  /** A level surface over one ring, or over a ring with courtyards. */
  level(rings, y, { up = true, ...look }) {
    const normal = [0, up ? 1 : -1, 0], put = ring => this.face(ring.map(({ x, z }) => [x, y, z]), normal, look);
    if (rings.length > 1) { for (const part of partitionCourtyard(rings)) put(part); return; }
    const [ring] = rings;
    if (ring.length < 5) { put(ring); return; }
    const corners = triangulatePolygon(ring);
    for (let t = 0; t < corners.length; t += 3) put([ring[corners[t]], ring[corners[t + 1]], ring[corners[t + 2]]]);
  }

  /** A strip between two rings with the same corners, one inside the other. */
  strip(outer, inner, y0, y1, normalOf, look, open = 1) {
    outer.forEach((p, i) => {
      const j = (i + 1) % outer.length, q = outer[j], a = inner[i], b = inner[j];
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1e-4) return;
      this.face([[p.x, y0, p.z], [q.x, y0, q.z], [b.x, y1, b.z], [a.x, y1, a.z]], normalOf(p, q), { ...look, open });
    });
  }

  /**
   * A flat roof behind a raised rim. The walls below must reach `y + rim`. The floor gets darker towards the rim.
   */
  roof(rings, y, { color, rim = .45, wide = .26, cap = '#efece4', style = 'roof', shade = .9 }) {
    const inside = [], up = () => [0, 1, 0];
    this.shades(rings, y + rim);
    rings.forEach((ring, k) => {
      const hole = k > 0, outer = moved(ring, 0, { hole }), edge = moved(ring, -wide, { hole });
      const inner = moved(ring, -wide - shade, { hole }), fits = shade > 0 && keepsShape(outer, inner), inwards = (p, q) => { const { out } = wallFrom(p, q); return [-out.x, 0, -out.z]; };
      if (rim > 0) {
        this.strip(outer, edge, y + rim, y + rim, up, { color: cap });
        this.strip(edge, edge, y, y + rim, inwards, { color: cap }, .8);
      }
      const from = rim > 0 ? edge : outer;
      if (fits) this.strip(from, inner, y, y, up, { color, style }, [.62, .62, 1, 1]);
      inside.push(fits ? inner : from);
    });
    this.level(inside, y, { color, style });
  }

  /** A ledge that runs around a ring, or along the given walls only. */
  ledge(ring, y0, y1, out, look, { hole = false } = {}) {
    const near = moved(ring, 0, { hole }), far = moved(ring, out, { hole });
    this.strip(near, far, y1, y1, () => [0, 1, 0], look);
    this.strip(near, far, y0, y0, () => [0, -1, 0], look, .6);
    this.around(far, y0, y1, look, { hole });
  }

  /**
   * A body over a ring: walls, a lid and, where it hangs free, an underside. `walls` may give every wall a look of its own, as in
   * around().
   */
  body(ring, y0, y1, { walls = null, lid = null, under = false, ...look }) {
    this.around(ring, y0, y1, walls ? wall => { const own = walls(wall); return Array.isArray(own) || !own ? own : { ...look, ...own }; } : look);
    if (lid !== false) this.level([ring], y1, { color: look.color, ...lid });
    if (under) this.level([ring], y0, { up: false, color: look.color, open: .55, ...under });
  }

  /** A box in the frame of a wall. */
  box(wall, us, vs, [y0, y1], look) { this.body(block(wall, us, vs), y0, y1, look); }

  /** A round-topped metal roof; its axis runs along the wall. */
  vault(wall, [u0, u1], [v0, v1], y, rise, { color, end = color, style = 'seam', segments = 10, over = 0 }) {
    const half = (v1 - v0) / 2, radius = (half * half + rise * rise) / (2 * rise), turn = Math.asin(Math.min(1, half / radius)), middle = (v0 + v1) / 2;
    const at = t => { const a = turn * (2 * t - 1); return { v: middle + Math.sin(a) * radius, y: y + rise - radius + Math.cos(a) * radius, n: [Math.sin(a), Math.cos(a)] }; };
    const place = (u, { v, y: high }) => { const p = wall.at(u, v); return [p.x, high, p.z]; };
    const lean = ({ n: [side, up] }) => [wall.out.x * side, up, wall.out.z * side], long = u1 - u0 + over * 2, run = radius * turn * 2;
    for (let k = 0; k < segments; k++) {
      const a = at(k / segments), b = at((k + 1) / segments), s = k / segments * run, t = (k + 1) / segments * run;
      this.face([place(u0 - over, a), place(u1 + over, a), place(u1 + over, b), place(u0 - over, b)], [lean(a), lean(a), lean(b), lean(b)],
        { color, style, cells: [[0, s], [long / .55, s], [long / .55, t], [0, t]], size: [.55, 1] });
    }
    const curve = Array.from({ length: segments + 1 }, (_, k) => at(k / segments));
    for (const [u, side] of [[u0, -1], [u1, 1]]) this.face(curve.map(p => place(u, p)), [wall.along.x * side, 0, wall.along.z * side], { color: end });
  }

  /** Two slopes that meet in a ridge along the wall's direction. */
  gable(wall, [u0, u1], [v0, v1], y, rise, { color, end = color, over = .2, style = 'seam' }) {
    const middle = (v0 + v1) / 2, half = (v1 - v0) / 2, drop = rise / half * over, slope = Math.hypot(half + over, rise + drop), long = u1 - u0 + over * 2;
    const place = (u, v, high) => { const p = wall.at(u, v); return [p.x, high, p.z]; };
    for (const side of [-1, 1]) {
      const eave = middle + side * (half + over), lean = (half + over) / slope, flat = (rise + drop) / slope;
      this.face([place(u0 - over, eave, y - drop), place(u1 + over, eave, y - drop), place(u1 + over, middle, y + rise), place(u0 - over, middle, y + rise)],
        [wall.out.x * side * flat, lean, wall.out.z * side * flat], { color, style, cells: [[0, 0], [long / .55, 0], [long / .55, slope], [0, slope]], size: [.55, 1] });
    }
    for (const [u, side] of [[u0, -1], [u1, 1]]) this.face([place(u, v0, y), place(u, v1, y), place(u, middle, y + rise)], [wall.along.x * side, 0, wall.along.z * side], { color: end });
  }

  /** An upright round post, or part of one between two angles measured from the wall's outside. */
  post(wall, u, v, [y0, y1], radius, { color, sides = 8, lid = true, round = true, from = -Math.PI, to = Math.PI, ...look }) {
    const at = a => ({ x: wall.out.x * Math.cos(a) + wall.along.x * Math.sin(a), z: wall.out.z * Math.cos(a) + wall.along.z * Math.sin(a) }), c = wall.at(u, v);
    const across = look.bays ?? 1, floors = look.floors ?? 1, size = [radius * (to - from) / across, (y1 - y0) / floors], rim = [];
    for (let k = 0; k <= sides; k++) { const n = at(from + (to - from) * k / sides); rim.push({ n: [n.x, 0, n.z], p: { x: c.x + n.x * radius, z: c.z + n.z * radius } }); }
    for (let k = 0; round && k < sides; k++) {
      const { n, p } = rim[k], { n: m, p: q } = rim[k + 1], s = k / sides * across, t = (k + 1) / sides * across;
      this.face([[p.x, y0, p.z], [q.x, y0, q.z], [q.x, y1, q.z], [p.x, y1, p.z]], [n, m, m, n], { color, ...look, cells: [[s, 0], [t, 0], [t, floors], [s, floors]], size });
    }
    if (lid) this.face(rim.slice(0, to - from > 6 ? sides : sides + 1).map(({ p }) => [p.x, y1, p.z]), [0, 1, 0], { color: typeof lid === 'string' ? lid : color });
  }

  /** Rows of air conditioners: pale boxes with a dark fan on top. */
  coolers(wall, [u0, u1], [v0, v1], y, { step = 1.25, color = '#d9dcdb', size = .86, high = .82 } = {}) {
    for (let u = u0 + size / 2; u <= u1 - size / 2 + 1e-6; u += step) for (let v = v0 + size / 2; v <= v1 - size / 2 + 1e-6; v += step * 1.25) {
      this.box(wall, [u - size / 2, u + size / 2], [v - size * .4, v + size * .4], [y, y + high], { color, lid: { color: '#c3c9ca' } });
      this.post(wall, u, v, [y + high, y + high + .03], size * .3, { color: '#4a5459', sides: 7, round: false });      // so low that nobody sees its side
    }
  }

  /** Rows of solar panels that lean towards the front of the wall. */
  solar(wall, [u0, u1], [v0, v1], y, { deep = 1.5, step = 1.9, tilt = .42, lift = .35 } = {}) {
    for (let v = v0; v + deep <= v1 + 1e-6; v += step) {
      const place = (u, d, high) => { const p = wall.at(u, d); return [p.x, high, p.z]; }, flat = Math.hypot(deep, deep * tilt), size = [1, flat / 2], along = Math.max(1, Math.round((u1 - u0) / size[0]));
      this.face([place(u0, v + deep, y + lift), place(u1, v + deep, y + lift), place(u1, v, y + lift + deep * tilt), place(u0, v, y + lift + deep * tilt)],
        [wall.out.x * deep * tilt / flat, deep / flat, wall.out.z * deep * tilt / flat], { color: '#2a3547', style: 'solar', cells: [[0, 0], [along, 0], [along, 2], [0, 2]], size });
      this.face([place(u0, v, y), place(u1, v, y), place(u1, v, y + lift + deep * tilt), place(u0, v, y + lift + deep * tilt)], [-wall.out.x, 0, -wall.out.z], { color: '#8f999f', open: .6 });
    }
  }

  /** A convex outline on a wall, given as [u, y]. Its pattern counts from the lower left corner of the outline. */
  shape(wall, points, { bay = 0, tall = 0, out = 0, ...look }) {
    const us = points.map(([u]) => u), ys = points.map(([, y]) => y), u0 = Math.min(...us), y0 = Math.min(...ys), wide = Math.max(...us) - u0, high = Math.max(...ys) - y0;
    const many = [bay ? Math.max(1, Math.round(wide / bay)) : 1, tall ? Math.max(1, Math.round(high / tall)) : 1], size = [wide / many[0], high / many[1]];
    this.face(points.map(([u, y]) => { const p = wall.at(u, out); return [p.x, y, p.z]; }), [wall.out.x, 0, wall.out.z], { ...look, cells: points.map(([u, y]) => [(u - u0) / size[0], (y - y0) / size[1]]), size, many });
  }

  /** A sheet that follows a line in the plane of a wall and reaches from `v0` to `v1`. It faces left of the way along the line. */
  sheet(wall, points, [v0, v1], look) {
    let run = 0;
    for (let i = 1; i < points.length; i++) {
      const [[u0, y0], [u1, y1]] = [points[i - 1], points[i]], long = Math.hypot(u1 - u0, y1 - y0);
      if (long < 1e-4) continue;
      const n = [-(y1 - y0) / long, (u1 - u0) / long], place = (u, y, v) => { const p = wall.at(u, v); return [p.x, y, p.z]; };
      this.face([place(u0, y0, v0), place(u1, y1, v0), place(u1, y1, v1), place(u0, y0, v1)], [wall.along.x * n[0], n[1], wall.along.z * n[0]],
        { ...look, cells: [[0, run], [0, run + long], [v1 - v0, run + long], [v1 - v0, run]] });
      run += long;
    }
  }

  /** A raised band along a line in the plane of a wall: `half` its width, standing out from `back` to `out`. */
  band(wall, points, half, [back, out], look) {
    const [left, right] = besides(points, half), { x, z } = wall.out, place = ([u, y]) => { const p = wall.at(u, out); return [p.x, y, p.z]; };
    for (let i = 1; i < points.length; i++) this.face([place(right[i - 1]), place(right[i]), place(left[i]), place(left[i - 1])], [x, 0, z], look);
    this.sheet(wall, left, [back, out], look);
    this.sheet(wall, [...right].reverse(), [back, out], look);
  }

  /** A plate that follows a line in the plane of a wall, `half` as thick, from `v0` to `v1`: its top, its underside and its rim. */
  plate(wall, points, half, [v0, v1], { top, under, rim }) {
    const [left, right] = besides(points, half), { x, z } = wall.out, end = points.length - 1, place = ([u, y], v) => { const p = wall.at(u, v); return [p.x, y, p.z]; };
    this.sheet(wall, left, [v0, v1], top);
    this.sheet(wall, [...right].reverse(), [v0, v1], under);
    for (const [v, side] of [[v0, -1], [v1, 1]]) for (let i = 1; i <= end; i++) this.face([place(right[i - 1], v), place(right[i], v), place(left[i], v), place(left[i - 1], v)], [x * side, 0, z * side], rim);
    for (const [i, side] of [[0, -1], [end, 1]]) this.face([place(right[i], v0), place(right[i], v1), place(left[i], v1), place(left[i], v0)], [wall.along.x * side, 0, wall.along.z * side], rim);
  }

  /** A house number on a wall, `high` tall, its lower left corner at `u`, `y`. */
  number(wall, u, y, high, digit, { color = '#5b6468', wide = .15, out = .06 } = {}) {
    const [left, right] = besides(strokesOf(digit).map(([a, b]) => [u + a * high, y + b * high]), wide * high / 2);
    for (let i = 1; i < left.length; i++) this.shape(wall, [right[i - 1], right[i], left[i], left[i - 1]], { color, out });
  }

  /** A word on a wall, `size` tall, from its upper left corner at `u`, `y`; `step` leads from letter to letter. */
  word(wall, u, y, size, text, { step = [size * 1.2, 0], color = '#3f78bd', wide = .13, out = .07 } = {}) {
    [...text].forEach((letter, k) => {
      for (const stroke of LETTERS[letter] ?? engravedStrokes(letter)) {
        const [left, right] = besides(stroke.map(([a, b]) => [u + step[0] * k + a * size, y + step[1] * k + (b - 1) * size]), wide * size / 2);
        for (let i = 1; i < left.length; i++) this.shape(wall, [right[i - 1], right[i], left[i], left[i - 1]], { color, out });
      }
    });
  }

  /** A clock face: a pale disc, twelve marks and two hands. */
  clock(wall, u, y, radius, { out = .05, face = '#fbfbf7', mark = '#2d3438' } = {}) {
    this.shape(wall, arc(u, y, radius, 0, 337.5, 15), { color: face, out });
    const line = (angle, from, to, half) => {
      const s = Math.sin(angle), c = Math.cos(angle), at = (r, side) => [u + s * r + c * half * side, y + c * r - s * half * side];
      this.shape(wall, [at(from, -1), at(from, 1), at(to, 1), at(to, -1)], { color: mark, out: out + .04 });
    };
    for (let k = 0; k < 12; k++) line(k * Math.PI / 6, radius * .74, radius * .93, radius * (k % 3 ? .035 : .06));
    line(-.88, -.1 * radius, .5 * radius, .06 * radius);
    line(.72, -.1 * radius, .7 * radius, .045 * radius);
  }

  /** A round bush for a roof garden. */
  bush({ x, z }, y, radius, color) {
    const ring = (r, high, turn) => Array.from({ length: 6 }, (_, k) => { const a = (k + turn) * Math.PI / 3; return [x + Math.cos(a) * r, y + high, z + Math.sin(a) * r]; });
    const rows = [ring(radius * .85, 0, 0), ring(radius, radius * .55, .5), ring(radius * .55, radius * 1.1, 1)], look = { color, style: 'roof' };
    const lean = p => { const n = [p[0] - x, p[1] - y - radius * .3, p[2] - z], long = Math.hypot(...n); return n.map(v => v / long); };
    const put = (...corners) => this.face(corners, corners.map(lean), look);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 6; k++) { const a = rows[j], b = rows[j + 1], q = (k + 1) % 6; put(a[k], a[q], b[k]); put(a[q], b[q], b[k]); }
    put(...rows[2]);
  }

  /** A boulder with flat, uneven sides, half sunk into the ground at height `y`. */
  rock({ x, z }, y, radius, color, seed) {
    const any = k => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, look = { color };
    const ring = (r, high, row) => Array.from({ length: 5 }, (_, k) => { const a = (k + any(row * 11 + k) * .55) * Math.PI * .4, d = r * (.84 + any(row * 17 + k) * .3); return [x + Math.cos(a) * d, y + high + any(row * 5 + k) * radius * .16, z + Math.sin(a) * d]; });
    const rows = [ring(radius, -radius * .5, 0), ring(radius * .96, radius * .34, 1), ring(radius * .5, radius * .74, 2)];
    const put = (...p) => {
      const [u, v] = [p[1], p[2]].map(q => q.map((n, i) => n - p[0][i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const long = Math.hypot(...n) * Math.sign(n[0] * (p[0][0] - x) + n[1] * (p[0][1] - y + radius * .4) + n[2] * (p[0][2] - z)) || 1;
      this.face(p, n.map(a => a / long), look);
    };
    for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) { const a = rows[j], b = rows[j + 1], q = (k + 1) % 5; put(a[k], a[q], b[q]); put(a[k], b[q], b[k]); }
    put(...rows[2]);
  }

  /** Takes over parts that are drawn with today's box builder: colour -> positions, normals, corners. */
  take(groups, { glass = new Set(), recolor = {}, high = Infinity, by } = {}) {
    const [dx, dz] = by || [0, 0];
    for (const [name, { positions, normals, indices }] of groups) {
      const color = name in recolor ? recolor[name] : name;       // null: leave these out
      if (color === null) continue;
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
        if (Math.max(positions[a + 1], positions[b + 1], positions[c + 1]) > high) continue;
        this.face([a, b, c].map(k => [positions[k] + dx, positions[k + 1], positions[k + 2] + dz]), [a, b, c].map(k => normals.slice(k, k + 3)), { color, style: glass.has(name) ? 'pane' : 'plain' });
      }
    }
  }

  /** Buffers for the picture (z turned round), every triangle facing the way of its normals. */
  finish() {
    const count = this.position.length / 3, position = Float32Array.from(this.position), normal = new Int8Array(count * 4), index = count < 65536 ? Uint16Array.from(this.index) : Uint32Array.from(this.index);
    for (let i = 0; i < count; i++) {
      position[i * 3 + 2] *= -1;
      for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round(this.normal[i * 3 + k] * (k === 2 ? -127 : 127));
    }
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t], b = index[t + 1], c = index[t + 2], out = k => normal[a * 4 + k] + normal[b * 4 + k] + normal[c * 4 + k];
      const x = position[a * 3], y = position[a * 3 + 1], z = position[a * 3 + 2];
      const u0 = position[b * 3] - x, u1 = position[b * 3 + 1] - y, u2 = position[b * 3 + 2] - z, v0 = position[c * 3] - x, v1 = position[c * 3 + 1] - y, v2 = position[c * 3 + 2] - z;
      if ((u1 * v2 - u2 * v1) * out(0) + (u2 * v0 - u0 * v2) * out(1) + (u0 * v1 - u1 * v0) * out(2) < 0) { index[t + 1] = c; index[t + 2] = b; }
    }
    return { count, position, normal, color: Uint8Array.from(this.color), cell: Float32Array.from(this.cell), span: Float32Array.from(this.span), index };
  }
}
