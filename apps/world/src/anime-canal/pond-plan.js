import { POND_RING } from '../roadview-layout.js';
import { besides, moved } from './building-shapes.js';
import { POND_WALK, SHORE_PARTS, SHORE_WALK, SHORE_WALK_WIDTH } from './campus-ways.js';
import { BANK_ROWS, bankHeight, BED, BRINK, DROWNED, toPond } from './pond-bank.js';
import { LEVEL, PAINT } from './road-tools.js';

// The ground around 인경호, read by eye from aerial photographs: earth strewn with
// leaves above the water, a way of rough flat stones beside the road, trodden earth
// under the trees of the western side and brown stone round the northern end. The
// edges of the leaves wander, because nobody has drawn them with a ruler.

const pairs = ring => ring.map(({ x, z }) => [x, z]), ring = out => pairs(moved(POND_RING, out)), COUNT = POND_RING.length;
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], chance = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
/** A slow wave over the plan, 0 to 1. */
const wander = (x, z) => .5 + .27 * Math.sin(x * .83 + z * .41) + .23 * Math.sin(z * 1.27 - x * .59);
/** The pieces of the band between two outlines, each a ring of four corners. */
const band = (from, to) => { const a = ring(from), b = ring(to); return a.map((p, i) => [p, a[(i + 1) % COUNT], b[(i + 1) % COUNT], b[i]]); };
/** Does the piece lie at the road, that is along the two southern shores? */
const atRoad = ([[ax, az], [bx, bz]]) => (ax + bx) / 2 < 119 && (az + bz) / 2 < 0;
/** Where the road turns away from the western end of the pond, up to the first stones of the way round the shore; and the ground it covers there. */
const TURN = [[103.65, .95], [102.95, 1.7], [101.75, 3.35], [100.75, 4.75], [100.3, 5.15]], CORNER = [...TURN, [99.55, 5.1], [99.75, 3.2], [101.4, 1.9], [102.7, .75]];

/** The bed of 인경호: nothing grows under its water. */
export function pondBed(s) { s.area(PAINT.mud, pairs(POND_RING), 0); }

/** The bank, from the ground beside the pond down into the water, and the earth above it. */
export function pondBank(s) {
  for (const piece of band(BRINK, BED)) s.hole(piece);
  s.clear(ring(-.4), [PAINT.wild, PAINT.lawn]);          // gentle humps of the lawns reach into the water
  // Along one side every row has as many parts, so that a row meets the next one at the same places.
  const many = ring(BRINK).map(([x, z], i, all) => { const [u, v] = all[(i + 1) % COUNT]; return Math.ceil(Math.hypot(u - x, v - z) / .9); });
  s.shaped(bankHeight, () => {
    for (let row = 1; row < DROWNED; row++) for (const [i, [a, b, c, d]] of band(BANK_ROWS[row - 1], BANK_ROWS[row]).entries()) {
      const parts = many[i];
      for (let k = 0; k < parts; k++) { const [p, q, r, t] = [mix(a, b, k / parts), mix(a, b, (k + 1) / parts), mix(d, c, (k + 1) / parts), mix(d, c, k / parts)]; s.lay(BANK_ROWS[row] > -.1 ? PAINT.leaves : PAINT.mud, 0, [p, q, r, p, r, t]); }
    }
  });
  // Under the water it runs level along every side.
  s.shaped(bankHeight, () => { for (let row = DROWNED; row < BANK_ROWS.length; row++) for (const [a, b, c, d] of band(BANK_ROWS[row - 1], BANK_ROWS[row])) s.lay(PAINT.mud, 0, [a, b, c, a, c, d]); }, { fold: false });
  s.area(PAINT.road, CORNER, LEVEL.road);
  s.area(PAINT.leaves, [...TURN, [101.6, 5.4], ...ring(BRINK).slice(8, 10)], LEVEL.lot);
  s.line(TURN, { paint: PAINT.kerb, width: .18, y: LEVEL.fill });
  for (const piece of band(BRINK, 1)) {
    // The game's asphalt comes nearer to the water than the road really does.
    if (atRoad(piece)) { s.clear(piece, [PAINT.road]); s.line([piece[3], piece[2]], { paint: PAINT.kerb, width: .18, y: LEVEL.fill }); s.area(PAINT.leaves, piece, LEVEL.lot); continue; }
    const [a, b, c, d] = piece, parts = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4), rim = k => mix(mix(a, b, k / parts), mix(d, c, k / parts), .5 + wander(...mix(d, c, k / parts)) * .9);
    for (let k = 0; k < parts; k++) s.area(PAINT.leaves, [mix(a, b, k / parts), mix(a, b, (k + 1) / parts), rim(k + 1), rim(k)], LEVEL.lot);
  }
}

/** What the wood between 2호관's road and 학생회관 covers, from the corner of the pond to the back gate: along the middle of both ways and through the water, for only the lawns in it are painted anew. */
const WOOD = [[99, 4.4], [99.4, 20.9], [140.9, 95.4], [143.4, 95], [144.2, 82], [144.6, 69], [144.9, 59], [145.5, 49], [144.5, 43], ...[1, 0, 12, 11, 10, 9, 8, 7, 6, 5].map(i => pairs(POND_RING)[i])];

/** The strip between the pond and the brick walk before 학생회관, up to where the road crosses. */
const HALL_STRIP = [...[2, 1].map(i => pairs(POND_RING)[i]), [144.5, 43], ...POND_WALK.slice(2).reverse()];

/** Under closed crowns no grass grows: the ground is earth and fallen leaves. */
export function pondWood(s) { for (const ring of [WOOD, HALL_STRIP]) for (const grass of [PAINT.wild, PAINT.lawn]) s.repaint(ring, grass, PAINT.litter); }

/** The way round the shore, and leaves from the water to beyond it. */
export function shoreWalk(s) {
  const half = SHORE_WALK_WIDTH / 2, { slabs, earth, stone } = SHORE_PARTS, side = out => besides(SHORE_WALK, Math.abs(out))[out > 0 ? 1 : 0];
  const lay = (paint, [from, to], a, b, y) => { for (let k = from; k < to; k++) s.lay(paint, y, [a[k], a[k + 1], b[k + 1], a[k], b[k + 1], b[k]]); };
  const shore = SHORE_WALK.map(([x, z]) => { const { foot, away } = toPond(x, z); return [foot.x + away.x * .5, foot.z + away.z * .5]; });
  const edge = SHORE_WALK.map((p, k) => mix(p, side(-half)[k], 1.5 + wander(...p) * (k > stone[0] ? .7 : 1.6)));
  lay(PAINT.leaves, [slabs[0], stone[1]], shore, SHORE_WALK, LEVEL.road); lay(PAINT.leaves, [slabs[0], stone[1]], SHORE_WALK, edge, LEVEL.road);
  lay(PAINT.soil, earth, side(-half * .8), side(half * .8), LEVEL.paving); lay(PAINT.umber, stone, side(-half), side(half), LEVEL.paving);
  // Rough flat stones, two beside each other, none like the next.
  const way = SHORE_WALK.slice(slabs[0], slabs[1] + 1), left = side(-half), right = side(half);
  way.slice(1).forEach((_, i) => {
    const long = Math.hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]), rows = Math.round(long / .62), at = (t, across) => mix(mix(left[i], left[i + 1], t), mix(right[i], right[i + 1], t), across);
    for (let k = 0; k < rows; k++) {
      const split = .34 + .32 * chance(i, k), gap = .045, lean = (chance(k, i + 7) - .5) * .16;
      for (const [a, b] of [[0, split - gap], [split + gap, 1]]) {
        const t0 = (k + .07) / rows, t1 = (k + .93) / rows, off = n => (chance(i * 9 + k, n + a * 5) - .5) * .09;
        s.area(chance(k + a, i) > .4 ? PAINT.flagstone : PAINT.slab, [at(t0 + lean * a / rows, a + off(1)), at(t0 + lean * b / rows, b + off(2)), at(t1 + lean * b / rows, b + off(3)), at(t1 + lean * a / rows, a + off(4))], LEVEL.paving);
      }
    }
  });
}
