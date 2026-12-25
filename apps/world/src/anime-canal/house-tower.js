import { ECHO_STONES, ECHO_STONE_SIZE } from '../biryong/biryong-layout.js';
import { besides, moved } from './building-shapes.js';
import { hillWalls } from './hill-walls.js';
import { BEDS, BLOCKS, BOLLARDS, CUBE, CUBES, cubeRing, DRAGON, LANDING, LOWER, OPEN_EDGE, PILLAR, RIMS, RISE, SIGN, TOWER_LINE, towerAt, towerGround } from './tower-square.js';

// 비룡탑 and what stands on its square: the edges of the five steps, the planters, the
// pillar with its four blocks, the cubes, the dragon, the white posts by the road, and
// the 18 stones of the ring. The stonework follows two photographs taken on the steps, the dragon
// three taken from the air. Heights count from the lawns of the canal, places are
// those of tower-square.js.

const STONE = '#ece6d9', CAP = '#f3efe5', CUT = '#d9d3c6', RISER = '#cfcbc1', NOSING = '#e4e1d8', WHITE = '#efece4', GRANITE = '#70757a', EARTH = '#7a6348', PLATE = '#a08a70', EMBLEM = '#4c4a47';
const RING_STONE = '#a6a9a6', RING_TOP = '#c4c7c2', VERDIGRIS = '#8fa999', PALE = '#bccdbd', BROWN = '#71694f';
const joints = { style: 'ashlar', size: [1.2, .5], open: .94 }, UP = [0, 1, 0];
const corners = ({ us, vs }) => [[us[0], vs[1]], [us[1], vs[1]], [us[1], vs[0]], [us[0], vs[0]]], outline = ring => ring.map(([u, v]) => towerAt(u, v));

export function tower(s) {
  const { along, out } = TOWER_LINE, { put, slab } = hillWalls(s, TOWER_LINE);
  const facing = (a, b, up = 0) => { const long = Math.hypot(a, b, up) || 1; return [(along.x * a + out.x * b) / long, up / long, (along.z * a + out.z * b) / long]; };
  const lid = (ring, y, look) => s.face(ring.map(([u, v]) => put(u, v, y)), UP, look);

  // Every step has a riser of long stones, and a paler edge that lies on them.
  RIMS.forEach((rim, n) => {
    const top = LANDING - RISE * n + .062, low = LANDING - RISE * (n + 1) - .1, edge = top - .045, inner = besides(rim, .19)[1];
    for (let i = 1; i < rim.length; i++) {
      const p = rim[i - 1], q = rim[i], rise = (y0, y1, look) => s.face([put(...p, y0), put(...q, y0), put(...q, y1), put(...p, y1)], facing(p[1] - q[1], q[0] - p[0]), look);
      rise(low, edge, { color: RISER, style: 'ashlar', size: [1.15, .8], open: [.7, .7, .92, .92] }); rise(edge, top, { color: NOSING });
      lid([p, q, inner[i], inner[i - 1]], top, { color: NOSING });
    }
  });
  slab(OPEN_EDGE, .08, () => LOWER - .3, () => LOWER + .072, { color: NOSING });

  // Planters with white walls. Those along the lane show dark granite to the square, between white posts.
  for (const { id, ring, top, deep } of BEDS) {
    const outside = moved(outline(ring), 0), inside = moved(outline(ring), -.12);
    s.around(outside, LOWER - .35, top, { color: WHITE, open: [.76, .76, .96, .96] }); s.around(inside, top - deep - .02, top, { color: WHITE, open: .72 }, { hole: true });
    s.strip(outside, inside, top, top, () => UP, { color: WHITE }); s.level([inside], top - deep, { color: EARTH, open: .82 });
    if (!id.startsWith('lane') || ring.length > 4) continue;
    const [p, q] = [ring[1], ring[2]], long = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / long, (p[0] - q[0]) / long], on = share => [0, 1].map(k => p[k] + (q[k] - p[k]) * share + n[k] * .012);
    s.face([[.1, LOWER - .3], [.9, LOWER - .3], [.9, top - .05], [.1, top - .05]].map(([share, y]) => put(...on(share), y)), facing(...n), { color: GRANITE, open: [.8, .8, .94, .94] });
  }
  // White posts before the band of brick, and a small sign at the end of the planters; what it says could not be read.
  const foot = (u, v) => { const { x, z } = towerAt(u, v); return towerGround(x, z); };
  for (const [u, v] of BOLLARDS) s.post(TOWER_LINE, u, v, [foot(u, v) - .06, foot(u, v) + .4], .062, { color: '#f4f3ee', sides: 6, lid: true });
  s.box(TOWER_LINE, [SIGN[0] - .025, SIGN[0] + .025], [SIGN[1] - .025, SIGN[1] + .025], [LOWER - .1, LOWER + .5], { color: CAP }); s.box(TOWER_LINE, [SIGN[0] - .2, SIGN[0] + .2], [SIGN[1] + .025, SIGN[1] + .06], [LOWER + .36, LOWER + .66], { color: '#f6f4ee' });

  /** Four leaning sides over the box `us` by `vs`, which reaches out farther by [left, back, right, front] at its foot and at its top. Gives the corners of its top. */
  const taper = ({ us, vs }, [y0, low], [y1, high], look) => {
    const at = ([left, back, right, front]) => corners({ us: [us[0] - left, us[1] + right], vs: [vs[0] - back, vs[1] + front] }), a = at(low), b = at(high);
    [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([nu, nv], k) => {
      const m = (k + 1) % 4, lean = ((a[k][0] - b[k][0]) * nu + (a[k][1] - b[k][1]) * nv) / (y1 - y0);
      s.face([put(...a[k], y0), put(...a[m], y0), put(...b[m], y1), put(...b[k], y1)], facing(nu, nv, lean), typeof look === 'function' ? look(Math.hypot(a[m][0] - a[k][0], a[m][1] - a[k][1])) : look);
    });
    return b;
  };
  /** Courses as high as the stone is wide, with a narrow stone at either side. */
  const courses = tall => { const rows = Math.max(1, Math.round(tall / .41)); return wide => ({ color: STONE, style: 'ashlar', open: .96, size: [wide * .6, tall / rows], cells: [[1.667, 0], [3.333, 0], [3.333, rows], [1.667, rows]] }); };
  const even = by => [by, by, by, by];

  // The pillar hardly narrows. Its emblem looks down the steps.
  const head = PILLAR.high - .12;
  taper(PILLAR, [LANDING - .1, even(.05)], [LANDING + .3, even(0)], { color: STONE });
  taper(PILLAR, [LANDING + .3, even(0)], [LANDING + head, even(-.03)], courses(head - .3));
  lid(taper(PILLAR, [LANDING + head, even(-.02)], [DRAGON.y, even(-.02)], { color: PLATE }), DRAGON.y, { color: PLATE });
  const mark = (us, ys) => s.face([[us[0], ys[0]], [us[1], ys[0]], [us[1], ys[1]], [us[0], ys[1]]].map(([u, y]) => put(DRAGON.u + u, PILLAR.vs[1] + .012, LANDING + 2.55 + y)), facing(0, 1), { color: EMBLEM });
  mark([-.1, .1], [-.02, .02]); mark([-.055, .055], [.02, .2]); mark([-.022, .022], [.2, .27]); mark([-.055, -.02], [-.1, -.02]); mark([.02, .055], [-.1, -.02]);

  // The blocks widen towards the ground and end in a rounded foot.
  for (const item of BLOCKS) {
    const { us, vs, foot, high } = item, reach = [us[0] - foot.us[0], vs[0] - foot.vs[0], foot.us[1] - us[1], foot.vs[1] - vs[1]], by = share => reach.map(far => far * share);
    const feet = [[-.1, 1], [.03, .97], [.1, .72], [.19, .52], [.31, .4]].map(([y, share]) => [LANDING + y, by(share)]);
    for (let k = 1; k < feet.length; k++) taper(item, feet[k - 1], feet[k], { color: STONE });
    taper(item, feet.at(-1), [LANDING + high - .13, by(.06)], courses(high - .44));
    taper(item, [LANDING + high - .13, by(.06)], [LANDING + high - .05, even(0)], { color: CAP });
    lid(taper(item, [LANDING + high - .05, even(0)], [LANDING + high, even(-.045)], { color: CAP }), LANDING + high, { color: CAP });
    s.shades([outline(corners(item))], high);
  }
  s.shades([outline(corners(PILLAR))], PILLAR.high + 1);
  for (const place of CUBES) s.body(outline(cubeRing(place)), LANDING - .08, LANDING + CUBE, { color: CUT, lid: { color: CAP } });

  dragon(s, (p, q, y) => put(DRAGON.u + p, DRAGON.v + q, DRAGON.y + y), facing);
  for (const stone of ECHO_STONES) ringStone(s, stone);
}

/** One of the stones of the ring, chipped at one corner, as the game has them. */
function ringStone(s, { x, z, yaw, height, index, side }) {
  const { width, depth } = ECHO_STONE_SIZE, turn = yaw * Math.PI / 180, c = Math.cos(turn), n = Math.sin(turn), low = height * .82, chip = (index + (side === 'left' ? 0 : 2)) % 4;
  const dir = (a, b, up = 0) => { const long = Math.hypot(a, b, up); return [(a * c + b * n) / long, up / long, (b * c - a * n) / long]; }, at = (a, y, b) => [x + a * c + b * n, LOWER + y, z - a * n + b * c];
  const sides = [[-1, 1], [1, 1], [1, -1], [-1, -1]], ring = (share, y) => sides.map(([a, b], k) => at(a * width * share, y(k), b * depth * share));
  const rings = [ring(.5, () => -.1), ring(.5, () => low), ring(.41, k => k === chip ? height : height * .93)];
  for (let k = 0; k < 4; k++) {
    const m = (k + 1) % 4, [a, b] = [[0, 1], [1, 0], [0, -1], [-1, 0]][k];
    s.face([rings[0][k], rings[0][m], rings[1][m], rings[1][k]], dir(a, b), { color: RING_STONE, open: [.7, .7, .95, .95] });
    s.face([rings[1][k], rings[1][m], rings[2][m]], dir(a, b, .5), { color: RING_STONE }); s.face([rings[1][k], rings[2][m], rings[2][k]], dir(a, b, .5), { color: RING_STONE });
  }
  s.face([rings[2][0], rings[2][1], rings[2][2]], UP, { color: RING_TOP }); s.face([rings[2][0], rings[2][2], rings[2][3]], UP, { color: RING_TOP });
}

const unit = v => { const long = Math.hypot(...v) || 1; return v.map(n => n / long); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The metal is pale on top, brown and olive underneath; `up` tells how far a face looks to the sky. */
const patina = up => up > .42 ? PALE : up < -.3 ? BROWN : VERDIGRIS;

/**
 * The dragon crouches on the pillar: the chest over the steps, the head turned to the
 * left with open jaws, a forefoot stretched out before it, a hind foot and the raised
 * tail behind. `place` takes [right, front, up] from the middle of the plate.
 */
function dragon(s, place, facing) {
  /** A round limb through [right, front, up, radius] points; it ends in a point where the radius is nothing. */
  const limb = (points, sides = 5, color = null) => {
    let across = null;
    const rings = points.map(([p, q, y, radius], i) => {
      const a = points[i - 1] ?? points[i], b = points[i + 1] ?? points[i], way = unit([0, 1, 2].map(k => b[k] - a[k])), guess = across ?? (Math.abs(way[2]) > .8 ? [1, 0, 0] : [0, 0, 1]);
      const on = guess[0] * way[0] + guess[1] * way[1] + guess[2] * way[2], n = across = unit(guess.map((g, k) => g - way[k] * on)), m = cross(way, n);
      const spokes = Array.from({ length: sides }, (_, k) => { const t = k / sides * Math.PI * 2; return n.map((e, j) => e * Math.cos(t) + m[j] * Math.sin(t)); });
      return { way, radius, spokes, normals: spokes.map(spoke => facing(...spoke)), corners: spokes.map(spoke => place(p + spoke[0] * radius, q + spoke[1] * radius, y + spoke[2] * radius)) };
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i - 1], b = rings[i], m = (k + 1) % sides, tone = color ?? patina((a.spokes[k][2] + a.spokes[m][2] + b.spokes[k][2] + b.spokes[m][2]) / 4);
      const put = keys => s.face(keys.map(([ring, j]) => ring.corners[j]), keys.map(([ring, j]) => ring.normals[j]), { color: tone });
      if (!b.radius) put([[a, k], [a, m], [b, k]]); else if (!a.radius) put([[a, k], [b, m], [b, k]]); else put([[a, k], [a, m], [b, m], [b, k]]);
    }
    for (const [ring, sign] of [[rings[0], -1], [rings.at(-1), 1]]) if (ring.radius) s.face(ring.corners, facing(...ring.way.map(e => e * sign)), { color: color ?? patina(ring.way[2] * sign) });
  };
  /** A narrow wing, its broad side to the sky, through [right, front, up, width] points; it ends in a point. */
  const blade = points => {
    const edges = points.map(([p, q, y, width], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]), side = [(b[1] - a[1]) / long * width / 2, (a[0] - b[0]) / long * width / 2];
      return [1, -1].map(sign => [p + side[0] * sign, q + side[1] * sign, y - (sign < 0 ? width * .25 : 0)]);
    });
    for (let i = 1; i < edges.length; i++) for (const corners of [[edges[i - 1][0], edges[i - 1][1], edges[i][1]], [edges[i - 1][0], edges[i][1], edges[i][0]]]) {
      if (points[i][3] === 0 && corners[1] === edges[i][1]) continue;
      const n = unit(cross(corners[1].map((e, k) => e - corners[0][k]), corners[2].map((e, k) => e - corners[0][k]))), up = n[2] < 0 ? n.map(e => -e) : n;
      for (const sign of [1, -1]) s.face(corners.map(corner => place(...corner)), facing(...up.map(e => e * sign)), { color: sign > 0 ? PALE : BROWN });
    }
  };
  const claws = ([p, q, y], tips, thick = .028) => { for (const tip of tips) limb([[p, q, y, thick], [...tip, 0]], 3, PALE); };

  // Body, chest and neck, and the tail that rises behind and ends in a short fork.
  limb([[-.2, -.42, .48, .12], [-.12, -.1, .34, .2], [-.06, .24, .3, .23], [-.12, .52, .4, .2]], 7);
  limb([[-.08, .4, .38, .2], [-.22, .66, .56, .175], [-.27, .65, .8, .125], [-.17, .53, .98, .095], [-.03, .44, 1.13, .085], [.02, .4, 1.28, .085]], 7);
  limb([[-.16, -.3, .45, .14], [-.24, -.74, .63, .11], [-.1, -1.09, .81, .09], [-.16, -1.42, 1, .06], [-.13, -1.7, 1.18, .04]], 6);
  for (const tip of [[-.12, -1.9, 1.33], [-.27, -1.79, 1.27], [.04, -1.79, 1.28]]) limb([[-.13, -1.68, 1.17, .042], [...tip, 0]], 4);
  // The head with open jaws and a beard; long horns sweep back from it, with shorter spikes between.
  limb([[.1, .36, 1.31, .05], [0, .39, 1.36, .115], [-.14, .45, 1.39, .095], [-.29, .52, 1.38, .06], [-.41, .57, 1.34, .02]], 6);
  limb([[-.02, .41, 1.28, .07], [-.17, .49, 1.19, .048], [-.33, .56, 1.16, .018]], 5);
  for (const line of [
    [[.03, .35, 1.43, .034], [.22, .1, 1.53, .024], [.45, -.25, 1.64, 0]], [[.02, .42, 1.45, .034], [.05, .31, 1.62, .022], [.1, .16, 1.79, 0]],
    [[.08, .34, 1.4, .026], [.25, .01, 1.56, 0]], [[.08, .38, 1.34, .026], [.34, -.03, 1.5, 0]], [[-.16, .49, 1.17, .024], [-.12, .53, 1, 0]]
  ]) limb(line, 3, PALE);
  // Legs: one forefoot in the air, one beside the pillar, one hind foot stretched out, one on the plate.
  limb([[-.14, .74, .52, .11], [0, 1, .53, .07], [.04, 1.2, .62, .048], [.08, 1.3, .68, .043]]); claws([.08, 1.29, .68], [[.14, 1.46, .78], [.23, 1.42, .88], [.03, 1.47, .88], [-.03, 1.4, .66], [.18, 1.4, .62]]);
  limb([[-.26, .6, .48, .1], [-.5, .63, .45, .07], [-.58, .66, .28, .05]]); claws([-.58, .67, .28], [[-.7, .7, .17], [-.6, .8, .15], [-.5, .74, .1], [-.55, .58, .12]]);
  limb([[-.2, -.36, .47, .12], [-.45, -.73, .59, .075], [-.5, -1.2, .64, .05], [-.48, -1.42, .71, .045]]); claws([-.48, -1.41, .71], [[-.48, -1.64, .83], [-.62, -1.58, .77], [-.35, -1.6, .79], [-.5, -1.52, .59]]);
  limb([[0, -.2, .34, .12], [.22, -.22, .26, .085], [.2, -.06, .1, .06], [.19, .06, .045, .05]]); claws([.19, .05, .045], [[.1, .2, .02], [.2, .22, .02], [.27, .16, .02]]);

  // Two narrow wings, half spread.
  blade([[-.16, .54, .42, .12], [-.42, .24, .7, .2], [-.7, -.1, .92, .18], [-.97, -.43, 1.07, 0]]);
  blade([[.12, .19, .5, .11], [.36, .22, .76, .19], [.6, .25, .92, .16], [.82, .28, 1.02, 0]]);
}
