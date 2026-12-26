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
  const inX = v => (v - x0) * SPOTS - .5, inZ = v => (v - z0) * SPOTS - .5;
  /** Goes through the points inside a triangle, row by row. With `look` it tells whether one of them is free, else it notes the heights there. */
  const through = (ax, az, bx, bz, cx, cz, under, over, look) => {
    let t;
    if (bz < az) { t = ax; ax = bx; bx = t; t = az; az = bz; bz = t; }
    if (cz < az) { t = ax; ax = cx; cx = t; t = az; az = cz; cz = t; }
    if (cz < bz) { t = bx; bx = cx; cx = t; t = bz; bz = cz; cz = t; }
    const last = Math.min(wide - 1, Math.floor(cz)), long = (cx - ax) / (cz - az), first = (bx - ax) / (bz - az), second = (cx - bx) / (cz - bz);
    for (let z = Math.max(0, Math.ceil(az)); z <= last; z++) {
      const p = ax + (z - az) * long, q = z < bz ? ax + (z - az) * first : bz < cz ? bx + (z - bz) * second : bx;
      const row = z * wide, from = row + Math.max(0, Math.ceil(p < q ? p : q)), to = row + Math.min(wide - 1, Math.floor(p < q ? q : p));
      if (look) { for (let i = from; i <= to; i++) if (top[i] < over || low[i] > under) return true; }
      else for (let i = from; i <= to; i++) { if (top[i] < under) top[i] = under; if (low[i] > over) low[i] = over; }
    }
    return false;
  };
  for (const look of [false, true]) for (let t = 0, k = 0; t < count; t++, k += 9) {
    const apart = look ? APART : 0, under = levelOf(Math.min(at[k + 1], at[k + 4], at[k + 7])) - apart, over = levelOf(Math.max(at[k + 1], at[k + 4], at[k + 7])) + apart;
    if (under < 1 || over > 254 || (look && over - under > APART * 3)) continue;      // what slopes stays
    const ax = inX(at[k]), az = inZ(at[k + 2]), bx = inX(at[k + 3]), bz = inZ(at[k + 5]), cx = inX(at[k + 6]), cz = inZ(at[k + 8]);
    if (look) {
      const x = (ax + bx + cx) / 3, z = (az + bz + cz) / 3;
      /** Is it free at the middle, or on the way from there to a corner? */
      const free = (cornerX, cornerZ, share) => { const i = Math.round(cornerX + (x - cornerX) * share), j = Math.round(cornerZ + (z - cornerZ) * share); return i < 0 || j < 0 || i >= wide || j >= wide || top[j * wide + i] < over || low[j * wide + i] > under; };
      if (free(x, z, 0) || free(ax, az, .06) || free(bx, bz, .06) || free(cx, cz, .06)) continue;
    }
    if (!through(ax, az, bx, bz, cx, cz, under, over, look) && look) hidden[t] = 1;
  }
  return hidden;
}
