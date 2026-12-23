import { campusReliefHeight } from '../campus-relief.js';
import { ANIME_CANAL_ZONE } from './policy.js';

// Shapes and placing of the canal trees. Trunks stand exactly where today's
// trees stand and keep their size variation; only the silhouette is new.
// A pad is a flattened leaf cloud: [x, y, z, radius, half height].

const freezePads = pads => Object.freeze(pads.map(Object.freeze));

export const TREE_SHAPES = Object.freeze({
  // Clipped pine: a mound of wide shelves that starts at knee height, dark gaps
  // between the shelves and only a short piece of trunk in sight.
  dome: Object.freeze({ leaf: 'needle',
    trunk: [[0, 0, 0, .24], [.12, .45, .05, .19], [-.08, 1.05, 0, .15], [.06, 1.80, 0, .11], [0, 2.7, 0, .07]],
    pads: freezePads([
      [0, 3.04, 0, 1.08, .56], [.80, 2.44, .28, .92, .41], [-.66, 2.46, .52, .92, .41], [-.18, 2.40, -.84, .90, .40],
      [1.34, 1.78, -.44, .94, .35], [.40, 1.74, 1.34, .92, .35], [-1.32, 1.80, .32, .95, .35], [-.40, 1.70, -1.38, .90, .34],
      [1.42, 1.12, .70, .82, .28], [-1.18, 1.10, -.92, .84, .28], [-.76, 1.06, 1.38, .78, .27]
    ]) }),
  // Clipped pine with fewer, freer shelves on a bent trunk.
  shelf: Object.freeze({ leaf: 'needle',
    trunk: [[0, 0, 0, .24], [-.22, .55, .04, .18], [.20, 1.25, -.05, .14], [-.06, 2.05, .02, .11], [.22, 2.95, 0, .06]],
    pads: freezePads([
      [.24, 3.20, .04, 1.04, .48], [-.68, 2.70, .32, .88, .38], [.96, 2.46, -.44, .96, .37],
      [-1.22, 2.02, -.32, .98, .34], [.32, 1.98, 1.16, .96, .34], [.16, 1.82, -1.28, .90, .32],
      [1.50, 1.42, .34, .94, .31], [-1.06, 1.16, .96, .88, .29]
    ]) }),
  // Smaller round pine.
  round: Object.freeze({ leaf: 'needle',
    trunk: [[0, 0, 0, .20], [.10, .5, -.04, .15], [-.05, 1.1, .02, .12], [0, 2.2, 0, .07]],
    pads: freezePads([
      [0, 2.70, 0, 1.10, .58], [.80, 2.14, -.20, .95, .44], [-.36, 2.12, .78, .97, .44], [-.58, 2.14, -.66, .95, .44],
      [1.18, 1.46, .50, .88, .34], [-.46, 1.44, 1.18, .86, .34], [-1.18, 1.50, -.20, .88, .34], [.36, 1.42, -1.16, .86, .33]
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
