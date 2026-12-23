import { REAL_MAP } from './real-map-data.js';

// The real streets, houses and greens around the campus, unpacked once. Places are
// [x, z] pairs in campus units (x east, z north), rings are open.

/**
 * The middle of the campus. In here the lawns are the ones the map and the photos
 * show, drawn by the game; outside of it the ground is paved, and what is green in
 * satellite pictures lies on top.
 */
export const CORE = Object.freeze([
  [-10, -92], [-16.3, -63], [-25.8, -54.9], [-34.8, -49.3], [-86, -19], [-98, -12], [-113, -4], [-129, 14], [-131, 34], [-150, 50], [-172, 76], [-160, 100], [-132, 106], [-130, 115], [-82, 92], [-68, 86], [-61, 97],
  [-8.3, 68.9], [11.8, 59.2], [28, 60], [43.5, 52.4], [76.9, 111], [77.4, 114.3], [140.9, 95.4], [146, 94], [144.5, 44.8], [133, 10], [134, -14.4], [119.7, -8.1], [103.1, -37.2], [81.9, -76.7], [64.5, -112.5], [54, -105], [20, -96]
]);

export function within([x, z], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

const linesOf = (row, from) => {
  const out = [];
  let x = 0, z = 0;
  for (let i = from; i < row.length; i += 2) { x += row[i]; z += row[i + 1]; out.push([x / 10, z / 10]); }
  return out;
};

let unpacked = null;
/** Streets (with the stretches the look has to draw itself), houses, boxes of the far town, greens and grounds. */
export function realMap() {
  if (unpacked) return unpacked;
  const { names, kinds, looks, uses, streets, houses, town, greens, treeKinds, trees, grounds, green } = REAL_MAP;
  return unpacked = Object.freeze({
    streets: streets.map(([name, kind, wide, walk, own, count, ...rest]) => ({
      name: names[name], kind: kinds[kind], wide: wide / 10, walk: walk / 10, own: !!own,
      open: Array.from({ length: count }, (_, k) => [rest[k * 2] / 10, rest[k * 2 + 1] / 10]), points: linesOf(rest, count * 2)
    })),
    houses: houses.map(([look, floors, high, made, front, busy, ...rest]) => ({ look: looks[look], floors, high, made: !!made, front, busy: !!busy, ring: linesOf(rest, 0) })),
    town: town.map(([look, floors, high, made, x, z, wide, deep, turn]) => ({ look: looks[look], floors, high, made: !!made, x: x / 10, z: z / 10, wide: wide / 10, deep: deep / 10, turn: turn * Math.PI / 180 })),
    greens: greens.map(([dense, ...rest]) => ({ dense: dense / 100, ring: linesOf(rest, 0) })),
    trees: trees.map(([kind, x, z]) => ({ kind: treeKinds[kind], x: x / 10, z: z / 10 })),
    grounds: grounds.map(([use, ...rest]) => ({ use: uses[use], ring: linesOf(rest, 0) })),
    green
  });
}

/** The part of a line between two stations. */
export function stretch(points, from, to) {
  const out = [];
  let s = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = Math.hypot(bx - ax, bz - az), at = d => [ax + (bx - ax) * d / long, az + (bz - az) * d / long];
    if (s + long > from && s < to) {
      if (!out.length) out.push(at(Math.max(0, from - s)));
      out.push(at(Math.min(long, to - s)));
    }
    s += long;
  }
  return out;
}
