import { LIFT_GRID } from '../src/anime-canal/lift-shader.js';

const { minX, minZ, columns, rows } = LIFT_GRID;
const STEP = .25, SPANS = [2, 4];            // campus units between two samples, and how many samples a bend is measured over
const STAY = .03, TOGETHER = 1.5;            // what it costs to move a point, and to move it away from its neighbours: dear, or the ground beside a line breaks into steps
const CLIFF = .7;                            // a line that breaks by more than this runs up a bank and is left alone
const ROUNDS = 400;

/** The three points of the grid around a place and their shares, split from low to high like the shader. */
export function sharesAt(x, z) {
  const u = Math.min(columns - 1.001, Math.max(0, x - minX)), v = Math.min(rows - 1.001, Math.max(0, z - minZ)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * columns + i;
  return a > b ? [k, 1 - a, k + 1, a - b, k + columns + 1, b] : [k, 1 - b, k + columns, b - a, k + columns + 1, a];
}

/** Joins short pieces [from x, from z, to x, to z] that follow each other to lines. */
export function joinEdges(edges) {
  const name = (x, z) => `${Math.round(x * 20)},${Math.round(z * 20)}`, starts = new Map(), ends = new Set(edges.map(([, , x, z]) => name(x, z))), used = new Set(), lines = [];
  edges.forEach(([x, z], n) => { const key = name(x, z); if (starts.has(key)) starts.get(key).push(n); else starts.set(key, [n]); });
  const follow = first => {
    const line = [edges[first].slice(0, 2)];
    for (let n = first; n !== undefined; n = starts.get(name(...line.at(-1)))?.find(next => !used.has(next))) { used.add(n); line.push(edges[n].slice(2)); }
    lines.push(line);
  };
  edges.forEach(([x, z], n) => { if (!used.has(n) && !ends.has(name(x, z))) follow(n); });
  edges.forEach((_, n) => { if (!used.has(n)) follow(n); });
  return lines;
}

/** Places along a line, STEP apart. */
export function along(line) {
  const places = [];
  let rest = 0;
  for (let k = 1; k < line.length; k++) {
    const [ax, az] = line[k - 1], [bx, bz] = line[k], long = Math.hypot(bx - ax, bz - az);
    let t = rest;
    for (; t < long; t += STEP) places.push([ax + (bx - ax) * t / long, az + (bz - az) * t / long]);
    rest = t - long;
  }
  return places;
}

/**
 * The hills know one height for every campus unit, so where level ground meets a
 * slope the fold runs in steps from point to point, and a kerb drawn across them
 * waves. This moves the points around such lines by as little as possible until
 * the lines run even. `hold(k)` tells how much harder than others a point is to move,
 * Infinity for one that has to stay. Changes `heights` and tells how far each point went.
 */
export function straighten(heights, lines, hold) {
  const own = new Map(), bends = [];
  const nameOf = k => { if (hold(k) === Infinity) return -1; if (!own.has(k)) own.set(k, own.size); return own.get(k); };
  for (const line of lines) {
    const shares = along(line).map(place => sharesAt(...place));
    for (const span of SPANS) for (let n = span; n + span < shares.length; n++) {
      const row = new Map();
      let bend = 0;
      for (const [at, times] of [[n - span, 1], [n, -2], [n + span, 1]]) for (let c = 0; c < 6; c += 2) {
        const k = shares[at][c], share = shares[at][c + 1] * times, name = nameOf(k);
        bend += share * heights[k];
        if (name >= 0 && share) row.set(name, (row.get(name) ?? 0) + share);
      }
      if (Math.abs(bend) > CLIFF) continue;
      bends.push({ names: Int32Array.from(row.keys()), shares: Float64Array.from(row.values()), bend });
    }
  }
  const count = own.size, points = [...own.keys()], stay = points.map(k => STAY * hold(k)), beside = points.map(k => [k - 1, k + 1, k - columns, k + columns].map(next => own.get(next) ?? -1));
  // The least squares of all bends, found by conjugate gradients.
  const times = move => {
    const out = new Float64Array(count);
    for (const { names, shares } of bends) { let sum = 0; for (let c = 0; c < names.length; c++) sum += shares[c] * move[names[c]]; for (let c = 0; c < names.length; c++) out[names[c]] += shares[c] * sum; }
    for (let n = 0; n < count; n++) { out[n] += stay[n] * move[n]; for (const next of beside[n]) out[n] += TOGETHER * (move[n] - (next < 0 ? 0 : move[next])); }
    return out;
  };
  const move = new Float64Array(count), left = new Float64Array(count);
  for (const { names, shares, bend } of bends) for (let c = 0; c < names.length; c++) left[names[c]] -= shares[c] * bend;
  let way = left.slice(), size = left.reduce((sum, v) => sum + v * v, 0);
  const small = size * 1e-10;
  for (let round = 0; round < ROUNDS && size > small; round++) {
    const pushed = times(way), far = size / way.reduce((sum, v, n) => sum + v * pushed[n], 0);
    for (let n = 0; n < count; n++) { move[n] += far * way[n]; left[n] -= far * pushed[n]; }
    const next = left.reduce((sum, v) => sum + v * v, 0);
    for (let n = 0; n < count; n++) way[n] = left[n] + next / size * way[n];
    size = next;
  }
  points.forEach((k, n) => { heights[k] += move[n]; });
  return new Map(points.map((k, n) => [k, Math.abs(move[n])]));
}
