// Several sheets often lie over each other: today's lawn, an old road on it, the new road on both.
// Only the highest is seen. The lowest stays below it all the same, so that the slit under an edge
// and the hairline between two pieces show ground; what lies wholly between the two is left out.

const SPOTS = 8;                       // points to the unit
const DEEP = -.03, STEP = 1 / 1900;    // heights in one byte: from a finger below the lawns to a finger above the paving
const APART = 2;                       // steps that two sheets lie apart at least
const levelOf = y => Math.round((y - DEEP) / STEP) + 1;

/**
 * Which triangles of a square piece of ground nobody can see. `at` holds x, y, z of three corners
 * for each of `count`; the square starts at x0, z0 and is `side` long.
 */
export function hiddenBetween(at, count, x0, z0, side) {
  const wide = side * SPOTS, top = new Uint8Array(wide * wide), low = new Uint8Array(wide * wide).fill(255), hidden = new Uint8Array(count);
  let ax, az, bx, bz, cx, cz, from, to;
  const corners = t => {
    const k = t * 9;
    ax = (at[k] - x0) * SPOTS - .5; az = (at[k + 2] - z0) * SPOTS - .5; bx = (at[k + 3] - x0) * SPOTS - .5; bz = (at[k + 5] - z0) * SPOTS - .5; cx = (at[k + 6] - x0) * SPOTS - .5; cz = (at[k + 8] - z0) * SPOTS - .5;
  };
  /** The points of one row that lie inside the triangle: `from` … `to`. */
  const row = z => {
    let least = Infinity, most = -Infinity, x;
    if (az > z !== bz > z) { x = ax + (z - az) / (bz - az) * (bx - ax); if (x < least) least = x; if (x > most) most = x; }
    if (bz > z !== cz > z) { x = bx + (z - bz) / (cz - bz) * (cx - bx); if (x < least) least = x; if (x > most) most = x; }
    if (cz > z !== az > z) { x = cx + (z - cz) / (az - cz) * (ax - cx); if (x < least) least = x; if (x > most) most = x; }
    from = Math.max(0, Math.ceil(least)) + z * wide; to = Math.min(wide - 1, Math.floor(most)) + z * wide;
  };
  const first = () => Math.max(0, Math.ceil(Math.min(az, bz, cz))), last = () => Math.min(wide - 1, Math.floor(Math.max(az, bz, cz)));
  const least = t => Math.min(at[t * 9 + 1], at[t * 9 + 4], at[t * 9 + 7]), most = t => Math.max(at[t * 9 + 1], at[t * 9 + 4], at[t * 9 + 7]);
  for (let t = 0; t < count; t++) {
    const under = levelOf(least(t)), over = levelOf(most(t));
    if (under < 1 || over > 254) continue;
    corners(t);
    for (let z = first(), end = last(); z <= end; z++) { row(z); for (let i = from; i <= to; i++) { if (top[i] < under) top[i] = under; if (low[i] > over) low[i] = over; } }
  }
  for (let t = 0; t < count; t++) {
    const under = levelOf(least(t)) - APART, over = levelOf(most(t)) + APART;
    if (under < 1 || over > 254 || over - under > APART * 3) continue;      // what slopes stays
    const free = i => top[i] < over || low[i] > under;
    /** A place a little inside a corner, or the middle. */
    const spot = (x, z) => { const i = Math.round(x), j = Math.round(z); return i < 0 || j < 0 || i >= wide || j >= wide || free(j * wide + i); };
    corners(t);
    const x = (ax + bx + cx) / 3, z = (az + bz + cz) / 3;
    if (spot(x, z) || spot(ax + (x - ax) * .06, az + (z - az) * .06) || spot(bx + (x - bx) * .06, bz + (z - bz) * .06) || spot(cx + (x - cx) * .06, cz + (z - cz) * .06)) continue;
    let seen = false;
    for (let j = first(), end = last(); !seen && j <= end; j++) { row(j); for (let i = from; !seen && i <= to; i++) seen = free(i); }
    if (!seen) hidden[t] = 1;
  }
  return hidden;
}
