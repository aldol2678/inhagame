import { beyond, LAND } from './town-plan.js';
import { realMap } from './real-map.js';

// A picture of the land right around the campus, painted from the real map. The
// land is one sheet; its streets, greens and yards are read from here.

const STEP = 1.5, WIDE = 6;                   // campus units per point, and how far from an edge distances are kept
export const TOWN_MAP = Object.freeze({
  minX: LAND.minX - LAND.reach, minZ: LAND.minZ - LAND.reach, step: STEP, range: WIDE,
  columns: Math.ceil((LAND.maxX - LAND.minX + LAND.reach * 2) / STEP), rows: Math.ceil((LAND.maxZ - LAND.minZ + LAND.reach * 2) / STEP)
});

/**
 * RGBA bytes: R distance from the asphalt, G how green it is, B distance from the
 * outer edge of the pavement, A shade at the foot of houses and trees. In steps.
 */
export function* townMapSteps({ streets, town, greens, trees } = realMap()) {
  const { minX, minZ, columns, rows } = TOWN_MAP, count = columns * rows, drive = new Float32Array(count).fill(WIDE), side = new Float32Array(count).fill(WIDE), foot = new Float32Array(count), lush = new Float32Array(count);
  const around = (x0, z0, x1, z1, visit) => {
    const i0 = Math.max(0, Math.floor((x0 - minX) / STEP)), i1 = Math.min(columns - 1, Math.ceil((x1 - minX) / STEP)), j0 = Math.max(0, Math.floor((z0 - minZ) / STEP)), j1 = Math.min(rows - 1, Math.ceil((z1 - minZ) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit(j * columns + i, minX + (i + .5) * STEP, minZ + (j + .5) * STEP);
  };
  let work = 0;
  for (const { points, wide, walk } of streets) for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], dx = bx - ax, dz = bz - az, long = dx * dx + dz * dz || 1, half = wide / 2, room = half + walk + WIDE;
    if (Math.max(ax, bx) < LAND.maxX - WIDE && Math.min(ax, bx) > LAND.minX + WIDE && Math.max(az, bz) < LAND.maxZ - WIDE && Math.min(az, bz) > LAND.minZ + WIDE) continue;     // the campus has pictures of its own
    around(Math.min(ax, bx) - room, Math.min(az, bz) - room, Math.max(ax, bx) + room, Math.max(az, bz) + room, (k, x, z) => {
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / long)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - half;
      if (d < drive[k]) drive[k] = d;
      if (d - Math.max(.3, walk) < side[k]) side[k] = d - Math.max(.3, walk);
      work++;
    });
    if (work > 30000) { work = 0; yield; }
  }
  for (const { ring, dense } of greens) {
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), full = dense ? Math.min(1, dense * 1.45) : .8;
    // A place lies in the ring when an odd number of its sides are crossed on the way out along x.
    let row = NaN, crossed = [];
    around(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (k, x, z) => {
      if (z !== row) { row = z; crossed = ring.flatMap(([ax, az], i) => { const [bx, bz] = ring.at(i - 1); return az > z !== bz > z ? [(bx - ax) * (z - az) / (bz - az) + ax] : []; }); }
      let inside = false;
      for (const at of crossed) if (x < at) inside = !inside;
      if (inside && beyond(x, z)) lush[k] = Math.max(lush[k], full);
    });
    yield;
  }
  for (const [n, { x: cx, z: cz, wide, deep, turn }] of town.entries()) {
    const c = Math.cos(turn), s = Math.sin(turn), reach = Math.hypot(wide, deep) / 2 + 2;
    around(cx - reach, cz - reach, cx + reach, cz + reach, (k, x, z) => {
      const u = Math.abs((x - cx) * c + (z - cz) * s) - wide / 2, v = Math.abs((z - cz) * c - (x - cx) * s) - deep / 2, d = Math.max(u, v, 0);
      foot[k] = Math.max(foot[k], (1 - Math.min(1, d / 2)) ** 1.4);
    });
    if (n % 256 === 255) yield;
  }
  for (const { kind, x: cx, z: cz } of trees) {
    const reach = kind === 'copse' ? 4.6 : 2.3;
    around(cx - reach, cz - reach, cx + reach, cz + reach, (k, x, z) => { foot[k] = Math.max(foot[k], 1.25 * (1 - Math.hypot(x - cx, z - cz) / reach)); });
  }
  yield;
  const data = new Uint8Array(count * 4), byte = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const k = j * columns + i;
      let sum = 0, n = 0;                      // a soft edge for the greens
      for (let b = Math.max(0, j - 1); b <= Math.min(rows - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(columns - 1, i + 1); a++) { sum += lush[b * columns + a]; n++; }
      data[k * 4] = byte(.5 + drive[k] / WIDE / 2);
      data[k * 4 + 1] = byte(sum / n);
      data[k * 4 + 2] = byte(.5 + side[k] / WIDE / 2);
      data[k * 4 + 3] = byte(foot[k]);
    }
    if (j % 64 === 63) yield;
  }
  return data;
}
