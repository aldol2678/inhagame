import { campusReliefHeight } from '../campus-relief.js';
import { ANIME_CANAL_ZONE } from './policy.js';

// Shapes and placing of the canal trees. Trunks stand exactly where today's
// trees stand and keep their size variation; only the silhouette is new.
// A pad is a flattened leaf cloud: [x, y, z, radius, half height].

const freezePads = pads => Object.freeze(pads.map(Object.freeze));

export const TREE_SHAPES = Object.freeze({
  // Clipped pine: wide low shelves under a small crown, dark gaps between them.
  dome: Object.freeze({ leaf: 'needle',
    trunk: [[0, 0, 0, .21], [.13, .70, .05, .16], [-.08, 1.55, 0, .13], [.07, 2.55, 0, .10], [0, 3.6, 0, .06]],
    pads: freezePads([
      [0, 4.02, 0, .98, .46], [.74, 3.52, .26, .84, .36], [-.60, 3.50, .50, .84, .36], [-.18, 3.46, -.78, .82, .35],
      [1.22, 2.86, -.40, .88, .33], [.36, 2.82, 1.22, .86, .33], [-1.20, 2.88, .30, .90, .33], [-.36, 2.78, -1.26, .84, .32],
      [1.34, 2.08, .62, .78, .28], [-1.10, 2.06, -.84, .78, .28], [-.70, 2.02, 1.26, .72, .27]
    ]) }),
  // Clipped pine with fewer, freer shelves on a bent trunk.
  shelf: Object.freeze({ leaf: 'needle',
    trunk: [[0, 0, 0, .21], [-.22, .80, .04, .16], [.20, 1.75, -.05, .13], [-.06, 2.80, .02, .10], [.22, 3.9, 0, .06]],
    pads: freezePads([
      [.26, 4.22, .04, 1.0, .42], [-.62, 3.72, .30, .82, .34], [.92, 3.44, -.42, .90, .34],
      [-1.16, 3.00, -.30, .92, .32], [.30, 2.96, 1.10, .90, .32], [.16, 2.80, -1.22, .84, .30],
      [1.46, 2.40, .30, .88, .30], [-1.02, 2.12, .88, .80, .28]
    ]) }),
  // Smaller round pine.
  round: Object.freeze({ leaf: 'needle',
    trunk: [[0, 0, 0, .19], [.10, .7, -.04, .14], [-.05, 1.6, .02, .12], [0, 3.0, 0, .07]],
    pads: freezePads([
      [0, 3.58, 0, 1.04, .52], [.76, 3.02, -.20, .90, .40], [-.34, 3.00, .74, .92, .40], [-.56, 3.02, -.62, .90, .40],
      [1.12, 2.36, .48, .82, .31], [-.44, 2.34, 1.12, .80, .31], [-1.12, 2.40, -.20, .82, .31], [.34, 2.32, -1.10, .80, .30]
    ]) }),
  // Broadleaf tree in autumn colour for a few places on the lawns.
  maple: Object.freeze({ leaf: 'broad',
    trunk: [[0, 0, 0, .17], [.05, .9, .02, .13], [-.03, 1.9, 0, .11], [.02, 3.2, 0, .06]],
    pads: freezePads([
      [0, 3.92, 0, 1.12, .92], [.90, 3.20, .22, 1.04, .84], [-.60, 3.26, .74, 1.06, .84], [-.62, 3.16, -.74, 1.04, .82], [.44, 3.06, -.92, .98, .78], [.20, 2.62, .96, .84, .60], [-1.04, 2.58, .02, .82, .58]
    ]) })
});

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** One entry per converted tree: shape, transform, tint and its pads in campus space. */
export function planTrees(trees, zone = ANIME_CANAL_ZONE) {
  const { minX, minZ, size } = zone.map;
  return trees
    .filter(({ x, z }) => x > minX && x < minX + size && z > minZ && z < minZ + size)
    .map(({ x, z, index, bankRow }) => {
      const pick = hash(x, z), other = hash(z, x);
      const shape = !bankRow && other < .26 ? 'maple' : bankRow ? (index % 3 === 1 ? 'shelf' : 'dome') : ['dome', 'shelf', 'round'][Math.floor(pick * 3)];
      const scale = .93 + .11 * Math.sin(x * .7 + z), yaw = pick * Math.PI * 2;
      const y = campusReliefHeight(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      const pads = TREE_SHAPES[shape].pads.map(([px, py, pz, r, v]) => Object.freeze({
        x: x + (px * c + pz * s) * scale, y: y + py * scale, z: z - (-px * s + pz * c) * scale, r: r * scale, v: v * scale
      }));
      return Object.freeze({ x, y, z, shape, scale, yaw, bankRow: !!bankRow, tint: other, warm: hash(x + 3.1, z), pads: Object.freeze(pads) });
    });
}
