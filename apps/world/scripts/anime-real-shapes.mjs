// Plane geometry for bake-anime-real-map.mjs. Points are [x, z] pairs in campus
// units, rings are open (the last corner is not the first one again).

export const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
export const signedArea = ring => ring.reduce((sum, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return sum + x * q - p * z; }, 0) / 2;
export const area = ring => Math.abs(signedArea(ring));
export const lengthOf = line => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);

export function centre(ring) {
  let sum = 0, x = 0, z = 0;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], c = p[0] * q[1] - q[0] * p[1]; sum += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; });
  return [x / (3 * sum), z / (3 * sum)];
}

export function inside([x, z], ring) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) within = !within;
  }
  return within;
}

export function boundsOf(points) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
}

export function toSegment([x, z], a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const cross = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
const sides = (points, closed) => points.slice(closed ? 0 : 1).map((p, i) => closed ? [p, points[(i + 1) % points.length]] : [points[i], p]);

/** The least distance between two shapes, 0 where they touch. A ring counts with what it holds. */
export function gap(a, b, { closed = true } = {}) {
  if (inside(b[0], a) || (closed && inside(a[0], b))) return 0;
  let least = Infinity;
  for (const [p, q] of sides(a, true)) for (const [r, s] of sides(b, closed)) {
    if (cross(p, q, r, s)) return 0;
    least = Math.min(least, toSegment(p, r, s), toSegment(q, r, s), toSegment(r, p, q), toSegment(s, p, q));
  }
  return least;
}

/** The part of a ring on the left of a line a-b. */
function halfOf(ring, a, b) {
  const out = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], d = turn(a, b, p), e = turn(a, b, q);
    if (d >= 0) out.push(p);
    if (d >= 0 !== e >= 0) out.push(mix(p, q, d / (d - e)));
  });
  return out;
}
/** The part of a ring inside a convex one. */
export function clip(ring, convex) {
  const order = signedArea(convex) > 0 ? convex : [...convex].reverse();
  return order.reduce((rest, a, i) => rest.length ? halfOf(rest, a, order[(i + 1) % order.length]) : rest, ring);
}
/** The parts of a line inside an upright box. */
export function clipLine(line, [x0, z0, x1, z1]) {
  const parts = [];
  let part = [];
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    let from = 0, to = 1;
    for (const [at, by, low, high] of [[p[0], q[0] - p[0], x0, x1], [p[1], q[1] - p[1], z0, z1]]) {
      if (Math.abs(by) < 1e-9) { if (at < low || at > high) to = -1; continue; }
      const [s, t] = [(low - at) / by, (high - at) / by].sort((a, b) => a - b);
      from = Math.max(from, s); to = Math.min(to, t);
    }
    if (from >= to) { if (part.length > 1) parts.push(part); part = []; continue; }
    if (!part.length || from > 0) { if (part.length > 1) parts.push(part); part = [mix(p, q, from)]; }
    part.push(mix(p, q, to));
    if (to < 1) { parts.push(part); part = []; }
  }
  if (part.length > 1) parts.push(part);
  return parts;
}

/** Leaves out the points of a line, or of a ring, that lie within `slack` of the straight way past them. */
export function simplify(points, slack, closed = false) {
  const thin = line => {
    if (line.length < 3) return line;
    let far = 0, at = 0;
    for (let i = 1; i < line.length - 1; i++) { const d = toSegment(line[i], line[0], line.at(-1)); if (d > far) { far = d; at = i; } }
    return far <= slack ? [line[0], line.at(-1)] : [...thin(line.slice(0, at + 1)).slice(0, -1), ...thin(line.slice(at))];
  };
  if (!closed) return thin(points);
  const half = points.reduce((best, p, i) => Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[best][0] - points[0][0], points[best][1] - points[0][1]) ? i : best, 0);
  return [...thin(points.slice(0, half + 1)).slice(0, -1), ...thin([...points.slice(half), points[0]]).slice(0, -1)];
}

/** The smallest box around a ring: middle, direction of its longer side, sizes, and how much of it the ring fills. */
export function boxOf(ring) {
  let best = null;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long < .3) return;
    const u = [(q[0] - p[0]) / long, (q[1] - p[1]) / long], us = ring.map(([x, z]) => x * u[0] + z * u[1]), vs = ring.map(([x, z]) => z * u[0] - x * u[1]);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], size = (u1 - u0) * (v1 - v0);
    if (best && size >= best.size) return;
    const a = (u0 + u1) / 2, b = (v0 + v1) / 2;
    best = { size, x: a * u[0] - b * u[1], z: a * u[1] + b * u[0], along: u, wide: u1 - u0, deep: v1 - v0 };
  });
  if (best.deep > best.wide) { const { wide, deep, along: [x, z] } = best; Object.assign(best, { wide: deep, deep: wide, along: [-z, x] }); }
  best.fill = area(ring) / best.size;
  return best;
}
export const cornersOf = ({ x, z, along: [u, v], wide, deep }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * wide / 2 * u - b * deep / 2 * v, z + a * wide / 2 * v + b * deep / 2 * u]);

/** Boxes that cover a ring well enough: a house with wings becomes one box per wing. */
export function boxesOf(ring, { fill = .76, least = 9, deep = 3 } = {}) {
  const box = boxOf(ring);
  if (box.fill >= fill || !deep || area(ring) < least * 2) return [box];
  let best = null;
  for (let k = 0; k < 2; k++) for (const share of [.25, .33, .4, .5, .6, .67, .75]) {
    const [u, v] = k ? [-box.along[1], box.along[0]] : box.along, reach = (share - .5) * (k ? box.deep : box.wide), a = [box.x + u * reach, box.z + v * reach], b = [a[0] - v, a[1] + u];
    const halves = [halfOf(ring, a, b), halfOf(ring, b, a)].filter(part => part.length > 2 && area(part) > least);
    if (!halves.length) continue;
    const spare = halves.reduce((sum, part) => sum + boxOf(part).size, 0);
    if (!best || spare < best.spare) best = { spare, halves };
  }
  return !best || best.spare > box.size * .94 ? [box] : best.halves.flatMap(part => boxesOf(part, { fill, least, deep: deep - 1 }));
}

/** Things by place: `near(box)` gives those whose own box lies within `reach`. */
export class Places {
  constructor(size = 16) { this.size = size; this.cells = new Map(); }
  *#cells([x0, z0, x1, z1]) { for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) yield `${i},${j}`; }
  add(points, thing) {
    const box = boundsOf(points), entry = { box, thing };
    for (const key of this.#cells(box)) { if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(entry); }
  }
  near(points, reach = 0) {
    const [x0, z0, x1, z1] = boundsOf(points), box = [x0 - reach, z0 - reach, x1 + reach, z1 + reach], found = new Set();
    for (const key of this.#cells(box)) for (const entry of this.cells.get(key) ?? []) if (entry.box[0] <= box[2] && entry.box[2] >= box[0] && entry.box[1] <= box[3] && entry.box[3] >= box[1]) found.add(entry.thing);
    return [...found];
  }
}
