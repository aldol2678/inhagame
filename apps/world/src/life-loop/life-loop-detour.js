// The way past the one house that stands between the practice yard and the dormitory.
//
// The arrow of the trial pointed straight at the next place, and from the workbench to dormitory 1 and from
// there to the notice board that line runs into the lifelong education building. West of it the ground is
// open in both looks of the campus. So while the house is in the line, the arrow points at the corner to
// pass. This knows one house and no roads; the campus' own navigation takes over with a later stage.
import { FACILITIES } from "../campus-facilities.js";

const HOUSE_ID = "bldg_continuing", ROOM = 1.2; // so far from its walls one passes the corners
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnOf = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);

/** The convex outline of some points, always turning the same way. */
function outline(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  const half = list => { const out = []; for (const p of list) { while (out.length > 1 && turnOf(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
  return [...half(sorted), ...half(sorted.reverse())];
}
/** Every side of the house moved out by ROOM: beyond it x * nx + z * nz is more than `edge`. */
const SIDES = outline(FACILITIES.find(({ id }) => id === HOUSE_ID).rings[0]).map((a, i, all) => {
  const b = all[(i + 1) % all.length], long = flat(a, b), nx = (b.z - a.z) / long, nz = (a.x - b.x) / long;
  return { nx, nz, edge: a.x * nx + a.z * nz + ROOM };
});
const CORNERS = SIDES.map((b, i) => {
  const a = SIDES.at(i - 1), cross = a.nx * b.nz - a.nz * b.nx;
  return { x: (a.edge * b.nz - b.edge * a.nz) / cross, z: (a.nx * b.edge - b.nx * a.edge) / cross };
});
/** Whoever leans on the wall starts from just outside of it. */
function offTheWall(from) {
  const out = ({ nx, nz, edge }) => from.x * nx + from.z * nz - edge, side = SIDES.reduce((best, next) => out(next) > out(best) ? next : best), by = .01 - out(side);
  return by > 0 ? { x: from.x + side.nx * by, z: from.z + side.nz * by } : from;
}
/** The points to walk to one after the other: the corners of the house as long as it is in the way, then `to`. */
export function wayPast(from, to) {
  // Around all of it lies one ring. Two points with the house between them split the ring into its two ways
  // past; with nothing between them they are neighbours on it, or one of them is not on it at all.
  const start = offTheWall(from), ring = outline([start, to, ...CORNERS]), a = ring.indexOf(start), b = ring.indexOf(to);
  if (a < 0 || b < 0) return [to];
  const ways = [1, -1].map(turn => { const way = []; for (let i = a; i !== b;) way.push(ring[i = (i + turn + ring.length) % ring.length]); return way; });
  const [one, other] = ways.map(way => wayLength(from, way));
  return ways[one <= other ? 0 : 1];
}
export const wayLength = (from, way) => way.reduce((sum, point, i) => sum + flat(i ? way[i - 1] : from, point), 0);
