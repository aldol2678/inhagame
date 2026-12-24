import { wallFrom } from './building-shapes.js';
import { placed } from './placed-houses.js';

// The way into 로스쿨관: stairs as broad as the whole entrance, a ramp beside them,
// and the platform under the canopy, read from two aerial photographs. `u` runs
// along the wall of the doors from its northern end, `out` to the road. The ground
// around it is level, at the height of the house; heights count from there.

const [ring] = placed('bldg_lawschool').rings;
/** The wall of the doors; the two glass halls beside it stand `HALLS` further out. */
export const LAW_LINE = wallFrom(ring[22], ring[23]);
export const HALLS = .93;
export const lawAt = (u, out) => LAW_LINE.at(u, out);
export function lawOf(x, z) {
  const { along, out } = LAW_LINE, dx = x - ring[22].x, dz = z - ring[22].z;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}
export const STAIRS = Object.freeze({ from: -1.5, to: LAW_LINE.length, top: 1.95, step: .22, count: 6, high: .54 });
export const RAMP = Object.freeze({ from: -6.5, sides: Object.freeze([1.12, 2.4]) });
/** Where the lowest step ends. */
export const STAIRS_FOOT = STAIRS.top + STAIRS.step * (STAIRS.count - 1);

const around = [[RAMP.from, 0], [LAW_LINE.length, 0], [LAW_LINE.length, STAIRS_FOOT], [RAMP.from, STAIRS_FOOT]].map(([u, out]) => lawAt(u, out));
const [minX, maxX, minZ, maxZ] = ['x', 'z'].flatMap(axis => [Math.min(...around.map(p => p[axis])) - .1, Math.max(...around.map(p => p[axis])) + .1]);
/** How high people stand here above the ground around, or null. */
export function lawWalk(x, z) {
  if (x < minX || x > maxX || z < minZ || z > maxZ) return null;
  const [u, out] = lawOf(x, z), { from, to, top, step, count, high } = STAIRS;
  if (out < -.05 || out > STAIRS_FOOT || u < RAMP.from || u > to) return null;
  if (u >= from) return high * (1 - Math.max(0, Math.ceil((out - top) / step - 1e-9)) / count);
  return out >= RAMP.sides[0] - .1 && out <= RAMP.sides[1] ? high * (u - RAMP.from) / (from - RAMP.from) : null;
}

/** Low walls with railings: along the ramp and at the southern end of the stairs, as [line, height of its foot at a place]. */
const slope = u => STAIRS.high * Math.min(1, Math.max(0, (u - RAMP.from) / (STAIRS.from - RAMP.from)));
export const LAW_RAILS = Object.freeze([
  { line: [[RAMP.from, RAMP.sides[1]], [STAIRS.from, RAMP.sides[1]], [STAIRS.from, STAIRS_FOOT]], level: slope },
  { line: [[STAIRS.to, HALLS], [STAIRS.to, STAIRS.top], [STAIRS.to, STAIRS_FOOT]], level: (_, out) => out > STAIRS.top + .1 ? .12 : STAIRS.high }
].map(Object.freeze));
export const LAW_RAIL = .46;

/** Railings, and the gap between the ramp and the glass, as the obstacles the game knows. */
export function lawSolids() {
  const solids = [], put = (id, points, high) => solids.push({ id: `law_front_${id}`, polygon: points.map(([u, out]) => lawAt(u, out)), minY: 0, maxY: high });
  LAW_RAILS.forEach(({ line, level }, n) => line.slice(1).forEach((q, k) => {
    const p = line[k], long = Math.hypot(q[0] - p[0], q[1] - p[1]), a = (q[1] - p[1]) / long * .07, b = (q[0] - p[0]) / long * .07;
    put(`rail_${n}_${k}`, [[p[0] + a, p[1] - b], [q[0] + a, q[1] - b], [q[0] - a, q[1] + b], [p[0] - a, p[1] + b]], Math.max(level(...p), level(...q)) + LAW_RAIL);
  }));
  put('curb', [[RAMP.from, HALLS - .1], [STAIRS.from, HALLS - .1], [STAIRS.from, RAMP.sides[0]], [RAMP.from, RAMP.sides[0]]], STAIRS.high + .1);
  return solids;
}
