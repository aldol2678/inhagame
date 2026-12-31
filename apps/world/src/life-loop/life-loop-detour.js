// The way past what stands between the places of the practice: one house, one row of cars and the yard's own props.
//
// The arrow of the trial pointed straight at the next place, and from the workbench to dormitory 1 and from
// there to the notice board that line runs into the lifelong education building. West of it the ground is
// open in both looks of the campus. So while the house is in the line, the arrow points at the corner to
// pass. The same goes for the cars parked beside the walk between the iron ore and the main gate, which only the
// anime look has. This knows nothing else and no roads; the campus' own navigation takes over with a later stage.
import { FACILITIES } from "../campus-facilities.js";
import { WALK_SHAPE } from "../player-dimensions.js";
import { LIFE_SOLID_PROPS } from "./life-loop-places.js";

const HOUSE_ID = "bldg_continuing", ROOM = 1.2; // so far from its walls one passes the corners
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnOf = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);

/** The convex outline of some points, always turning the same way. */
function outline(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  const half = list => { const out = []; for (const p of list) { while (out.length > 1 && turnOf(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
  return [...half(sorted), ...half(sorted.reverse())];
}
/** Expand a solid before walking around it. Each edge bounds the half plane x * nx + z * nz <= edge. */
function obstacle(points, margin) {
  const sides = outline(points).map((a, i, all) => {
    const b = all[(i + 1) % all.length], long = flat(a, b), nx = (b.z - a.z) / long, nz = (a.x - b.x) / long;
    return { nx, nz, edge: a.x * nx + a.z * nz + margin };
  });
  const corners = sides.map((b, i) => {
    const a = sides.at(i - 1), cross = a.nx * b.nz - a.nz * b.nx;
    return { x: (a.edge * b.nz - b.edge * a.nz) / cross, z: (a.nx * b.edge - b.nx * a.edge) / cross };
  });
  return { corners, sides };
}
const HOUSE = obstacle(FACILITIES.find(({ id }) => id === HOUSE_ID).rings[0], ROOM);
const YARD = LIFE_SOLID_PROPS.map(({ box: { minX, maxX, minZ, maxZ } }) => obstacle([
  { x: minX, z: minZ }, { x: minX, z: maxZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }
], WALK_SHAPE.radius + .23));

/** Nine cars in one slanting row. In the older look the place is empty and walking around it costs a step or two.
 * tests/life-loop-senior.test.mjs asks the campus whether they still stand inside this outline. */
export const PARKED_ROW = Object.freeze([[17.35, -77.58], [18.54, -79.53], [19.27, -79.08], [24.42, -69.56], [25.15, -68.09], [23.96, -66.15], [23.23, -66.6]].map(([x, z]) => Object.freeze({ x, z })));
const SOLIDS = [...YARD, obstacle(PARKED_ROW, WALK_SHAPE.radius + .23)];

/** Whoever leans on the wall starts from just outside of it. */
function offTheWall(from, sides) {
  const out = ({ nx, nz, edge }) => from.x * nx + from.z * nz - edge, side = sides.reduce((best, next) => out(next) > out(best) ? next : best), by = .01 - out(side);
  return by > 0 ? { x: from.x + side.nx * by, z: from.z + side.nz * by } : from;
}
/** The points to walk to one after the other: the corners of the house as long as it is in the way, then `to`. */
export function wayPast(from, to, { sides, corners } = HOUSE) {
  // Around all of it lies one ring. Two points with the house between them split the ring into its two ways
  // past; with nothing between them they are neighbours on it, or one of them is not on it at all.
  const start = offTheWall(from, sides), ring = outline([start, to, ...corners]), a = ring.indexOf(start), b = ring.indexOf(to);
  if (a < 0 || b < 0 || a === b) return [to];
  const ways = [1, -1].map(turn => { const way = []; for (let i = a; i !== b;) way.push(ring[i = (i + turn + ring.length) % ring.length]); return way; });
  const [one, other] = ways.map(way => wayLength(from, way));
  return ways[one <= other ? 0 : 1];
}
export const wayLength = (from, way) => way.reduce((sum, point, i) => sum + flat(i ? way[i - 1] : from, point), 0);

/** For the immediate leg of the walk, also pass the bench, sign, board and cars. When the
 * destination is a prop itself it lies inside its own outline and needs no detour. */
export function wayThroughYard(from, to) {
  const way = wayPast(from, to);
  for (const solid of SOLIDS) {
    const next = way[0];
    // Both ends outside the same edge: this one cannot be in the way.
    if (solid.sides.some(({ nx, nz, edge }) => from.x * nx + from.z * nz > edge && next.x * nx + next.z * nz > edge)) continue;
    const past = wayPast(from, next, solid);
    if (past.length > 1) way.splice(0, 1, ...past);
  }
  return way;
}
