import { LIFT_GRID } from './lift-shader.js';

// A triangle stays flat however its corners are raised. One that reaches over a
// crease in the ground would cut through the hill or float above the dip. So
// every triangle is cut along the creases it crosses; each piece then lies on a
// single flat face, and layers that were a finger apart stay a finger apart.

const POINT = 4;             // u, v (grid units) and the weights of the second and third corner
const EDGE = 1e-5;           // nearer to a line than this counts as on it
const ROOT = 512;            // the square the recursion starts from
const POINTS = 40;           // no polygon grows beyond this

/** How many points the last split has left on either side. */
let less = 0, more = 0;
/** Splits a convex polygon along a*u + b*v = c. The two point counts are `less` and `more`. */
function split(poly, count, a, b, c, below, above) {
  let low = 0, high = 0, anyLow = false, anyHigh = false;
  for (let k = 0; k < count; k++) {
    const d = a * poly[k * POINT] + b * poly[k * POINT + 1] - c;
    if (d < -EDGE) anyLow = true; else if (d > EDGE) anyHigh = true;
  }
  if (!anyHigh || !anyLow) {
    const whole = anyHigh ? above : below;
    for (let k = 0; k < count * POINT; k++) whole[k] = poly[k];
    less = anyHigh ? 0 : count; more = count - less;
    return;
  }
  const put = (target, at, from) => { for (let n = 0; n < POINT; n++) target[at * POINT + n] = poly[from * POINT + n]; };
  for (let k = 0; k < count; k++) {
    const next = (k + 1) % count;
    const d = a * poly[k * POINT] + b * poly[k * POINT + 1] - c, e = a * poly[next * POINT] + b * poly[next * POINT + 1] - c;
    if (d <= EDGE) put(below, low++, k);
    if (d >= -EDGE) put(above, high++, k);
    if ((d < -EDGE && e > EDGE) || (d > EDGE && e < -EDGE)) {
      const t = d / (d - e);
      for (let n = 0; n < POINT; n++) {
        const value = poly[k * POINT + n] + t * (poly[next * POINT + n] - poly[k * POINT + n]);
        below[low * POINT + n] = value; above[high * POINT + n] = value;
      }
      low++; high++;
    }
  }
  less = low >= 3 ? low : 0; more = high >= 3 ? high : 0;
}

function createCutter(field, emit) {
  // Two halves per step, and one more pair for the diagonal of a leaf.
  const rooms = Array.from({ length: 24 }, () => [new Float64Array(POINTS * POINT), new Float64Array(POINTS * POINT)]);
  function halves(part, points, left, j, half, depth) {
    if (!points) return;
    const [near, far] = rooms[depth + 1];
    split(part, points, 0, 1, j + half, near, far);
    const p = less, q = more;
    if (p) walk(near, p, left, j, half, depth + 2);
    if (q) walk(far, q, left, j + half, half, depth + 2);
  }
  function walk(poly, count, i, j, size, depth) {
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (let k = 0; k < count; k++) {
      const u = poly[k * POINT], v = poly[k * POINT + 1];
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    if (field.oneFace(u0, v0, u1, v1)) { emit(poly, count); return; }
    const [low, high] = rooms[depth];
    for (;;) {
      const leaf = size < ROOT ? field.sizeAt(i, j) : 0;
      if (size <= leaf) {
        split(poly, count, 1, -1, Math.floor(i / leaf) * leaf - Math.floor(j / leaf) * leaf, low, high);
        const n = less, m = more;
        if (n) emit(low, n);
        if (m) emit(high, m);
        return;
      }
      // What lies in one quarter goes on whole.
      const half = size / 2, right = u1 - i - half > EDGE, up = v1 - j - half > EDGE;
      if ((right && u0 - i - half < -EDGE) || (up && v0 - j - half < -EDGE)) break;
      if (right) i += half;
      if (up) j += half;
      size = half;
    }
    const half = size / 2;
    split(poly, count, 1, 0, i + half, low, high);
    const n = less, m = more;
    halves(low, n, i, j, half, depth);
    halves(high, m, i + half, j, half, depth);
  }
  return (poly, count) => walk(poly, count, 0, 0, ROOT, 0);
}

/** Joins equal vertices of an interleaved list. */
function weld(data, stride, count) {
  const bits = new Uint32Array(data.buffer, data.byteOffset, count * stride), order = new Uint32Array(count);
  let room = 16;
  while (room < count * 2) room *= 2;
  const table = new Int32Array(room).fill(-1), kept = [];
  for (let k = 0; k < count; k++) {
    let hash = 2166136261;
    for (let n = 0; n < stride; n++) hash = Math.imul(hash ^ bits[k * stride + n], 16777619);
    hash ^= hash >>> 15;
    for (let slot = hash & (room - 1); ; slot = (slot + 1) & (room - 1)) {
      const other = table[slot];
      if (other < 0) { table[slot] = kept.length; order[k] = kept.length; kept.push(k); break; }
      let same = true;
      for (let n = 0; same && n < stride; n++) same = bits[k * stride + n] === bits[kept[other] * stride + n];
      if (same) { order[k] = other; break; }
    }
  }
  return { order, kept };
}

/**
 * Cuts a triangle list along the creases of `field`.
 *
 * `streams` are vertex attributes ({ data, size }); `places` holds campus x and z
 * of every vertex. Triangles smaller than `small` are left alone: over so short a
 * way a crease makes no difference that could be seen. Returns null when nothing
 * had to be cut, so the caller can keep what it has. Equal vertices are joined;
 * whoever joins them later asks for a single stream `loose`.
 */
export function cutTriangles({ streams, indices, places }, field, { small = .12, loose = false } = {}) {
  const total = indices.length, stride = streams.reduce((sum, s) => sum + s.size, 0);
  const cut = [];
  for (let t = 0; t < total; t += 3) {
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const u = places[indices[t + k] * 2] - LIFT_GRID.minX, v = places[indices[t + k] * 2 + 1] - LIFT_GRID.minZ;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    if (Math.max(u1 - u0, v1 - v0) > small && !field.oneFace(u0, v0, u1, v1)) cut.push(t);
  }
  if (!cut.length) return null;

  let room = (total + cut.length * 24) * stride, out = new Float32Array(room), count = 0, tri = 0;
  const grow = () => { room *= 2; const wider = new Float32Array(room); wider.set(out); out = wider; };
  const write = (w1, w2) => {
    if ((count + 1) * stride > room) grow();
    const a = indices[tri], b = indices[tri + 1], c = indices[tri + 2], w0 = 1 - w1 - w2;
    let at = count++ * stride;
    for (const { data, size } of streams) for (let n = 0; n < size; n++) {
      // Corners are copied as they are, so that pieces meet their neighbours exactly.
      out[at++] = w1 === 0 && w2 === 0 ? data[a * size + n] : w1 === 1 ? data[b * size + n] : w2 === 1 ? data[c * size + n]
        : w0 * data[a * size + n] + w1 * data[b * size + n] + w2 * data[c * size + n];
    }
  };
  const cutter = createCutter(field, (poly, points) => {
    for (let k = 1; k + 1 < points; k++) for (const n of [0, k, k + 1]) write(poly[n * POINT + 2], poly[n * POINT + 3]);
  });
  const start = new Float64Array(3 * POINT);
  let next = 0;
  for (tri = 0; tri < total; tri += 3) {
    if (cut[next] !== tri) { write(0, 0); write(1, 0); write(0, 1); continue; }
    next++;
    for (let k = 0; k < 3; k++) {
      start[k * POINT] = places[indices[tri + k] * 2] - LIFT_GRID.minX;
      start[k * POINT + 1] = places[indices[tri + k] * 2 + 1] - LIFT_GRID.minZ;
      start[k * POINT + 2] = k === 1 ? 1 : 0; start[k * POINT + 3] = k === 2 ? 1 : 0;
    }
    cutter(start, 3);
  }

  if (loose) {
    const bits = new Uint32Array(out.buffer), solid = [], same = (a, b) => { for (let n = 0; n < stride; n++) if (bits[a * stride + n] !== bits[b * stride + n]) return false; return true; };
    for (let k = 0; k < count; k += 3) if (!same(k, k + 1) && !same(k + 1, k + 2) && !same(k, k + 2)) solid.push(k, k + 1, k + 2);
    return { streams: [{ ...streams[0], data: out }], indices: solid, cut: cut.length };
  }
  const { order, kept } = weld(out, stride, count);
  let skip = 0;
  const cutStreams = streams.map(({ size, ...rest }) => {
    const data = new Float32Array(kept.length * size);
    kept.forEach((from, to) => { for (let n = 0; n < size; n++) data[to * size + n] = out[from * stride + skip + n]; });
    skip += size;
    return { ...rest, size, data };
  });
  // Welding can fold a sliver into a line; those draw nothing.
  const solid = [];
  for (let k = 0; k < count; k += 3) {
    const a = order[k], b = order[k + 1], c = order[k + 2];
    if (a !== b && b !== c && c !== a) solid.push(a, b, c);
  }
  return { streams: cutStreams, indices: kept.length > 65535 ? Uint32Array.from(solid) : Uint16Array.from(solid), cut: cut.length };
}
