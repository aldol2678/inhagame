import { triangulatePolygon } from '../reality-adapter.js';
import { besides, moved, wallFrom } from './building-shapes.js';
import { ABOVE_LAWNS, drapeSteps } from './drape.js';
import { GRASS_CARE, KIND } from './ground-kinds.js';
import { strokesOf } from './lettering.js';

// Flat sheets that are laid over today's ground: asphalt, beds, parking bays and
// the paint on the road. Places are [x, z] pairs in campus units (x east, z
// north, one unit is about two metres). Nothing here can be walked into.

const [WILD, LAWN] = GRASS_CARE;
const of = (kind, paint) => Object.freeze({ kind, paint });
export const PAINT = Object.freeze({
  wild: of(KIND.grass, WILD), lawn: of(KIND.grass, LAWN), soil: of(KIND.soil, '#ab8d68'), mud: of(KIND.soil, '#6f7350'), sand: of(KIND.soil, '#cfb182'), litter: of(KIND.soil, '#b79a60'), leaves: of(KIND.soil, '#a9835c'),
  quarter: of(KIND.court, '#c5c0b3'),
  lane: of(KIND.asphalt, '#aeaba5'), road: of(KIND.asphalt, '#a3a29f'), lot: of(KIND.asphalt, '#97989a'), yard: of(KIND.asphalt, '#9b9a99'), cement: of(KIND.asphalt, '#cbc6ba'), cycle: of(KIND.asphalt, '#cf7b70'), maroon: of(KIND.asphalt, '#a5655a'),     // red strips for bicycles, and a whole road in dark red
  red: of(KIND.brick, '#cf7b70'), brick: of(KIND.brick, '#d18a6e'), lattice: of(KIND.brick, '#e3cf9a'), flags: of(KIND.brick, '#cfcdc6'), setts: of(KIND.setts, '#c6bfb2'),      // the last two are stone, not brick
  slab: of(KIND.plaza, '#dcd8cc'), kerb: of(KIND.plaza, '#e6e3da'), sandstone: of(KIND.plaza, '#dccdab'), flagstone: of(KIND.plaza, '#cfc9bb'), cobble: of(KIND.paving, '#cdcbc3'), clay: of(KIND.paving, '#bba99a'), blush: of(KIND.plaza, '#c6a598'), loam: of(KIND.plaza, '#bfa691'), ochre: of(KIND.plaza, '#d09b62'), joint: of(KIND.marking, '#a87a4e'), umber: of(KIND.plaza, '#8f7d6c'), teal: of(KIND.paving, '#78aa9d'), apron: of(KIND.court, '#cbbfa4'), walkway: of(KIND.brick, '#a88a74'), concrete: of(KIND.plaza, '#d2cec2'), tiles: of(KIND.plaza, '#cdc7b7'), pebbles: of(KIND.plaza, '#8d8b85'),
  green: of(KIND.court, '#4f9a72'), mint: of(KIND.court, '#8fcf9f'), rose: of(KIND.court, '#e39a94'), blue: of(KIND.court, '#4a93d8'),
  edge: of(KIND.marking, '#aeaa9f'), white: of(KIND.marking, '#f6f1e2'), yellow: of(KIND.marking, '#f1c24b'), sign: of(KIND.marking, '#2f8fe0'), rubber: of(KIND.marking, '#47484c'), mat: of(KIND.marking, '#579b74'), seam: of(KIND.marking, '#96917f'), amber: of(KIND.marking, '#e6ad58'),
  dashes: of(KIND.marking, '#d9cfb8'), plinth: of(KIND.plaza, '#e6e0d1'), pavement: of(KIND.plaza, '#dad4c5'), patch: of(KIND.asphalt, '#878a8c')      // today's, to be taken away where the ground is drawn anew
});

// Each sheet lies four millimetres above the one before; the lift spreads them with the distance.
export const LEVEL = Object.freeze({ road: .032, lot: .034, paving: .036, bed: .038, fill: .040, line: .042, letter: .044 });
const APART = 4;                       // it does not spread the sheets of a raised floor, so they lie further apart from the start

const point = ([x, z]) => ({ x, z });
const pair = ({ x, z }) => [x, z];
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/** The line `out` beside a line of points; plus is its right-hand side. */
export const beside = (points, out) => out ? besides(points, out)[1] : points;
/** The frame along two points: `at(u, out)` as a pair, plus is the right-hand side. */
export function along(p, q) {
  const frame = wallFrom(point(p), point(q));
  return { length: frame.length, at: (u, out = 0) => pair(frame.at(u, out)) };
}
/** A ring with its corners rounded off. */
export function rounded(ring, radius) {
  return ring.flatMap((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    const reach = q => mix(p, q, Math.min(.45, radius / Math.hypot(q[0] - p[0], q[1] - p[1]))), from = reach(a), to = reach(b);
    return [0, .33, .67, 1].map(t => mix(mix(from, p, t), mix(p, to, t), t));
  });
}
/** Points of an arc; angles in degrees, 0 to the east, 90 to the north. */
export const curve = ([x, z], radius, from, to, steps = 8) => Array.from({ length: steps + 1 }, (_, k) => {
  const a = (from + (to - from) * k / steps) * Math.PI / 180;
  return [x + Math.cos(a) * radius, z + Math.sin(a) * radius];
});

/** A simple ring as triangles. */
const cutUp = ring => { const corners = triangulatePolygon(ring.map(point)).map(k => ring[k]); return corners.flatMap((_, k) => k % 3 ? [] : [corners.slice(k, k + 3)]); };
/** A simple ring as convex ones, which is all that `parted` knows: itself if it turns to the same side at every corner, else triangles. */
const convex = ring => {
  const turns = ring.map((p, i) => { const [q, r] = [1, 2].map(k => ring[(i + k) % ring.length]); return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]); });
  return Math.min(...turns) > -1e-6 || Math.max(...turns) < 1e-6 ? [ring] : cutUp(ring);
};

const RINGS = new WeakMap();
/** What `parted` asks a ring again and again: which way it turns and the box around it. */
function knownRing(ring) {
  let known = RINGS.get(ring);
  if (!known) {
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), turn = Math.sign(ring.reduce((sum, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return sum + x * q - p * z; }, 0));
    RINGS.set(ring, known = { turn, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  return known;
}
/** Parts a convex piece, corners as [x, y, z], along a convex ring: what lies in it (null when the two do not touch) and the pieces around it. */
export function parted(corners, ring) {
  const { turn, x0, x1, z0, z1 } = knownRing(ring), around = [];
  let left = true, right = true, under = true, over = true, rest = corners;
  for (const [x, , z] of corners) { left &&= x < x0; right &&= x > x1; under &&= z < z0; over &&= z > z1; }
  if (left || right || under || over) return null;
  for (let i = 0; i < ring.length && rest.length > 2; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, many = rest.length, sides = [];
    let out = 0;
    for (const [x, , z] of rest) { const side = turn * (dx * (z - az) - dz * (x - ax)); sides.push(side); if (!(side >= 0)) out++; }
    if (!out) continue;
    if (out === many) return null;
    const within = [], beyond = [];
    for (let k = 0; k < many; k++) {
      const p = rest[k], q = rest[(k + 1) % many], a = sides[k], b = sides[(k + 1) % many];
      (a >= 0 ? within : beyond).push(p);
      if (a >= 0 !== b >= 0) { const t = a / (a - b), cut = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; within.push(cut); beyond.push(cut); }
    }
    if (wide(beyond)) around.push(beyond);
    rest = within;
  }
  return wide(rest) ? { inner: rest, around } : null;
}
function wide(piece) {
  let sum = 0;
  for (let i = 0, many = piece.length; i < many; i++) { const p = piece[i], q = piece[(i + 1) % many]; sum += p[0] * q[2] - q[0] * p[2]; }
  return piece.length > 2 && Math.abs(sum) > 1e-4;
}

// A wheelchair in a box .7 wide and 1 high.
const CHAIR = [[[.28, 1], [.36, 1]], [[.32, .84], [.36, .46], [.64, .46], [.78, .14], [.92, .18]], [[.34, .66], [.6, .66]],
  [[.24, .56], [.1, .4], [.1, .2], [.26, .04], [.46, .04], [.6, .18]]];

export class Sheets {
  constructor({ paints }) {
    this.paints = [...paints]; this.rows = new Map(paints.map(({ kind, paint }, i) => [`${kind}:${paint}`, i]));
    this.corners = []; this.tags = []; this.holes = [];
    this.stalls = [];                                // every parking bay, for scripts/bake-anime-cars.mjs
    this.floor = this.shape = null; this.shapes = [];
  }

  /** What `work` lays lies on a raised floor, not on the lawn: `heightAt([x, z])` above the lawns of the canal, flat over every triangle. */
  raised(heightAt, work) { this.floor = heightAt; work(); this.floor = null; }

  /** What `work` lays takes the place of the ground, holes or not: `heightAt(x, z, groundAt)` above the lawns of the canal, over ground that is drawn at `groundAt(x, z)`, null where there are no hills. With `layers` the sheets keep their order one above the other, else all of them lie at that height. `fold: false` for pieces that are flat themselves and need not follow the folds of the hills. */
  shaped(heightAt, work, { fold = true, layers = false } = {}) { this.shapes.push(this.shape = { heightAt, fold, layers, corners: [], tags: [] }); work(); this.shape = null; }

  /** Lays loose triangles, three pairs each. */
  lay({ kind, paint }, y, points) {
    if (this.shape) {
      const row = this.row({ kind, paint, raised: true, shaped: true });
      for (const [x, z] of points) this.shape.corners.push(x, this.shape.layers ? LEVEL.road + (y - LEVEL.road) * APART : 0, z);
      for (let k = 0; k < points.length; k += 3) this.shape.tags.push(row);
      return;
    }
    const raised = !!this.floor, row = this.row({ kind, paint, raised });
    for (const [x, z] of points) this.corners.push(x, raised ? ABOVE_LAWNS + this.floor([x, z]) + LEVEL.paving + (y - LEVEL.paving) * APART : y, z);
    for (let k = 0; k < points.length; k += 3) this.tags.push(row);
  }

  /** Any simple ring. */
  area(paint, ring, y = LEVEL.road) { this.lay(paint, y, triangulatePolygon(ring.map(point)).map(k => ring[k])); }

  /** Between two lines beside a line of points. */
  strip(paint, points, from, to, y = LEVEL.road) {
    const a = beside(points, from), b = beside(points, to);
    for (let k = 1; k < points.length; k++) this.lay(paint, y, [a[k - 1], a[k], b[k], a[k - 1], b[k], b[k - 1]]);
  }

  line(points, { paint = PAINT.white, width = .12, y = LEVEL.line } = {}) { this.strip(paint, points, -width / 2, width / 2, y); }

  outline(ring, { width = .12, ...more } = {}) {
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], over = width / 2 / Math.hypot(q[0] - p[0], q[1] - p[1]);
      this.line([mix(p, q, -over), mix(p, q, 1 + over)], { width, ...more });
    });
  }

  dashes(p, q, { dash = 1.5, gap = 1.5, ...more } = {}) {
    const f = along(p, q);
    for (let u = 0; u < f.length; u += dash + gap) this.line([f.at(u), f.at(Math.min(f.length, u + dash))], more);
  }

  /** Bars side by side inside a simple ring, all of them along the direction from p to q. */
  hatch(ring, p, q, { step = .42, ...more } = {}) {
    const f = along(p, q), { along: d, out: n } = wallFrom(point(p), point(q)), places = ring.map(([x, z]) => [(x - p[0]) * d.x + (z - p[1]) * d.z, (x - p[0]) * n.x + (z - p[1]) * n.z]);
    const [from, to] = [Math.min, Math.max].map(pick => pick(...places.map(([, out]) => out)));
    for (let out = from + step / 2; out < to; out += step) {
      const cuts = places.flatMap(([u, a], i) => { const [v, b] = places[(i + 1) % places.length]; return (a > out) === (b > out) ? [] : [u + (v - u) * (out - a) / (b - a)]; }).sort((a, b) => a - b);
      for (let k = 1; k < cuts.length; k += 2) this.line([f.at(cuts[k - 1], out), f.at(cuts[k], out)], more);
    }
  }

  /** Something planted in the middle of the asphalt, with a kerb around it. */
  bed(ring, paint = PAINT.lawn, kerb = .16) {
    const [inner, outer] = [0, kerb].map(by => moved(ring.map(point), by).map(pair));       // both in the same order
    this.between(PAINT.kerb, inner, outer, LEVEL.paving);
    this.area(paint, ring, LEVEL.bed);
  }

  /**
   * Parking bays along the kerb p-q. The cars stand on its right-hand side, `deep`
   * out from it; `lean` is how far their front lies further along the kerb.
   * `blue` names the bays kept for wheelchairs, `front` closes the bays with a line.
   */
  bays(p, q, { deep = 2.5, pitch = 1.27, lean = 0, blue = [], front = false, paint = PAINT.white, share } = {}) {
    const f = along(p, q), count = Math.floor(f.length / pitch + .02), first = (f.length - count * pitch) / 2, long = Math.hypot(lean, deep);
    const foot = k => f.at(first + k * pitch), tip = k => f.at(first + k * pitch + lean, deep);
    for (let k = 0; k <= count; k++) {
      this.line([foot(k), tip(k)], { paint });
      const next = k + Math.sign(lean);
      if (lean && !front && next >= 0 && next <= count) {
        const reach = pitch * deep / long;      // the bays are rectangles, so their fronts stand like the teeth of a saw
        this.line([tip(k), f.at(first + k * pitch + lean + Math.sign(lean) * reach * deep / long, deep - reach * Math.abs(lean) / long)], { paint });
      }
    }
    if (front) this.line([f.at(first + lean, deep), f.at(f.length - first + lean, deep)], { paint });
    for (let k = 0; k < count; k++) this.stalls.push({ ring: [foot(k), foot(k + 1), tip(k + 1), tip(k)], blue: blue.some(n => (n < 0 ? count + n : n) === k), share });
    for (const k of blue.map(n => n < 0 ? count + n : n)) {
      this.lay(PAINT.sign, LEVEL.fill, [foot(k), tip(k), tip(k + 1), foot(k), tip(k + 1), foot(k + 1)]);
      const at = (a, b) => mix(mix(foot(k), foot(k + 1), a), mix(tip(k), tip(k + 1), a), b), wide = pitch > deep ? .16 : .56, high = pitch > deep ? .7 : .46;
      for (const stroke of CHAIR) this.line(stroke.map(([u, v]) => pitch > deep ? at(.5 + (v - .5) * wide * 1.6, .5 - (u - .45) * high) : at(.5 + (u - .45) * wide * 1.3, .5 + (v - .5) * high)), { width: .1, y: LEVEL.letter });
    }
  }

  /** A place where a car stands without lines around it: the two corners behind it, then the two before it. */
  park(ring, share) { this.stalls.push({ ring, blue: false, share }); }
  /** A place for a coach that stands along the first side of the ring. */
  coach(ring, colour) { this.stalls.push({ ring, blue: false, colour }); }

  /** Stone stairs from the middle of the top step p down to q, drawn as slabs with their edges. */
  steps(p, q, wide, { step = .62 } = {}) {
    const f = along(p, q), count = Math.round(f.length / step);
    this.strip(PAINT.slab, [p, q], -wide / 2, wide / 2, LEVEL.paving);
    for (let k = 1; k < count; k++) this.strip(PAINT.edge, [f.at(k * f.length / count - .07), f.at(k * f.length / count + .07)], -wide / 2, wide / 2, LEVEL.bed);
  }

  /** A crossing walked from p to q; its bars lie along the road, `deep` long. */
  zebra(p, q, deep = 1.6, { bar = .29, step = .56, paint = PAINT.white, y = LEVEL.fill } = {}) {
    const f = along(p, q), count = Math.max(2, Math.round(f.length / step)), first = (f.length - (count - 1) * step) / 2;
    for (let k = 0; k < count; k++) { const u = first + k * step; this.strip(paint, [f.at(u - bar / 2), f.at(u + bar / 2)], -deep / 2, deep / 2, y); }
  }

  /** A road hump from kerb p to kerb q with slanting bars in yellow and white. */
  hump(p, q, deep = .95) {
    const f = along(p, q), count = Math.max(4, Math.round(f.length / .42)), step = f.length / count, slant = step * .9;
    const at = (u, out) => f.at(Math.min(f.length, Math.max(0, u)), out);
    for (let k = -1; k < count; k++) {
      const u = k * step, ring = [at(u, -deep / 2), at(u + slant, deep / 2), at(u + slant + step, deep / 2), at(u + step, -deep / 2)];
      this.lay(k % 2 ? PAINT.yellow : PAINT.white, LEVEL.fill, [ring[0], ring[1], ring[2], ring[0], ring[2], ring[3]]);
    }
  }

  /** A narrow bump of rubber across a lane, black and yellow in turn. */
  bump(p, q, deep = .24) {
    const f = along(p, q), count = Math.max(3, Math.round(f.length / .3));
    for (let k = 0; k < count; k++) this.strip(k % 2 ? PAINT.rubber : PAINT.yellow, [f.at(k * f.length / count), f.at((k + 1) * f.length / count)], -deep / 2, deep / 2, LEVEL.letter);
  }

  /** An arrow from p to q. `bend` turns its head to the right (plus) or left; `crossed` strikes it out. */
  arrow(p, q, { bend = 0, crossed = false, paint = PAINT.white } = {}) {
    const f = along(p, q), L = f.length, side = Math.sign(bend), neck = bend ? [L * .74, side * .42] : [L - .8, 0], ahead = bend ? [.6, side * .8] : [1, 0];
    this.line(bend ? [f.at(0), f.at(L * .5), f.at(...neck)] : [f.at(0), f.at(...neck)], { paint, width: .16 });
    const wing = s => f.at(neck[0] - ahead[1] * s * .32, neck[1] + ahead[0] * s * .32);
    this.lay(paint, LEVEL.line, [wing(-1), wing(1), f.at(neck[0] + ahead[0] * .9, neck[1] + ahead[1] * .9)]);
    if (crossed) for (const s of [-1, 1]) this.line([f.at(L * .36 - .42, -.36 * s), f.at(L * .36 + .42, .36 * s)], { paint, width: .14, y: LEVEL.letter });
  }

  /** Words to be read while looking from `at` towards `to`; a slash starts the next row, nearer to the reader. `strokes` gives other letters than those of the roads. */
  word(text, at, to, { size = .82, high = 1.25, gap = .16, width = .105, paint = PAINT.white, strokes = strokesOf } = {}) {
    const f = along(at, to), rows = text.split('/'), tall = rows.length * high + (rows.length - 1) * gap * 1.6;
    rows.forEach((row, n) => {
      const signs = [...row], wide = signs.length * size + (signs.length - 1) * gap, foot = tall / 2 - high - n * (high + gap * 1.6);
      signs.forEach((sign, k) => {
        if (sign === ' ') return;
        const left = k * (size + gap) - wide / 2;
        for (const stroke of strokes(sign)) this.line(stroke.map(([x, y]) => f.at(foot + y * high, left + x * size)), { paint, width, y: LEVEL.letter });
      });
    });
  }

  /** A speed limit in a ring. */
  limit(number, at, to, { radius = .95, paint = PAINT.white } = {}) {
    const f = along(at, to), ring = Array.from({ length: 17 }, (_, k) => f.at(Math.sin(k * Math.PI / 8) * radius * 1.25, Math.cos(k * Math.PI / 8) * radius));
    this.line(ring, { paint, width: .15 });
    this.word(`${number}`, at, to, { size: .5, high: 1.05, gap: .14, width: .13, paint });
  }

  /** The place kept free for the fire brigade: a hatched yellow band around `ring` (four corners) and words to be read towards `to`. */
  fire(ring, to, { words = '소방차/전용', number = '119', size = .62, high = .82, band = .42 } = {}) {
    const [a, b, c, d] = ring, inner = moved(ring.map(point), -band).map(pair);
    const paint = PAINT.yellow;
    this.outline(ring, { paint }); this.outline(inner, { paint });
    ring.forEach((p, i) => {
      const f = along(p, ring[(i + 1) % 4]), turn = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      for (let u = band; u < f.length - band * .6; u += .52) this.line([f.at(u - band * .5), f.at(u + band * .5, -turn * band)], { paint, width: .2, y: LEVEL.fill });
    });
    const at = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];
    if (!words) return;
    const f = along(at, to), rows = words.split('/').length;
    this.word(words, f.at(high * .72), to, { size, high, gap: .1, width: .1 });
    if (number) this.word(number, f.at(-(rows * high * .5 + .22)), to, { size: .46, high: .82, gap: .16, width: .13, paint });
  }

  /** The row of a paint in `paints`; what lies on a raised floor or is shaped has one of its own. */
  row({ kind, paint, raised = false, shaped = false }) {
    const key = `${kind}:${paint}${shaped ? ':shaped' : raised ? ':raised' : ''}`;
    if (!this.rows.has(key)) { this.rows.set(key, this.paints.length); this.paints.push({ kind, paint, ...raised && { raised }, ...shaped && { shaped } }); }
    return this.rows.get(key);
  }

  /** Leaves the ground out inside a simple ring, today's and the sheets, because something else is drawn there. */
  hole(ring) { for (const piece of convex(ring)) this.holes.push({ ring: piece }); }

  /** Gives ground of one paint, today's and sheets that lie as deep, another one inside a simple ring. */
  repaint(ring, from, to) {
    const was = this.row(from), will = this.row(to);
    for (const piece of cutUp(ring)) this.holes.push({ ring: piece, was, will });
  }

  /** Takes the same ground of some paints away inside a simple ring, because it is laid anew elsewhere or not there at all. */
  clear(ring, paints) {
    const pieces = cutUp(ring);
    for (const was of paints.map(paint => this.row(paint))) for (const piece of pieces) this.holes.push({ ring: piece, was, will: null });
  }

  /** The ground between two rings with the same number of corners. */
  between(paint, inner, outer, y = LEVEL.road) {
    inner.forEach((a, k) => { const n = (k + 1) % inner.length; this.lay(paint, y, [a, inner[n], outer[n], a, outer[n], outer[k]]); });
  }

  /** The scene with the sheets laid on top: today's faces first, the sheets from `laid` on, those with a shape last. `groundAt` is the height of the ground as it is drawn, which only they need. In steps. */
  *overSteps({ faces, ...scene }, groundAt = null) {
    const sheets = yield* drapeSteps(this.corners, this.tags), count = faces.count + sheets.tags.length;
    const corners = new Float32Array(count * 9), tags = new Uint16Array(count), normals = new Float32Array(count * 3);
    corners.set(faces.corners); corners.set(sheets.corners, faces.count * 9);
    tags.set(faces.tags); tags.set(sheets.tags, faces.count);
    normals.set(faces.normals); normals.set(sheets.normals, faces.count * 3);
    yield;
    const parts = [yield* cutOut({ count, corners, tags, normals, laid: faces.count }, this.holes)];
    for (const { heightAt, fold, ...shape } of this.shapes) parts.push(yield* drapeSteps(shape.corners, shape.tags, { heightAt: (x, z) => heightAt(x, z, groundAt), groundAt: groundAt ?? (() => 0), fold }));
    return { ...scene, paints: this.paints, faces: parts.length > 1 ? together(parts) : parts[0] };
  }
}

/** Several lists of faces as one. */
function together(parts) {
  const all = parts.reduce((sum, { tags }) => sum + tags.length, 0), faces = { count: all, corners: new Float32Array(all * 9), tags: new Uint16Array(all), normals: new Float32Array(all * 3), laid: parts[0].laid };
  let at = 0;
  for (const { corners, tags, normals } of parts) { faces.corners.set(corners, at * 9); faces.tags.set(tags, at); faces.normals.set(normals, at * 3); at += tags.length; }
  return faces;
}

/** The faces in their order, cut along some convex rings one after the other: what lies inside is left out, or gets the paint `will` where it had `was`; null takes just that paint away. */
function* cutOut(faces, holes) {
  if (!holes.length) return faces;
  const boxes = new Float64Array(holes.length * 4), { corners: from } = faces;
  holes.forEach(({ ring }, k) => { const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z); boxes.set([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], k * 4); });
  /** The rings, in their order, whose boxes touch a square of the campus. The squares overlap by half: a small face lies whole in a small one, a large face asks a large one. */
  const HALF = [8, 32], squares = new Map(), every = holes.map((_, k) => k);
  const ringsNear = (x0, x1, z0, z1, n = 0) => {
    const half = HALF[n], i = Math.floor(x0 / half), j = Math.floor(z0 / half), key = (i * 4096 + j) * 2 + n, west = i * half, south = j * half, east = west + half * 2, north = south + half * 2;
    if (!half) return every;
    if (x1 >= east || z1 >= north) return ringsNear(x0, x1, z0, z1, n + 1);
    let list = squares.get(key);
    if (!list) squares.set(key, list = ringsNear(west, east, south, north, n + 1).filter(k => east >= boxes[k * 4] && west <= boxes[k * 4 + 1] && north >= boxes[k * 4 + 2] && south <= boxes[k * 4 + 3]));
    return list;
  };
  /** The pieces of one face, or null when nothing is cut out of it. */
  const piecesOf = t => {
    const at = t * 9, x0 = Math.min(from[at], from[at + 3], from[at + 6]), x1 = Math.max(from[at], from[at + 3], from[at + 6]), z0 = Math.min(from[at + 2], from[at + 5], from[at + 8]), z1 = Math.max(from[at + 2], from[at + 5], from[at + 8]);
    let pieces = null;
    for (const k of ringsNear(x0, x1, z0, z1)) {
      if (x1 < boxes[k * 4] || x0 > boxes[k * 4 + 1] || z1 < boxes[k * 4 + 2] || z0 > boxes[k * 4 + 3]) continue;
      const { ring, was, will } = holes[k], any = will === undefined;
      if (!any && ((pieces ? !pieces.some(({ tag }) => tag === was) : faces.tags[t] !== was) || (t >= faces.laid && from[at + 1] + from[at + 4] + from[at + 7] !== 0))) continue;
      let touched = false;
      const before = pieces ?? [{ tag: faces.tags[t], piece: [0, 3, 6].map(i => [...from.subarray(at + i, at + i + 3)]) }], after = before.flatMap(one => {
        const cut = !any && one.tag !== was ? null : parted(one.piece, ring);
        if (!cut) return [one];
        touched = true;
        return [...cut.around.map(piece => ({ tag: one.tag, piece })), ...any || will === null ? [] : [{ tag: will, piece: cut.inner }]];
      });
      if (touched) pieces = after;
    }
    return pieces;
  };
  const list = [];                                      // whole faces by number, cut ones as [number, paint, three corners]
  let laid = 0;
  for (let t = 0; t < faces.count; t++) {
    if (t % 2500 === 2499) yield;
    if (t === faces.laid) laid = list.length;
    const pieces = piecesOf(t);
    if (!pieces) list.push(t);
    else for (const { tag, piece } of pieces) for (let k = 2; k < piece.length; k++) list.push([t, tag, piece[0], piece[k - 1], piece[k]]);
  }
  yield;
  const count = list.length, corners = new Float32Array(count * 9), tags = new Uint16Array(count), normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    if (i % 8000 === 7999) yield;
    const face = list[i], whole = typeof face === 'number', own = whole ? face : face[0];
    if (whole) for (let k = 0; k < 9; k++) corners[i * 9 + k] = from[own * 9 + k]; else for (let k = 0; k < 9; k++) corners[i * 9 + k] = face[2 + Math.floor(k / 3)][k % 3];
    for (let k = 0; k < 3; k++) normals[i * 3 + k] = faces.normals[own * 3 + k];
    tags[i] = whole ? faces.tags[own] : face[1];
  }
  return { count, corners, tags, normals, laid: faces.count === faces.laid ? count : laid };
}
