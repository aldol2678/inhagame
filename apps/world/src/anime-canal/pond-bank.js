import { edgeFrame, POND_RING } from '../roadview-layout.js';
import { POND_LEVEL, POND_WATER_Y } from './pond-frame.js';

// The bank round 인경호. The hills know one height for every two metres, too few
// for the edge of a pond: a drop as short as this one would come out as a row of
// teeth. So the hills only lean towards the water, and the last step down to it is
// a sheet with a shape of its own (Sheets.shaped, laid in pond-plan.js). It begins
// where nobody can walk any more and ends below the water.

const EDGES = POND_RING.map((_, i) => edgeFrame(POND_RING, i));

/** How far outside the outline of the game's pond the bank breaks off; the game lets nobody come nearer to the water. */
export const BRINK = .3;
/** The rows of the bank from its brink into the water, by their distance from that outline; behind the last one the hills are level. The ground is left out between BRINK and BED. */
export const BANK_ROWS = Object.freeze([BRINK + .12, BRINK, .12, -.02, -.16, -.5, -2]), BED = -1.9;
/** The first row that ends under water after it began there. */
export const DROWNED = 5;

/** Where a place lies against the outline of the pond: `out` is how far from it, minus inside; `foot` the nearest place on it, `edge` the piece it belongs to and `away` the direction from the water to the land there. */
export function toPond(x, z) {
  let best = Infinity, edge = 0, foot = null;
  EDGES.forEach((frame, i) => {
    const { u } = frame.local({ x, z }), p = frame.at(Math.max(0, Math.min(frame.length, u)), 0), far = Math.hypot(x - p.x, z - p.z);
    if (far < best) { best = far; edge = i; foot = p; }
  });
  let inside = false;
  POND_RING.forEach((a, i) => { const b = POND_RING[(i + 1) % POND_RING.length]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside; });
  const side = inside ? -1 : 1, one = EDGES[edge].at(0, 0), other = EDGES[edge].at(0, 1);
  const away = best > 1e-6 ? { x: (x - foot.x) / best * side, z: (z - foot.z) / best * side } : { x: other.x - one.x, z: other.z - one.z };
  return { out: best * side, edge, foot, away };
}

const WATER = POND_LEVEL + POND_WATER_Y;
/** Lumps of earth along the bank, -1 to 1. */
const lumps = (x, z) => .5 * Math.sin(x * 2.1 + z * 1.3) + .5 * Math.sin(x * .9 - z * 2.7);

/** The height of the bank above the lawns of the canal, over ground that is drawn at `groundAt(x, z)`; outside the brink it is that ground, a finger's breadth higher, so that nothing shows between them. */
export function bankHeight(x, z, groundAt) {
  const { out, foot, away } = toPond(x, z);
  if (out >= BRINK) return groundAt(x, z) + .03;
  const brink = groundAt(foot.x + away.x * BRINK, foot.z + away.z * BRINK) + .03, drop = Math.max(brink - WATER, .06), lump = lumps(x, z) * Math.min(.06, drop * .3);
  const knots = [[BRINK, brink], [.12, WATER + drop * .6 + lump], [-.02, WATER + drop * .12 + .03 + lump * .8], [-.16, WATER - .08], [-.5, WATER - .4]];
  const k = Math.max(1, knots.findIndex(([s]) => s <= out)), [a, high] = knots[k - 1], [b, low] = knots[k];
  return out < -.5 ? WATER - .4 : low + (high - low) * (out - b) / (a - b);
}

/** How much higher than the drawn ground a plant on the bank stands, mostly lower; null where there is no bank. */
export const bankSoil = (x, z, groundAt) => {
  if (x < 95 || x > 150 || z < -12 || z > 56) return null;
  const { out } = toPond(x, z);
  return out < BRINK && out > -1.5 ? bankHeight(x, z, groundAt) - groundAt(x, z) : null;
};
