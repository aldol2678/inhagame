import { fillJeongseokEntry, JEONGSEOK_ENTRY_LAYOUT } from '../jeongseok-entry-geometry.js';
import { block, inward, partOf, wallFrom } from './building-shapes.js';
import { DECK } from './fountain-garden.js';
import { COPING, hillWalls, spread } from './hill-walls.js';
import { keep, wallsBy } from './house-kit.js';
import { DOOR_MOVE } from './library-frame.js';
import {
  BED, BENCH, CANOPY, COLONNADE, EAST, FLIGHT, flightFoot, flightLevel, FLIGHTS, flightSides, frontAt, frontOf, LIBRARY_LINE, LOOKOUT, PARAPET, pavingLevel, PODIUM, SCREEN, SHRUBS, stripEdge,
  TERRACE, terraceEdge, TREADS, WAY, WEST
} from './library-front.js';

// 정석학술정보관 and the terrace it stands on.

const STONE = '#eceae6', BLOCKS = '#dcd6c9', WHITE = '#f4f4ef', CONCRETE = '#bdb3a3', SMOOTH = '#c9cccb', TREAD = '#ece8de', RISE = '#d2ccbf';
const BOULDERS = ['#a19f9b', '#8c8d8c', '#b3afa8', '#7d7f80'];

/** The great roof over the middle: two leaves that sag between their edges, as [place, height] of their upper side. */
const FRONT_LEAF = [[1.55, 22.3], [.25, 21.88], [-1.75, 21.2], [-3.75, 20.62], [-5.75, 20.14], [-7.75, 19.8], [-9.75, 19.62], [-11.75, 19.7]];
const REAR_LEAF = [[-13.45, 20.05], [-14.6, 19.72], [-16.4, 19.58], [-18.3, 19.66], [-20.5, 19.98], [-22.65, 20.5]];
const LEAF = .6;

/**
 * The house: two stone blocks, green glass bowed out between them under a bright band, a glazed floor above it, and a white roof in
 * two leaves, read from two aerial photographs that show the front from both sides. The doors stay the game's, so the glass begins
 * above them. At its real place (`moved`) it stands over the doors, not quite in the middle of its wall.
 */
export function library(s, { rings: [ring], moved }) {
  const stone = { color: STONE }, slabs = { ...stone, style: 'slabs', bay: 1.3, tall: .85 }, cap = '#efeade';
  const W = wallsBy(ring), front = W(6), half1 = front.length / 2, mid = moved ? LOOKOUT.middle - frontOf(ring[7].x, ring[7].z)[0] : half1, FLOOR = TERRACE.floor - TERRACE.house, DOWN = -1.4;
  const FOOT = 4.9, STOREY = 2.4, LOW = FOOT + 4 * STOREY, HIGH = 17, SLAB = 17.5, BEHIND = -3.6, BACK = -15.7;
  const at = (u, v) => front.at(u, v), left = -2.98, right = 19.5, lowTop = [LOW, LOW + .55], slabTop = [SLAB, SLAB + .55], lobby = { ...stone, style: 'lib_lobby', floors: 1 };
  s.plinth([ring], '#c3bcae', DOWN);
  s.core([ring[10], ring[11], ring[12], at(left, -18.6), at(left, BEHIND), ring[9]], LOW - .2, { color: '#7d827e' });
  s.core([ring[4], ring[3], at(right, -18.6), at(right, BEHIND), ring[5]].reverse(), LOW - .2, { color: '#7d827e' });
  // Every window has a frame of its own in the stone, a pale green blind down to the bar across it, and dark panes below that.
  const windows = (bays, ground = { bay: 2.2 }) => [[.5, slabs], [4.2, { ...lobby, ...ground }], [FOOT, slabs], ...[0, 1, 2, 3].flatMap(k => [
    [FOOT + k * STOREY + .38, slabs], [FOOT + k * STOREY + .75, { ...stone, style: 'lib_sash', bays, floors: 1 }], [FOOT + (k + 1) * STOREY, { ...stone, style: 'lib_window', bays, floors: 1 }]])];
  const shops = bays => ({ ...stone, style: 'lib_shop', bays, floors: 1 });
  const shade = (wall, [u0, u1], y, out = .55) => s.box(wall, [u0, u1], [0, out], [y, y + .1], { color: WHITE, under: true });
  // The two blocks, a cornice below their edge.
  const shopFront = [[2, slabs], [3.72, shops(2)]];
  for (const i of [10, 4]) {
    s.front(W(i), lowTop, slabs, [[.4], [-.4, [...shopFront, ...windows(4).slice(2)]], [0]]);
    const half = (W(i).length - .8) / 2; for (const k of [0, 1]) shade(W(i), [.4 + half * k + .3, .4 + half * (k + 1) - .3], 3.72);
  }
  s.front(W(11), lowTop, slabs, [[.5], [-.5, [[2, slabs], [3.72, shops(5)], ...windows(10).slice(2)]], [0]]);
  s.front(W(3), lowTop, slabs, [[.5], [12.9, windows(6)], [13.6], [18.4, [[3, slabs], [5.6, { ...stone, style: 'lib_terrace', bays: 1, floors: 1 }], [7.4, slabs], [12.6, { ...stone, style: 'lib_terrace', bays: 1, floors: 2 }], [LOW, slabs]], .16], [18.9], [-.6, [[FOOT, slabs], [LOW, { ...stone, style: 'lib_small', bays: 1, floors: 4 }]]], [0]]);
  for (const [i, bays] of [[12, 2], [2, 1]]) s.front(W(i), lowTop, slabs, [[.5], [-.5, [[FOOT, slabs], ...windows(bays).slice(3)]], [0]]);
  for (const i of [10, 11, 4]) s.box(W(i), [-.07, W(i).length + .07], [0, .07], [LOW - .1, LOW + .56], { ...stone, under: true });
  // Their sides beside the glass: as deep as today below the terrace over the doors, deeper above it.
  for (const i of [9, 5]) s.front(W(i), [FOOT, FOOT], slabs, [[.3], [-.3, windows(1).slice(0, 3)], [0]]);
  for (const [a, b] of [[at(-2.8, 2.55), at(left, BEHIND)], [at(right, BEHIND), at(19.53, 2.46)]]) s.front(wallFrom(a, b), [...lowTop, FOOT], slabs, [[.6], [-.9, windows(2).slice(3)], [0]]);
  // The basement stands out into the garden: five shop windows between stone piers, before the roof terrace a slab of stone for every
  // window with green glass in the gaps. The terrace is drawn with the ground.
  const garden = W(11), base = partOf(garden, 0, garden.length, PODIUM), panel = [FLOOR - .95, FLOOR + .4], foot = -.62;
  const cellar = [[.3, 3.45], [4, 7.4], [8.1, 11.6], [12.3, 15.25], [15.95, 19.25]];
  s.front(base, [FLOOR - .04, FLOOR - .04, DOWN], slabs, [...cellar.flatMap(([a, b]) => [[a], [b, [[foot, slabs], [.72, { ...lobby, bay: .5 }]], -.22]]), [0]]);
  for (const end of [inward(garden, 0, 0, PODIUM), inward(garden, garden.length, PODIUM, 0)]) s.wall(end, DOWN, FLOOR - .04, slabs);
  s.box(base, [0, base.length], [-.16, -.1], [FLOOR - .1, FLOOR + .33], { color: '#3d8f74', style: 'pane', lid: { color: '#cfe3da' } });
  cellar.forEach(([a, b], k) => s.box(base, [a - .28, (k < 4 ? b : base.length - .1) + .16], [-.04, .1], panel, { ...slabs, bay: .9, tall: .45, under: true, lid: { color: cap } }));
  // Pale shades over the five windows behind it.
  for (let k = 0, deep = (garden.length - 1) / 5; k < 5; k++) shade(garden, [.5 + deep * k + .3, .5 + deep * (k + 1) - .3], 3.72, .62);

  // Balconies between the blocks and the glass, one above the other, over the terrace that covers the ground floor.
  const ground = [[.4, slabs], [4.2, { ...lobby, bay: 1.9 }], [FOOT, slabs]];
  s.front(front, [FOOT, FOOT], slabs, [[2.7, ground], [-2.7, [[FLOOR, slabs], [4.2, { ...lobby, bay: 2 }], [FOOT, slabs]]], [0, ground]]);
  for (const i of [7, 8]) s.front(W(i), [FOOT, FOOT], slabs, [[0, ground]]);
  s.level([[ring[6], ring[7], ring[8], ring[9], at(left, BEHIND), at(right, BEHIND)]], FOOT, { color: '#d9cfba' });
  const balconies = [[FOOT + 4 * 2.37, { ...stone, style: 'lib_terrace', bays: 1, floors: 4 }], [LOW + .3, slabs], [16, shops(1)], [HIGH, slabs]];
  s.front(wallFrom(at(left, BEHIND), at(right, BEHIND)), [HIGH, HIGH + .55, FOOT], slabs, [[mid - 8.6 - left, balconies], [mid + 8.6 - left, [[HIGH, { color: '#50625e' }]]], [0, balconies]]);

  // The tall slab along the stadium road, from a photograph taken there and an aerial: tiles under a paler crown. On either side two
  // columns of dark windows; between two strips of blue glass that stand out a little, two columns of long niches with glass under their
  // upper edge. Seven floors everywhere. The rear door lies a few steps above the garden.
  const TALL = 2.38, low = 1.14, tiles = { ...stone, style: 'slabs', bay: .82, tall: .595 }, small = [[2.4, slabs], [SLAB - .6, { ...stone, style: 'lib_small', bays: 1, floors: 6 }], [SLAB, slabs]];
  const strip = [[.9, tiles], [16.5, { ...stone, style: 'hall_strip', bays: 1, floors: 7 }], [SLAB, tiles]], vents = [[low - .59, tiles], [low - .59 + 7 * TALL, { ...tiles, style: 'lib_vent', bays: 1, floors: 7 }], [SLAB, tiles]];
  const niches = [[low, tiles], [low + 7 * TALL, { ...tiles, style: 'lib_niche', bays: 2, floors: 7 }]], proud = .16, crown = [SLAB - .55, slabTop[1] + .02];
  s.front(W(0), slabTop, tiles, [[2.15], [3.9, vents], [5.95], [7.7, vents], [7.95], [9.36, {}, proud], [10.06, strip, proud - .14], [11.5, {}, proud], [12.35], [18.65, niches], [19.5], [20.94, {}, proud], [21.64, strip, proud - .14], [23.05, {}, proud], [23.3], [25.05, vents], [27.05], [28.8, vents], [0]]);
  // Above it, a little farther back, a row of dark windows between two blocks of stone carries the rear edge of the great roof.
  const rear = [8.3, 23.1].map(u => u + half1 - mid); s.front(partOf(W(0), ...rear, -1.9), [19.5, 19.5, SLAB], slabs, [[1.65], [13.15, { ...stone, style: 'lib_loft', bays: 11, floors: 1 }], [0]]);
  for (const u of rear) s.box(W(0), [u - .01, u + .01], [-4.4, -1.9], [SLAB, 19.3], { color: STONE });
  for (const [a, b, out] of [[-.07, 7.95, 0], [7.95, 11.5, proud], [11.5, 19.5, 0], [19.5, 23.05, proud], [23.05, W(0).length + .07, 0]]) s.box(W(0), [a, b], [0, out + .08], crown, { color: '#ddd5c6', style: 'slabs', bay: .82, tall: .53, under: true });
  s.front(W(1), slabTop, slabs, [[1.4], [2.8, small], [0]]);
  s.front(W(13), [...slabTop, -.36], slabs, [[1.1], [-1.1, [[1.7, { ...lobby, bays: 2 }], [2.4, slabs], [SLAB - .6, { ...stone, style: 'lib_small', bays: 1, floors: 6 }], [SLAB, slabs]]], [0]]);
  // Above the roofs of the blocks the middle goes on for another floor with shaded windows, and the slab behind it reaches out over them.
  const ends = [-8.2, 25.68], deep = [[LOW + .3, slabs], [16, shops(3)], [HIGH, slabs]], over = [[15.2, slabs], [16.7, shops(1)], [SLAB, slabs]];
  for (const [a, b] of [[at(left, BACK), at(left, BEHIND)], [at(right, BEHIND), at(right, BACK)]]) {
    const wall = wallFrom(a, b), wide = (wall.length - 1.2) / 3; s.front(wall, [HIGH, HIGH + .55, LOW], slabs, [[.6], [-.6, deep], [0]]);
    for (const k of [0, 1, 2]) shade(wall, [.6 + wide * k + .35, .6 + wide * (k + 1) - .35], 16);
  }
  for (const [a, b] of [[at(ends[0], BACK), at(left, BACK)], [at(right, BACK), at(ends[1], BACK)]]) s.front(wallFrom(a, b), [...slabTop, LOW], slabs, [[.6], [-.6, over], [0]]);
  for (const [a, b] of [[at(ends[0], -18.65), at(ends[0], BACK)], [at(ends[1], BACK), ring[2]]]) s.wall(wallFrom(a, b), LOW, slabTop[1], slabs);
  s.wall(wallFrom(at(left, BACK), at(right, BACK)), HIGH, slabTop[1], slabs);
  s.roof([[ring[10], ring[11], ring[12], at(ends[0], -18.65), at(ends[0], BACK), at(left, BACK), at(left, BEHIND)]], LOW, { color: '#958c7b', cap, rim: .55 });
  s.roof([[ring[5], at(right, BEHIND), at(right, BACK), at(ends[1], BACK), ring[2], ring[3], ring[4]].reverse()], LOW, { color: '#e6e6e2', cap, rim: .55 });
  s.roof([[at(right, BEHIND), at(left, BEHIND), at(left, BACK), at(right, BACK)]], HIGH, { color: '#d8c9a8', cap, rim: .55 });
  s.roof([[at(left, BACK), at(ends[0], BACK), at(ends[0], -18.65), ring[13], ring[0], ring[1], ring[2], at(ends[1], BACK), at(right, BACK)]], SLAB, { color: '#d3cfc7', cap, rim: .55 });
  s.coolers(front, [-7.6, -3.6], [-22, -19], SLAB, { step: 1.35 }); s.coolers(front, [20.4, 23], [-21.5, -19], SLAB, { step: 1.35 });
  // A stair house and low walls around the machines on the southern roof, a stair house on the northern one.
  for (const [us, vs, high] of [[[-8, -6.5], [-6.3, -2.6], 1.55], [[-10.3, -9.8], [-14, -11], .72], [[-10.3, -6.7], [-14.3, -13.8], .72], [[-9.2, -4.2], [-10.8, -10.3], .72], [[-10.2, -9.6], [-7.6, -3.8], .72], [[-9, -8.5], [-7.5, -2.2], .72], [[21, 22.6], [-6.4, -3], 1.55], [[23.6, 24.2], [-7, -3.6], .72]])
    s.box(front, us, vs, [LOW, LOW + high], { ...slabs, bay: 1.1, tall: .72, lid: { color: cap } });

  // The bowed glass. White bars run around it, three to a floor; on the upper floors green blinds hang behind it.
  const ENDS = -1.1, sides = 12, bowed = (half, bow, ends) => {
    const radius = (half * half + bow * bow) / (2 * bow), turn = Math.asin(half / radius), hub = ends + bow - radius;
    return { radius, turn, hub, v: u => hub + Math.sqrt(radius * radius - u * u), points: Array.from({ length: sides + 1 }, (_, k) => { const a = -turn + 2 * turn * k / sides; return at(mid + Math.sin(a) * radius, hub + Math.cos(a) * radius); }) };
  };
  const curve = ({ hub, radius, turn }, y0, y1, look) => s.post(front, mid, hub, [y0, y1], radius, { sides, from: -turn, to: turn, lid: false, color: '#e4e9e4', ...look });
  const glass = bowed(8.3, 1.7, ENDS), band = bowed(9.1, 1.95, ENDS), lid = bowed(9.22, 1.97, ENDS), CROWN = 17.02;
  let from = FOOT;
  for (let k = 0; k <= 5; k++) for (const down of [.99, .56, 0]) {
    const to = CROWN - 2.37 * (5 - k) - down, kind = to > 14.7 ? 'lib_blind' : to > 14.2 ? 'lib_teal' : 'lib_glass';
    if (to > from + .1) { curve(glass, from, to, { style: kind, bays: kind === 'lib_glass' ? 12 : 22, floors: 1 }); from = to; }
  }
  for (const u of [-4.1, 0, 4.1]) s.box(front, [mid + u - .07, mid + u + .07], [glass.v(u) - .1, glass.v(u) + .05], [FOOT, 13.6], { color: '#7fb0a3', lid: false });
  for (const [u, sign] of [[mid - 8.3, -1], [mid + 8.3, 1]]) s.wall(sign < 0 ? inward(front, u, BEHIND, ENDS) : inward(front, u, ENDS, BEHIND), FOOT, 16.4, { color: '#dfe5df', style: 'lib_glass', bays: 2, floors: 5 });
  // The band that crowns it turns back at both ends and stands on the roof terrace.
  curve(band, 16.42, 18.23, { style: 'lib_cap', bays: 21, floors: 1 });
  curve(lid, 18.23, 18.5, { color: cap });
  const rail = [...lid.points, at(mid + 9.22, -5.75), at(mid - 9.22, -5.75)];
  s.level([[...band.points]], 16.42, { up: false, color: '#c9d8cf', open: .7 });
  for (const [u, sign] of [[9.1, 1], [-9.1, -1]]) {
    const way = sign > 0 ? inward(front, mid + u, ENDS, -5.7) : inward(front, mid + u, -5.7, ENDS), top = sign > 0 ? inward(front, mid + 9.22, ENDS, -5.75) : inward(front, mid - 9.22, -5.75, ENDS);
    s.wall(way, 16.42, 18.23, { color: '#e4e9e4', style: 'lib_cap', bays: 5, floors: 1 }); s.wall(top, 18.23, 18.5, { color: cap });
    s.wall(wallFrom(at(mid + u + (sign > 0 ? 0 : .3), -5.7), at(mid + u - (sign > 0 ? .3 : 0), -5.7)), HIGH, 18.5, { color: cap });
  }
  s.level([rail], 18.5, { color: '#dccfb4' });

  // The glazed floor under the great roof: its front bows like the glass below, its sides are stone with dark louvres where the leaves part.
  const edges = (leaf, v) => { const k = Math.min(leaf.length - 1, Math.max(1, leaf.findIndex(([place]) => place <= v))), [[a, high], [b, low]] = [leaf[k - 1], leaf[k]]; return high + (low - high) * Math.min(1, Math.max(0, (v - a) / (b - a))); };
  const under = v => (v > -12.6 ? edges(FRONT_LEAF, Math.max(v, -11.75)) : edges(REAR_LEAF, Math.min(v, -13.45))) - LEAF * .5;
  const loft = bowed(8.27, 1.7, -3.3), row = .46, sill = 18.3, piers = [[-8.27, -7.6], [-4.47, -3.65], [3.65, 4.47], [7.6, 8.27]];
  s.box(front, [mid - 7.9, mid + 7.9], [-20, -4.2], [HIGH, 18.9], { color: '#4d4c48' });
  [[-7.6, -4.47, 4], [-3.65, 3.65, 9], [4.47, 7.6, 4]].forEach(([a, b, panes]) => {
    const steps = Math.max(2, Math.round((b - a) / 1.5)), rim = Array.from({ length: steps + 1 }, (_, k) => { const u = a + (b - a) * k / steps, v = loft.v(u) - .12, long = loft.radius, lean = [u / long, Math.sqrt(1 - u * u / (long * long))], p = at(mid + u, v);
      return { p, y: under(v), n: [front.along.x * lean[0] + front.out.x * lean[1], 0, front.along.z * lean[0] + front.out.z * lean[1]] }; });
    for (let k = 1; k <= steps; k++) {
      const [p, q] = [rim[k - 1], rim[k]], [i, j] = [(k - 1) / steps * panes, k / steps * panes];
      s.face([[p.p.x, sill, p.p.z], [q.p.x, sill, q.p.z], [q.p.x, q.y, q.p.z], [p.p.x, p.y, p.p.z]], [p.n, q.n, q.n, p.n], { color: '#e4e9e4', style: 'lib_loft', cells: [[i, 0], [j, 0], [j, (q.y - sill) / row], [i, (p.y - sill) / row]], size: [(b - a) / panes, row], many: [panes, 7] });
    }
  });
  for (const [a, b] of piers) { const v = Math.min(loft.v(a), loft.v(b)); s.box(front, [mid + a, mid + b], [v - .55, v + .12], [HIGH, under(v - .3) + .1], { ...stone, lid: false }); }
  const louvre = { color: '#7d776c' }, white = { color: WHITE }, flank = [[-3.4, slabs], [-8, slabs], [-12.2, white], [-12.85, louvre], [-14.05, white], [-14.6, louvre], [-18.1, white], [-18.6, slabs], [-20.25]];
  for (const sign of [-1, 1]) for (let k = 1; k < flank.length; k++) {
    const [[v0, look], [v1]] = [flank[k - 1], flank[k]], back = look === louvre ? .25 : 0, u = mid + sign * (8.27 - back), side = sign > 0 ? inward(front, u, v0, v1) : inward(front, u, v1, v0), long = v0 - v1;
    const tops = [under(v0 - .01), under(v1 + .01)], [first, last] = sign > 0 ? tops : [...tops].reverse();
    s.shape(side, [[0, HIGH], [long, HIGH], [long, last], [0, first]], look === slabs ? { ...stone, style: 'slabs', bay: 1.3, tall: .7 } : look);
  }
  s.wall(wallFrom(at(mid + 8.27, -20.25), at(mid - 8.27, -20.25)), HIGH, 20, slabs);
  // The leaves: white panels, thick at the rim. Between them runs a gutter with ties, behind it an opening for the machines.
  const side = inward(front, mid + 9.93, 4, -26), leaf = (line, wide, look) => s.plate(side, line.map(([v, y]) => [4 - v, y - LEAF / 2]), LEAF / 2, wide, look);
  const looks = { top: { color: '#f1f2f1', style: 'roof' }, under: { color: '#fff1ec', style: 'slabs', size: [1.5, 1.5] }, rim: { color: '#f4f4f1', style: 'slabs', size: [1.3, 13] } };
  leaf(FRONT_LEAF, [-19.86, 0], looks);
  const well = [1.9, 5.6], part = REAR_LEAF.slice(3);
  leaf(REAR_LEAF, [-19.86, well[0] - 9.93], looks); leaf(REAR_LEAF, [well[1] - 9.93, 0], looks); leaf(part, [well[0] - 9.93, well[1] - 9.93], looks);
  s.box(front, [mid - 9.9, mid + 9.9], [-12.95, -12.25], [19.25, 19.72], { color: '#f0f0ec' });
  for (let k = 0; k < 9; k++) s.level([block(front, [mid - 9 + k * 2.25 - .06, mid - 9 + k * 2.25 + .06], [-13.6, -11.6])], 19.62, { color: '#e8e7e1' });
  s.coolers(front, [mid + well[0] + .3, mid + well[1] - .2], [-17.6, -14.4], 18.9, { step: 1.5 });
  for (let k = 0; k < 10; k++) s.sheet(side, [-.05, -.35].map(v => [4 - v, edges(FRONT_LEAF, v) - LEAF - .07]).reverse(), [-18.95 + k * 2, -18.7 + k * 2], { color: '#77736b' });
  s.shades([block(front, [mid - 8.3, mid + 8.3], [-20.25, -2.4])], 20.4);

  // Before it the doors people know, and over them a canopy that sags like the great roof and hangs from two masts.
  keep(s, batch => { for (const tier of ['BASE', 'NEAR', 'DETAIL']) fillJeongseokEntry(batch, tier); }, {}, Infinity, moved && DOOR_MOVE);
  const { half, bend, thick, rim: high } = CANOPY, [tail, head] = [bend[0], bend.at(-1)], beam = inward(front, mid + half, 8, -8), pale = { color: '#f4f5f2' };
  const lineOf = points => points.map(([v, y]) => [8 - v, y]).reverse();
  s.plate(beam, lineOf(bend.map(([v, y]) => [v, y - thick / 2])), thick / 2, [-2 * half, 0], { top: { color: '#474a4b', style: 'solar', size: [2.1, 1.75] }, under: { color: '#fff1ec', style: 'slabs', size: [1.45, 1.45] }, rim: pale });
  s.box(front, [mid - half - .08, mid + half + .08], [head[0] - .05, head[0] + .1], [head[1] - high, head[1] + .06], { ...pale, under: true });
  s.box(front, [mid - half - .02, mid + half + .02], [head[0] + .1, head[0] + .17], [head[1] - high + .16, head[1] - .04], { ...pale, under: true });
  for (const u of CANOPY.masts) {
    const mast = 3, top = 7.15, rod = (a, b) => s.plate(beam, lineOf([a, b]), .035, [u - half - .035, u - half + .035], { top: pale, under: pale, rim: pale });
    s.box(front, [mid + u - .11, mid + u + .11], [mast - .11, mast + .11], [5.1, top], pale);
    rod([mast, top - .1], [head[0], head[1] + .05]); rod([tail[0] + .1, tail[1] + .02], [mast, top - .1]);
    s.box(front, [mid + u - .05, mid + u + .05], [tail[0], head[0]], [5.99, 6.02], { ...pale, lid: false });
  }
  for (const u of JEONGSEOK_ENTRY_LAYOUT.pierCenters) s.box(front, [mid + u - .1, mid + u + .1], [.52, .72], [4.2, 5.5], { color: '#d5d3c7', lid: false });
}

/**
 * What stands on the hills before it: the retaining walls of the terrace, the two flights beside the rounded wall, covered ways
 * with green glass vaults, railings, boulders in the bank. Heights count from the lawns of the canal.
 */
export function libraryFront(s, { vertices: ring }) {
  const L = LIBRARY_LINE, { floor, edge, side: brink, north } = TERRACE, { x: ox, z: oz } = L.out, { x: ax, z: az } = L.along;
  const { put, line, ground, slab, rail } = hillWalls(s), blocks = { color: BLOCKS, style: 'slabs', bay: .7, tall: .23, open: .92 };

  // The two flights, steps of stone between stepped cheeks; where they widen beside the terrace, a low border follows the steps.
  FLIGHTS.forEach((flight, n) => {
    let above = 1;
    for (const [v0, v1, left] of [...TREADS, [FLIGHT.to, null, 0]]) {
      const level = part => u => flightFoot(u) + (floor - flightFoot(u)) * part, now = level(left), before = level(above), [a, b] = flightSides(flight, v0);
      s.face([put(a, v0, now(a)), put(b, v0, now(b)), put(b, v0, before(b)), put(a, v0, before(a))], [ox, 0, oz], { color: RISE, open: .84 });
      if (v1 !== null) { const [c, d] = flightSides(flight, v1); s.face([put(a, v0, now(a)), put(b, v0, now(b)), put(d, v1, now(d)), put(c, v1, now(c))], [0, 1, 0], { color: TREAD }); }
      above = left;
    }
    s.level([block(L, flight.top, [edge - .1, FLIGHT.from])], floor + .037, { color: COPING });
    [0, 1].forEach(end => {
      const parts = 5, out = end ? 1 : -1, beside = (v, off) => [flightSides(flight, v)[end] + off * out, v], place = (t, off) => beside(FLIGHT.from + (FLIGHT.to + .1 - FLIGHT.from) * t, off), tops = [];
      if (end === n) { slab([brink + .02, brink + .63, FLIGHT.to + .1].map(v => beside(v, .16)), .16, (u, v) => ground(u, v) - .3, (u, v) => flightLevel(u, v) + .17, { color: COPING }); return; }
      for (let k = 0; k < parts; k++) {
        const [t0, t1] = [k / parts, (k + 1) / parts], corners = [place(t0, 0), place(t1, 0), place(t1, .32), place(t0, .32)], y = flightLevel(...place(t0 + .02, 0)) + .2;
        s.body(corners.map(p => frontAt(...p)), Math.min(...corners.map(p => ground(...p))) - .3, y, { color: BLOCKS, style: 'slabs', bay: .8, tall: .3, open: .9, lid: { color: COPING, style: 'plain' } });
        tops.push([...place((t0 + t1) / 2, .16), y]);
      }
      const [u, v] = place(1, .16), y = flightFoot(u);
      s.box(L, [u - .24, u + .24], [v - .1, v + .36], [y - .4, y + .62], { color: BLOCKS, lid: { color: COPING } });
      rail([...tops, [u, v + .1, y + .62]].map(([a, b]) => [a, b]), (a, b) => (tops.find(top => top[0] === a && top[1] === b) ?? [0, 0, y + .62])[2]);
    });
  });

  // Retaining walls of pale blocks that lean back in low steps, with a white railing: beside both stairs, rounded before the doors.
  const copes = (points, half = .17, level = pavingLevel) => slab(points, half, u => level(u) - .02, u => level(u) + .12), fence = (points, level = pavingLevel) => { copes(points, .17, level); rail(spread(points, 1.6), u => level(u) + .12); };
  const steps = (us, [v0, v1], top, many) => { for (let k = 0; k < many; k++) s.box(L, us, [v0, v1 + .07 * k], [k < many - 1 ? top - .46 * (k + 1) : 0, top - .46 * k], { ...blocks, lid: k ? { color: COPING } : false }); };
  steps([BED.step, WEST], [edge, brink], floor, 4); fence([[BED.step, brink - .17], [WEST - .17, brink - .17], [WEST - .17, COLONNADE.front + .2]]);
  const round = Array.from({ length: 13 }, (_, k) => { const u = LOOKOUT.middle + LOOKOUT.half * (k / 6 - 1); return [u, terraceEdge(u)]; });
  round.slice(1).forEach((p, k) => s.wall(line(round[k], p), .1, floor, { color: STONE, style: 'slabs', bay: .68, tall: .56 }));
  copes(round.map(([u, v]) => [u, v - .11])); rail(round.map(([u, v]) => [u, v - .11]), () => floor + .12);
  const low = line([43, brink], [north, brink]), bend = 66 - 43, last = pavingLevel(north);
  steps([EAST, 43], [edge, brink], floor, 4); s.wall(partOf(low, 0, bend), 1.9, floor, blocks);
  s.shape(low, [[bend, 1.6], [low.length, 1.6], [low.length, last], [bend, floor]], blocks); s.wall(line([north, brink], [north, brink - .34]), 1.6, last + .12, { color: BLOCKS });
  fence([[EAST + .17, COLONNADE.front + .2], [EAST + .17, brink - .17], [66, brink - .17], [north, brink - .17]]);

  // The beds at the south-western end: the wall goes on before them, two steps lower from one to the next, the rest is raw concrete.
  const foot = (u, v) => ground(u, v) - .35, raw = { color: CONCRETE, style: 'slabs', bay: 1.1, tall: .36, open: .94 };
  steps([BED.south, BED.step], [BED.edge - .4, BED.edge], BED.low, 3); fence([[BED.step, BED.edge - .17], [BED.south + .17, BED.edge - .17], [BED.south + .17, BED.inner]], () => BED.low);
  slab([[BED.step, brink], [BED.step, WAY.to + .06], [TERRACE.south, WAY.to + .06]], .12, foot, () => BED.high + .1, raw);
  slab([[BED.south + .12, BED.edge - .3], [BED.south + .12, BED.inner], [BED.middle, BED.inner], [BED.middle, WAY.to + .06], [BED.step, WAY.to + .06]], .12, foot, () => BED.low + .1, raw);

  // The wall between the stepped way and the garden: grey stone with two round holes, its top one step lower at the far end.
  const screen = line(PARAPET[0], PARAPET[1]), drop = screen.length * (SCREEN.drop - PARAPET[0][0]) / (PARAPET[1][0] - PARAPET[0][0]), half = .1, sides = 14;
  const plate = { color: SMOOTH, style: 'slabs', open: .96 }, parts = [[0, drop, SCREEN.low, .9, 1.7, .39], [drop, screen.length, SCREEN.high, screen.length - 3.6, 2.75, .36]];
  for (const [from, to, top, u, y, r] of parts) {
    const wide = [Math.max(from, u - 1), Math.min(to, u + 1)], tall = [y - .55, Math.min(top, y + .55)], ring = Array.from({ length: sides + 1 }, (_, k) => { const a = k * 2 * Math.PI / sides; return [u + Math.cos(a) * r, y + Math.sin(a) * r]; });
    const corners = [[wide[1], tall[1]], [wide[0], tall[1]], [wide[0], tall[0]], [wide[1], tall[0]]], near = ([a, b]) => corners.reduce((best, c) => Math.hypot(c[0] - a, c[1] - b) < Math.hypot(best[0] - a, best[1] - b) ? c : best);
    for (const [wall, turned] of [[wallFrom(screen.at(screen.length, -half), screen.at(0, -half)), true], [wallFrom(screen.at(0, half), screen.at(screen.length, half)), false]]) {
      const place = ([a, b]) => [turned ? screen.length - a : a, b], cell = 1.1, high = .55;
      const sheet = points => s.face(points.map(p => { const [a, b] = place(p), q = wall.at(a); return [q.x, b, q.z]; }), [wall.out.x, 0, wall.out.z], { ...plate, cells: points.map(([a, b]) => [a / cell, b / high]), size: [cell, high], many: [9, 7] });
      sheet([[from, 0], [to, 0], [to, tall[0]], [from, tall[0]]]);
      if (tall[1] < top) sheet([[from, tall[1]], [to, tall[1]], [to, top], [from, top]]);
      if (from < wide[0]) sheet([[from, tall[0]], [wide[0], tall[0]], [wide[0], tall[1]], [from, tall[1]]]);
      if (wide[1] < to) sheet([[wide[1], tall[0]], [to, tall[0]], [to, tall[1]], [wide[1], tall[1]]]);
      for (let k = 1; k <= sides; k++) {
        const [p, q] = [ring[k - 1], ring[k]], [a, b] = [near(p), near(q)];
        sheet([p, q, b]); if (a !== b) sheet([p, b, a]);
      }
    }
    for (let k = 1; k <= sides; k++) {
      const [p, q] = [ring[k - 1], ring[k]], at = ([a, b], v) => { const c = screen.at(a, v); return [c.x, b, c.z]; }, m = [u - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2], long = Math.hypot(...m);
      s.face([at(p, -half), at(q, -half), at(q, half), at(p, half)], [screen.along.x * m[0] / long, m[1] / long, screen.along.z * m[0] / long], { color: WHITE });
    }
    s.box(screen, [from, to], [-half - .03, half + .03], [top, top + .06], { color: WHITE });
  }
  for (const [u, low, high, side] of [[0, 0, SCREEN.low, -1], [drop, SCREEN.low, SCREEN.high, -1], [screen.length, 0, SCREEN.high, 1]]) s.wall(side < 0 ? inward(screen, u, -half, half) : inward(screen, u, half, -half), low, high, { color: WHITE });
  // The steps of the way keep low cheeks at their sides.
  for (const v of [WAY.from, WAY.to]) slab(WAY.drops.filter(([u]) => u < -16).map(([u]) => [u, v]), .06, foot, u => pavingLevel(u) + .03, { color: COPING });

  // Where the promenade stands above the garden, and the deck beside the house: a broad pale beam on posts, the wall under it in the shade.
  const { side, end } = DECK, deep = DECK.under + .02, deck = DECK.back - .02, brim = [[side, end], [side, .28]], under = { color: '#6d665c', open: .6 };
  slab([[side, .28], [50.6, .28]], .08, foot, u => pavingLevel(u) + .1); rail(spread([[side, .28], [50.4, .28]], 1.5), u => pavingLevel(u) + .1, .42);
  for (const points of [brim, [[44.8, end], [side, end]]]) { slab(points, .13, () => floor - 1.25, () => floor + .1); rail(spread(points, 2.05), () => floor + .1, .42); }
  slab([[deep, deck], [deep, .2]], .05, foot, () => floor - .1, under); slab([[44.8, deck], [deep, deck]], .05, foot, () => floor - .1, under);
  for (let v = end; v < 0; v += 4.1) s.box(L, [side - .12, side + .12], [v - .12, v + .12], [ground(side, v) - .3, floor - 1.2], { color: COPING, lid: false });

  // The covered ways: posts in pairs, a pale beam, green glass over it and a slanting pane towards the road.
  const { front, back, rows, beam: [b0, b1], rise } = COLONNADE;
  for (const row of rows) {
    const span = [row[0] - .45, row.at(-1) + .45], [u0, u1] = span, y = floor + b0;
    s.box(L, span, [back - .25, front + .25], [y, floor + b1], { color: '#efece3', style: 'slabs', bay: .72, tall: 1, lid: false });
    s.level([block(L, span, [back - .25, front + .25])], y, { up: false, color: '#ecfff6' });
    s.vault(L, span, [back - .25, front + .25], floor + b1, rise, { color: '#90b8aa', end: '#dfe8e2', segments: 6 });
    // Between the posts hang thin white shades, a hand below the beam.
    row.slice(1).forEach((u, k) => { const a = row[k] + .36, b = u - .36, [p, q] = [[front + .1, y - .13], [front + .78, y - .22]], at = (u, [v, high]) => put(u, v, high), sheet = (up, normal, look) => s.face([[a, p], [b, p], [b, q], [a, q]].map(([u, [v, high]]) => at(u, [v, high + up])), normal, look);
      sheet(.05, [ox * .13, .99, oz * .13], { color: WHITE }); sheet(0, [-ox * .13, -.99, -oz * .13], { color: '#d8d9d4', open: .8 });
      s.face([at(a, [q[0], q[1]]), at(b, [q[0], q[1]]), at(b, [q[0], q[1] + .05]), at(a, [q[0], q[1] + .05])], [ox, 0, oz], { color: WHITE }); });
    for (const u of row) for (const v of [front, back]) s.box(L, [u - .2, u + .2], [v - .2, v + .2], [floor - .1, y], { color: '#ece8dd', lid: false });
  }

  // Between the flights: two beds in the shape of a wing, and three pots.
  SHRUBS.forEach((points, k) => {
    const y = ground(...points[2]) + .24;
    s.body(points.map(p => frontAt(...p)), y - .7, y, { color: COPING, lid: { color: '#7d7a45' } });
    [[3.05, 4.95, .34], [2.45, 5.05, .27], [3.2, 5.7, .33], [3.3, 6.45, .3], [3.42, 7.15, .26], [3.46, 7.75, .2]].forEach(([u, v, r], n) => s.bush(frontAt(LOOKOUT.middle + u * (k ? 1 : -1), v), y - .06, r, n % 2 ? '#a9a24f' : '#8d9a4a'));
  });
  for (const u of [-1.25, 0, 1.25]) {
    const v = terraceEdge(LOOKOUT.middle + u) + .38, y = ground(LOOKOUT.middle + u, v);
    s.box(L, [LOOKOUT.middle + u - .2, LOOKOUT.middle + u + .2], [v - .2, v + .2], [y - .1, y + .36], { color: '#b0604a', lid: { color: '#5b4839' } });
    s.bush(frontAt(LOOKOUT.middle + u, v), y + .34, .27, '#6f9147');
  }

  // Boulders hold the bank above the red strip, now and then with a clipped shrub between them.
  const bank = (from, to, lines) => { for (const [off, step, size] of lines) for (let u = from, k = 0; u < to; u += step, k++) {
    const wave = Math.sin(k * 2.3 + off * 9), v = stripEdge(u) - off - .1 * wave, p = frontAt(u + .12 * Math.sin(k * 1.7), v);
    if ((k * 7 + Math.round(off * 10)) % 9 === 4) s.bush(p, ground(u, v) - .02, size * .82, '#7f8f45'); else s.rock(p, ground(u, v) + .02, size * (1 + .18 * wave), BOULDERS[(k * 5 + Math.round(off * 10)) % 4], k * 3.1 + off * 40);
  } };
  for (const [from, to] of [[BED.south + .35, 9.1], [40.6, north - .5]]) bank(from, to, [[.45, .74, .42], [1.05, .8, .36]]);
  // Where the grass ends before the stairs they reach up to the wall.
  for (const [u, v, k] of [8.95, 40.45, 41.1].flatMap((u, n) => [6.3, 6.95].map((v, m) => [u, v, n * 2 + m]))) s.rock(frontAt(u, v), ground(u, v) + .02, .4 - .05 * (k % 2), BOULDERS[k % 4], k * 3.1);

  // On the promenade: shelters for bicycles with glass roofs, and a round bench where it meets the road.
  for (const [u0, u1] of [[51.4, 57.8], [59.5, 63.8], [65.7, 71.8]]) {
    const y = u => pavingLevel(u), roof = (u, v, up) => put(u, v, y(u) + 1.28 + (v - .5) * .14 + up);
    for (const [up, normal, look] of [[.05, [0, 1, 0], { color: '#5d8f88' }], [0, [0, -1, 0], { color: '#8fb3ab', open: .7 }]]) s.face([roof(u0, .42, up), roof(u1, .42, up), roof(u1, 1.8, up), roof(u0, 1.8, up)], normal, look);
    for (const [v, sign] of [[1.8, 1], [.42, -1]]) s.face([roof(u0, v, -.03), roof(u1, v, -.03), roof(u1, v, .07), roof(u0, v, .07)], [ox * sign, 0, oz * sign], { color: '#4c565a' });
    for (let k = 0, n = 3; k <= n; k++) { const u = u0 + .15 + (u1 - u0 - .3) * k / n; s.box(L, [u - .04, u + .04], [.62, .7], [y(u) - .05, y(u) + 1.31], { color: '#59646a', lid: false }); }
  }
  const { u, v, radius, high } = BENCH, y = ground(u, v), disc = r => Array.from({ length: 12 }, (_, k) => frontAt(u + Math.cos(k * Math.PI / 6) * r, v + Math.sin(k * Math.PI / 6) * r));
  s.post(L, u, v, [y - .3, y + high - .03], radius, { sides: 12, color: '#d9d2c4', lid: '#6a5746' });
  s.strip(disc(radius + .03), disc(radius * .66), y + high, y + high, () => [0, 1, 0], { color: COPING });

  // The steps of the rear door.
  const rear = wallsBy(ring)(13), wide = [.55, rear.length - .55], yard = .55;
  for (let k = 0; k < 3; k++) s.box(rear, wide, [0, 1.1 + .4 * k], [yard - .4, yard + .3 - .1 * k], { color: k ? TREAD : COPING, open: .95 });
  for (const at of [[0, .55], [rear.length - .55, rear.length]]) s.box(rear, at, [0, 2.3], [yard - .4, yard + .34], { color: BLOCKS, lid: { color: COPING } });
}
