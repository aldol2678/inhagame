import { canalPool } from './campus-map.js';

// The canal is a slightly skewed rectangle. `a` runs along it (towards the main
// hall), `b` across it; both are measured from the middle in game units.
const [hallWest, hallEast, gateEast, gateWest] = canalPool();
const minus = (p, q) => ({ x: p.x - q.x, z: p.z - q.z });
const unit = v => { const l = Math.hypot(v.x, v.z); return { x: v.x / l, z: v.z / l, length: l }; };
const along = unit(minus(hallWest, gateWest)), across = unit(minus(hallEast, hallWest));
const det = along.x * across.z - along.z * across.x;

export const CANAL_FRAME = Object.freeze({
  center: Object.freeze({
    x: (hallWest.x + hallEast.x + gateEast.x + gateWest.x) / 4, z: (hallWest.z + hallEast.z + gateEast.z + gateWest.z) / 4
  }),
  along: Object.freeze({ x: along.x, z: along.z }),
  across: Object.freeze({ x: across.x, z: across.z }),
  rowA: Object.freeze([across.z / det, -across.x / det]),
  rowB: Object.freeze([-along.z / det, along.x / det]),
  halfLength: along.length / 2,
  halfWidth: across.length / 2
});

export function toCanal(x, z) {
  const { center, rowA, rowB } = CANAL_FRAME, dx = x - center.x, dz = z - center.z;
  return { a: dx * rowA[0] + dz * rowA[1], b: dx * rowB[0] + dz * rowB[1] };
}

export function fromCanal(a, b) {
  const { center, along: u, across: v } = CANAL_FRAME;
  return { x: center.x + a * u.x + b * v.x, z: center.z + a * u.z + b * v.z };
}
