// The silhouettes of everything that grows on the campus. A pad is a flattened
// leaf cloud: [x, y, z, radius, half height]; a trunk is a bent tube of [x, y, z,
// radius] points. Heights are campus units (1 unit = 2 m) at size 1.

const round = v => Math.round(v * 1000) / 1000;
/** Pads in a circle, a little uneven so no crown looks turned on a lathe. */
const ring = (count, out, y, r, v, turn = 0) => Array.from({ length: count }, (_, i) => {
  const a = turn + i / count * Math.PI * 2, wave = Math.sin(i * 2.4 + turn * 3 + y);
  return [Math.cos(a) * out * (1 + .10 * wave), y + .10 * Math.cos(i * 3.1 + y), Math.sin(a) * out * (1 + .10 * wave), r * (1 - .07 * wave), v].map(round);
});

/**
 * leaf    which marks of the brush picture the leaf cards show
 * card    size of the leaf cards, 1 = as on the clipped pines
 * many    leaf cards per area, 1 = as on the clipped pines
 * reach   how far the fuller shapes are worth drawing, 1 = the whole `treeFar`
 */
const shape = ({ leaf, trunk = [], pads, card = 1, many = 1, reach = 1 }) => {
  const crown = { low: Math.min(...pads.map(p => p[1] - p[4])), high: Math.max(...pads.map(p => p[1] + p[4])), radius: Math.max(...pads.map(p => Math.hypot(p[0], p[2]) + p[3] * .9)) };
  return Object.freeze({ leaf, trunk: Object.freeze(trunk.map(Object.freeze)), pads: Object.freeze(pads.map(Object.freeze)), card, many, reach, crown: Object.freeze(crown) });
};

export const PLANT_SHAPES = Object.freeze({
  // Clipped pine: a mound of shelves as wide as it is high, that starts at knee
  // height, dark gaps between the shelves and only a short piece of trunk in sight.
  dome: shape({ leaf: 'needle', reach: .8,
    trunk: [[0, 0, 0, .22], [.10, .45, .05, .17], [-.08, 1.05, 0, .14], [.05, 1.80, 0, .10], [0, 2.7, 0, .06]],
    pads: [
      [0, 3.08, 0, .90, .52], [.54, 2.48, .20, .80, .42], [-.46, 2.50, .36, .80, .42], [-.12, 2.44, -.58, .78, .41],
      [.92, 1.82, -.30, .80, .37], [.28, 1.78, .92, .78, .37], [-.92, 1.84, .22, .80, .37], [-.28, 1.74, -.94, .77, .36],
      [.86, 1.18, .44, .66, .28], [-.74, 1.16, -.58, .68, .28], [-.46, 1.12, .84, .64, .27]
    ] }),
  // Clipped pine with fewer, freer shelves on a bent trunk.
  shelf: shape({ leaf: 'needle', reach: .8,
    trunk: [[0, 0, 0, .22], [-.22, .55, .04, .17], [.18, 1.25, -.05, .13], [-.06, 2.05, .02, .10], [.20, 2.95, 0, .05]],
    pads: [
      [.22, 3.20, .04, .90, .46], [-.54, 2.72, .26, .76, .37], [.74, 2.46, -.34, .82, .36],
      [-.94, 2.04, -.24, .82, .33], [.26, 1.98, .90, .80, .33], [.12, 1.84, -.98, .76, .31],
      [1.10, 1.44, .26, .76, .30], [-.78, 1.20, .72, .70, .28]
    ] }),
  // Smaller round pine.
  round: shape({ leaf: 'needle', reach: .7,
    trunk: [[0, 0, 0, .19], [.10, .5, -.04, .14], [-.05, 1.1, .02, .11], [0, 2.2, 0, .06]],
    pads: [
      [0, 2.72, 0, .94, .56], [.58, 2.14, -.14, .82, .45], [-.26, 2.12, .56, .84, .45], [-.42, 2.14, -.48, .82, .45],
      [.82, 1.46, .34, .74, .35], [-.32, 1.44, .82, .72, .35], [-.82, 1.50, -.14, .74, .35], [.25, 1.42, -.80, .72, .34]
    ] }),
  // Broad round tree on a clear trunk: maples, zelkovas, cherries.
  maple: shape({ leaf: 'broad', card: 1.24,
    trunk: [[0, 0, 0, .17], [.05, .9, .02, .13], [-.03, 1.9, 0, .11], [.02, 3.2, 0, .06]],
    pads: [
      [0, 3.92, 0, 1.12, .92], [.90, 3.20, .22, 1.04, .84], [-.60, 3.26, .74, 1.06, .84], [-.62, 3.16, -.74, 1.04, .82],
      [.44, 3.06, -.92, .98, .78], [.20, 2.62, .96, .84, .60], [-1.04, 2.58, .02, .82, .58]
    ] }),
  // Plane tree: the tall avenues beside the brick walk, the pond and the north road.
  plane: shape({ leaf: 'broad', card: 1.3,
    trunk: [[0, 0, 0, .23], [.04, 1.1, .02, .18], [-.03, 2.4, 0, .15], [.03, 4.7, 0, .06]],
    pads: [[.05, 5.15, 0, .98, .80], ...ring(3, .74, 4.30, 1.06, .82, .4), ...ring(4, .98, 3.15, 1.06, .84), [0, 2.55, 0, .96, .56]] }),
  // Ginkgo: slim and pointed, bright yellow in November.
  ginkgo: shape({ leaf: 'broad', card: 1.0, many: 1.25, reach: .8,
    trunk: [[0, 0, 0, .13], [.02, 1.2, 0, .10], [0, 4.1, 0, .03]],
    pads: [[0, 4.05, 0, .46, .66], ...ring(3, .36, 3.25, .62, .60, .3), ...ring(4, .56, 2.30, .68, .60, 1), ...ring(3, .40, 1.50, .60, .46)] }),
  // Dawn redwood: a tall cone.
  redwood: shape({ leaf: 'needle', card: 1.15, many: .8,
    trunk: [[0, 0, 0, .24], [0, 1.4, 0, .19], [0, 6.6, 0, .04]],
    pads: [[0, 1.95, 0, 1.52, .72], [.06, 2.85, .04, 1.34, .74], [-.05, 3.75, 0, 1.10, .72], [.03, 4.65, -.03, .84, .70], [0, 5.50, 0, .58, .64], [0, 6.35, 0, .32, .56]] }),
  // Tall pine of the grove: long bare trunk, flat clouds on top.
  pine: shape({ leaf: 'needle', card: 1.15,
    trunk: [[0, 0, 0, .19], [.14, 1.4, .05, .15], [-.10, 2.8, .02, .13], [.12, 4.2, 0, .09], [.05, 5.2, 0, .05]],
    pads: [[.10, 5.30, 0, .98, .44], [.86, 4.70, .25, .94, .38], [-.76, 4.60, .42, .98, .38], [.10, 4.36, -.92, .94, .37], [-.55, 3.78, -.55, .74, .29], [.72, 3.62, .62, .70, .28]] }),
  // Weeping willow: a low dome with curtains almost down to the ground.
  willow: shape({ leaf: 'strand', card: 1.25, many: 1.1,
    trunk: [[0, 0, 0, .26], [.12, 1.2, 0, .21], [-.06, 2.6, 0, .15], [0, 3.6, 0, .08]],
    pads: [[0, 4.05, 0, 1.24, .62], ...ring(5, 1.10, 3.35, .98, .82, .2), ...ring(6, 1.72, 2.15, .66, 1.18)] }),
  // Low maple with many stems, the dark red clumps in the middle of the lawns.
  clump: shape({ leaf: 'broad', card: .95, many: 1.1, reach: .7,
    trunk: [[0, 0, 0, .12], [.04, .7, 0, .08], [0, 1.2, 0, .05]],
    pads: [[0, 1.36, 0, .92, .48], ...ring(5, .86, 1.00, .80, .46, .5)] }),
  // Clipped round shrub.
  ball: shape({ leaf: 'broad', card: .62, many: 3.2, reach: .45, pads: [[0, .44, 0, .50, .46]] }),
  // One length of clipped hedge; its box is built by hand in trees.js.
  hedge: shape({ leaf: 'broad', card: .60, reach: .40, pads: [[-.40, .27, 0, .34, .28], [.40, .27, 0, .34, .28]] }),
  // A small wood seen from afar: a handful of crowns in one piece, for the fields around the campus.
  copse: shape({ leaf: 'broad', card: 2.0, many: .34, reach: 1.6,
    trunk: [[0, 0, 0, .30], [0, 3.0, 0, .16]],
    pads: [[.3, 4.5, -.2, 2.1, 1.6], ...ring(5, 2.7, 3.2, 2.0, 1.55, .3), ...ring(4, 4.4, 2.1, 1.7, 1.35, 1.1)] }),
  // Only the leaves of the matching tree: its forked trunk, where people sit, stays the one of the game.
  fork: shape({ leaf: 'broad', card: 1.05,
    pads: [[-1.10, 3.04, -.10, .92, .58], [-.25, 3.24, .30, .92, .64], [1.22, 3.12, .10, .98, .62], [.62, 3.10, -.40, .92, .58], [.14, 3.62, .02, .86, .50]] }),
  // A length of rough boulders, long along x. No plant, but it is set out, culled and lit like one.
  stones: shape({ leaf: 'stone', reach: .5,
    pads: [[-.80, .08, .03, .24, .14], [-.38, .12, -.09, .30, .19], [.10, .09, .05, .25, .15], [.50, .13, -.06, .32, .20], [.88, .08, .04, .22, .13], [-.60, .05, .30, .16, .09], [-.14, .06, .28, .18, .10], [.34, .05, .32, .17, .09]] }),
  // Cherry tree: a short trunk that forks low, and a crown much wider than it is high.
  cherry: shape({ leaf: 'broad', card: 1.15,
    trunk: [[0, 0, 0, .18], [.07, .55, .03, .15], [-.05, 1.2, .02, .11], [.03, 2.1, 0, .05]],
    pads: [[.05, 2.62, 0, 1.02, .50], ...ring(4, .92, 2.24, .90, .48, .5), ...ring(6, 1.42, 1.72, .68, .40, .1)] }),
  // Plane tree beside a street, cut every few years into a tall egg on a clear pale trunk.
  oval: shape({ leaf: 'broad', card: 1.15,
    trunk: [[0, 0, 0, .19], [.05, 1.0, .02, .15], [-.03, 2.4, 0, .12], [.02, 4.9, 0, .05]],
    pads: [[.03, 5.30, 0, .66, .68], ...ring(3, .40, 4.55, .82, .86, .5), ...ring(4, .54, 3.50, .92, .96), ...ring(3, .48, 2.45, .88, .88, 1.1), [0, 1.74, 0, .66, .50]] })
});
export const PLANT_KINDS = Object.freeze(Object.keys(PLANT_SHAPES));
export const HEDGE_LENGTH = 1.5;

/** The same crown in `count` big lumps from top to bottom, for the distance and for quick shadows. */
export function lumpsOf(pads, count) {
  if (pads.length <= count) return pads;
  const sorted = [...pads].sort((p, q) => q[1] - p[1]), lumps = [];
  for (let i = 0; i < count; i++) {
    const part = sorted.slice(Math.round(i / count * sorted.length), Math.round((i + 1) / count * sorted.length));
    const x = part.reduce((s, p) => s + p[0], 0) / part.length, z = part.reduce((s, p) => s + p[2], 0) / part.length;
    const low = Math.min(...part.map(p => p[1] - p[4])), high = Math.max(...part.map(p => p[1] + p[4]));
    lumps.push([x, (low + high) / 2, z, Math.max(...part.map(p => Math.hypot(p[0] - x, p[2] - z) + p[3] * .86)), (high - low) / 2].map(round));
  }
  return lumps;
}
