import { LIBRARY_ROOF_PARTS } from '../basic-campus.js';
import { fillJeongseokEntry } from '../jeongseok-entry-geometry.js';
import { fillPhotoLibraryRoof } from '../photo-hall-library-geometry.js';
import { block, inward, partOf, wallFrom } from './building-shapes.js';
import { COPING, hillWalls, spread } from './hill-walls.js';
import { keep, wallsBy } from './house-kit.js';
import {
  BED, bedLevel, BENCH, COLONNADE, FLIGHT, flightFoot, flightLevel, FLIGHTS, flightSides, frontAt, LIBRARY_LINE, LOOKOUT, PARAPET, pavingLevel, PODIUM, PODIUM_END, RAMP, rampLevel, SCREEN, SHRUBS, stripEdge,
  TERRACE, terraceEdge, TREADS, WAY
} from './library-front.js';

// 정석학술정보관 and the terrace it stands on.

const STONE = '#eceae6', BLOCKS = '#dcd6c9', WHITE = '#f4f4ef', CONCRETE = '#bdb3a3', SMOOTH = '#c9cccb', TREAD = '#ece8de', RISE = '#d2ccbf';
const BOULDERS = ['#8f8578', '#7f776d', '#9c9184', '#6f6a63'];

/**
 * The house: two stone blocks, green glass bowed out between them, and a white
 * roof in two curved plates. The doors stay today's; the glass bows out above the
 * heads of the people before it.
 */
export function library(s, { rings: [ring] }) {
  const stone = { color: STONE }, slabs = { ...stone, style: 'slabs', bay: 1.3, tall: .85 }, cap = '#efeade', flat = { color: '#d3cfc7', cap };
  const W = wallsBy(ring), front = W(6), mid = front.length / 2, FLOOR = TERRACE.floor - TERRACE.house, FOOT = 4.6, LOW = 14.2, HIGH = 17.7, PAV = 19.65, DOWN = -1.4;
  s.plinth([ring], '#c3bcae', DOWN);
  s.core(ring, LOW - .2, { color: '#7d827e' });
  const at = (u, v) => front.at(u, v), lowTop = [LOW, LOW + .55], highTop = [HIGH, HIGH + .55], lobby = { ...stone, style: 'lib_lobby', floors: 1 };
  const windows = (bays, ground = { bay: 2.2 }) => [[.5, slabs], [4.2, { ...lobby, ...ground }], [FOOT, slabs], [LOW, { ...stone, style: 'lib_window', bays, floors: 4 }]];
  // The two blocks.
  s.front(W(10), lowTop, slabs, [[.4], [-.4, windows(4)], [0]]);
  s.front(W(4), lowTop, slabs, [[.4], [-.4, windows(4)], [0]]);
  s.front(W(11), lowTop, slabs, [[.5], [-.5, windows(10, { bays: 5 })], [0]]);
  s.front(W(3), lowTop, slabs, [[.5], [12.9, windows(6)], [13.6], [18.4, [[3, slabs], [5.6, { ...stone, style: 'lib_terrace', bays: 1, floors: 1 }], [7.4, slabs], [12.6, { ...stone, style: 'lib_terrace', bays: 1, floors: 2 }], [LOW, slabs]], .16], [18.9], [-.6, [[FOOT, slabs], [LOW, { ...stone, style: 'lib_small', bays: 1, floors: 4 }]]], [0]]);
  for (const i of [12, 2]) s.front(W(i), lowTop, slabs, [[.5], [-.5, [[FOOT, slabs], [LOW, { ...stone, style: 'lib_window', bay: 2.1, floors: 4 }]]], [0]]);
  for (const i of [9, 5]) s.front(W(i), lowTop, slabs, [[.3], [-.3, windows(1)], [0]]);
  // The basement stands out into the garden: five shop windows between stone piers, before the roof terrace a slab of stone for every
  // window with green glass in the gaps. The terrace is drawn with the ground.
  const garden = W(11), base = partOf(garden, 0, garden.length, PODIUM), panel = [FLOOR - .95, FLOOR + .4], foot = -.62;
  const shops = [[.3, 3.45], [4, 7.4], [8.1, 11.6], [12.3, 15.25], [15.95, 19.25]];
  s.front(base, [FLOOR - .04, FLOOR - .04, DOWN], slabs, [...shops.flatMap(([a, b]) => [[a], [b, [[foot, slabs], [.72, { ...lobby, bay: .5 }]], -.22]]), [0]]);
  for (const end of [inward(garden, 0, 0, PODIUM), inward(garden, garden.length, PODIUM, 0)]) s.wall(end, DOWN, FLOOR - .04, slabs);
  s.box(base, [0, base.length], [-.16, -.1], [FLOOR - .1, FLOOR + .33], { color: '#3d8f74', style: 'pane', lid: { color: '#cfe3da' } });
  shops.forEach(([a, b], k) => s.box(base, [a - .28, (k < 4 ? b : base.length - .1) + .16], [-.04, .1], panel, { ...slabs, bay: .9, tall: .45, under: true, lid: { color: cap } }));
  // Pale shades over the five windows behind it.
  for (let k = 0, deep = (garden.length - 1) / 5; k < 5; k++) s.box(garden, [.5 + deep * k + .2, .5 + deep * (k + 1) - .2], [0, .62], [3.72, 3.82], { color: WHITE, under: true });
  // Terraces between the blocks and the glass.
  const terrace = [[.4, slabs], [4.2, { ...lobby, bay: 1.9 }], [LOW, { ...stone, style: 'lib_terrace', bays: 1, floors: 4 }], [HIGH, { ...lobby, bay: 2 }]];
  s.front(front, highTop, slabs, [[2.7, terrace], [-2.7, [[FLOOR, slabs], [FOOT, { ...lobby, bay: 2 }], [HIGH, { color: '#50625e' }]]], [0, terrace]]);
  for (const i of [7, 8]) s.front(W(i), highTop, slabs, [[0, terrace]]);
  // The tall slab along the stadium road: stone with narrow slits. The rear door lies a few steps above the garden.
  const slit = [[2.2, slabs], [HIGH - 1.4, { ...stone, style: 'hall_strip', bays: 1, floors: 5 }], [HIGH, slabs]], small = [[2.4, slabs], [HIGH - .6, { ...stone, style: 'lib_small', bays: 1, floors: 6 }], [HIGH, slabs]];
  s.front(W(0), highTop, slabs, [[1.6], [3, small], [6.6], [7.05, slit, -.2], [9.2, small], [12.4], [12.85, slit, -.2], [16.2], [17.4, small], [19.4], [19.85, slit, -.2], [25.2], [25.65, slit, -.2], [29.2], [30.6, small], [0]]);
  s.front(W(1), highTop, slabs, [[1.4], [2.8, small], [0]]);
  s.front(W(13), [...highTop, -.36], slabs, [[1.1], [-1.1, [[1.7, { ...lobby, bays: 2 }], [2.4, slabs], [HIGH - .6, { ...stone, style: 'lib_small', bays: 1, floors: 6 }], [HIGH, slabs]]], [0]]);
  // Above the roofs of the blocks the middle goes on for another floor.
  const left = -6.6, right = 25.7, upper = [[HIGH - .9, { ...lobby, bay: 2.6 }], [HIGH, slabs]];
  for (const [a, b] of [[at(left, -18.5), at(left, -1.7)], [at(left, -1.7), at(-3, -1.65)], [at(19.4, 0), at(right, 0)], [at(right, 0), at(right, -18.6)]]) s.front(wallFrom(a, b), [HIGH, HIGH + .55, LOW], slabs, [[.6], [-.6, upper], [0]]);
  s.roof([[ring[10], ring[11], ring[12], at(left, -18.5), at(left, -1.7), ring[9]]], LOW, { ...flat, rim: .55 });
  s.roof([[ring[5], ring[6], at(right, 0), at(right, -18.6), ring[3], ring[4]].reverse()], LOW, { ...flat, color: '#e2e1db', rim: .55 });
  s.roof([[ring[7], ring[8], ring[9], at(left, -1.7), at(left, -18.5), ring[0], ring[1], ring[2], at(right, 0), ring[6]]], HIGH, { ...flat, rim: .55 });
  s.box(garden, [6, 9.4], [-4, -1.4], [LOW, LOW + .9], stone); s.box(garden, [12, 16], [-3.6, -1.6], [LOW, LOW + .5], stone);
  s.box(W(3), [4, 7.4], [-2.9, -1.2], [LOW, LOW + .9], stone); s.coolers(W(3), [9, 16], [-2.4, -.8], LOW);

  // The bowed glass, its lighter upper floor, and the bright band that crowns it.
  const half = mid - 2.6, bow = 1.75, radius = (half * half + bow * bow) / (2 * bow), turn = Math.asin(half / radius), hub = .28 + bow - radius, sides = 12, crown = HIGH + .4;
  const curve = (y0, y1, grow, look) => s.post(front, mid, hub, [y0, y1], radius + grow, { sides, from: -turn, to: turn, lid: false, bays: 12, color: '#e9f1ec', ...look });
  const edge = grow => Array.from({ length: sides + 1 }, (_, k) => { const a = -turn + 2 * turn * k / sides; return [mid + Math.sin(a) * (radius + grow), hub + Math.cos(a) * (radius + grow)]; });
  const disc = (grow, y, look) => s.level([[...edge(grow).map(([u, v]) => at(u, v)), at(mid + half, -.1), at(mid - half, -.1)]], y, look);
  curve(FOOT, 14.85, 0, { style: 'lib_glass', floors: 5 });
  curve(14.85, 16.65, 0, { style: 'lib_light', floors: 1 });
  disc(0, FOOT, { up: false, color: '#d9d2c3', open: .6 });
  curve(16.65, crown, .3, { style: 'lib_cap', floors: 1 });
  curve(crown, crown + .3, .42, { color: '#eef1ec' });
  disc(.42, crown + .3, { color: '#e6e4dc' });
  disc(.3, 16.65, { up: false, color: '#d7e4dd', open: .7 });
  for (const [u, sign] of [[mid - half, -1], [mid + half, 1]]) s.wall(sign < 0 ? inward(front, u, -.05, .3) : inward(front, u, .3, -.05), FOOT, crown + .3, { color: '#d9ded8' });

  // Under the great roof: glass between stone piers.
  const pav = [mid - 8.2, mid + 8.2], pavilion = partOf(front, 0, front.length, -.7), glazed = bays => ({ ...stone, style: 'lib_glass', bays, floors: 1 });
  s.box(front, pav, [-21.4, -.9], [HIGH, PAV + .4], { ...slabs, lid: false });
  s.front(wallFrom(pavilion.at(pav[0]), pavilion.at(pav[1])), [PAV + .8, PAV + .8, HIGH], stone, [[.9], [4.1, glazed(2), -.12], [5.2], [11.2, glazed(3), -.12], [12.3], [15.5, glazed(2), -.12], [0]]);
  for (const u of [.45, 4.65, 11.75, 15.95]) s.box(front, [pav[0] + u - .45, pav[0] + u + .45], [-1, -.1], [HIGH, PAV + 1.45], { ...stone, lid: false });
  // The roof in two plates, the front one curved up over the glass.
  const side = inward(front, mid + 9.9, 4, -23), long = 4, w = v => long - v, y0 = PAV + .55, wide = [-19.8, 0];
  const rise = Array.from({ length: 9 }, (_, k) => { const v = 1.9 - k * 1.24, t = Math.max(0, (v + 8) / 9.9); return [w(v), y0 + 1.55 * t * t]; });
  const rear = Array.from({ length: 6 }, (_, k) => { const v = -8.5 - k * 2.75; return [w(v), y0 + .08 + .035 * (k - 1.4) * (k - 1.4)]; });
  const looks = { top: { color: '#e9eae8', style: 'roof' }, under: { color: '#e3e0d8', open: .85 }, rim: { color: '#f1f2ef' } };
  for (const line of [rise, rear]) s.plate(side, [...line].reverse(), .17, wide, looks);
  const well = rear[3];
  s.box(front, [mid - 3, mid + 1.6], [long - well[0] - 1.6, long - well[0] + 1.6], [well[1], well[1] + .42], { color: '#d5d8d6', lid: { color: '#5d6463' } });

  // Before it: the canopy of the doors on two masts.
  const [canopy] = LIBRARY_ROOF_PARTS.filter(({ id }) => id === 'library_entry_canopy');
  keep(s, batch => { for (const tier of ['BASE', 'NEAR', 'DETAIL']) fillJeongseokEntry(batch, tier); fillPhotoLibraryRoof(batch, canopy, 'BASE'); });
  s.level([block(front, [mid - 3.75, mid + 3.75], [.1, 2.15])], 4.56, { color: '#4a565c', style: 'solar' });
  for (const u of [mid - 1.9, mid + 1.9]) {
    s.box(front, [u - .09, u + .09], [.95, 1.13], [4.5, 6.1], { color: '#f0f1ee' });
    s.box(front, [u - .05, u + .05], [.1, 2.3], [4.62, 4.74], { color: '#f0f1ee' });
  }
}

/**
 * What stands on the hills before it: the retaining walls of the terrace, the two
 * flights beside the rounded wall, covered ways with green glass vaults, railings,
 * boulders in the bank. Heights count from the lawns of the canal.
 */
export function libraryFront(s, { vertices: ring }) {
  const L = LIBRARY_LINE, { floor, edge, north } = TERRACE, { x: ox, z: oz } = L.out, { x: ax, z: az } = L.along;
  const { put, line, ground, slab, rail } = hillWalls(s), blocks = { color: BLOCKS, style: 'slabs', bay: .85, tall: .34, open: .92 };

  // The two flights, steps of stone between stepped cheeks.
  for (const flight of FLIGHTS) {
    let above = 1;
    for (const [v0, v1, left] of [...TREADS, [FLIGHT.to, null, 0]]) {
      const level = part => u => flightFoot(u) + (floor - flightFoot(u)) * part, now = level(left), before = level(above), [a, b] = flightSides(flight, v0);
      s.face([put(a, v0, now(a)), put(b, v0, now(b)), put(b, v0, before(b)), put(a, v0, before(a))], [ox, 0, oz], { color: RISE, open: .84 });
      if (v1 !== null) { const [c, d] = flightSides(flight, v1); s.face([put(a, v0, now(a)), put(b, v0, now(b)), put(d, v1, now(d)), put(c, v1, now(c))], [0, 1, 0], { color: TREAD }); }
      above = left;
    }
    s.level([block(L, flight.top, [edge - .1, FLIGHT.from])], floor + .037, { color: COPING });
    [0, 1].forEach(end => {
      const parts = 5, out = end ? 1 : -1, place = (t, off) => { const v = FLIGHT.from + (FLIGHT.to + .1 - FLIGHT.from) * t; return [flightSides(flight, v)[end] + off * out, v]; }, tops = [];
      for (let k = 0; k < parts; k++) {
        const [t0, t1] = [k / parts, (k + 1) / parts], corners = [place(t0, 0), place(t1, 0), place(t1, .32), place(t0, .32)], y = flightLevel(...place(t0 + .02, 0)) + .2;
        s.body(corners.map(p => frontAt(...p)), Math.min(...corners.map(p => ground(...p))) - .3, y, { color: BLOCKS, style: 'slabs', bay: .8, tall: .3, open: .9, lid: { color: COPING, style: 'plain' } });
        tops.push([...place((t0 + t1) / 2, .16), y]);
      }
      const [u, v] = place(1, .16), y = flightFoot(u);
      s.box(L, [u - .24, u + .24], [v - .1, v + .36], [y - .4, y + .62], { color: BLOCKS, lid: { color: COPING } });
      rail([...tops, [u, v + .1, y + .62]].map(([a, b]) => [a, b]), (a, b) => (tops.find(top => top[0] === a && top[1] === b) ?? [0, 0, y + .62])[2]);
    });
  }

  // Retaining walls of large pale blocks with a white railing: beside the bed, rounded before the doors, and low along the promenade.
  const [[west], [, east]] = FLIGHTS.map(({ top }) => top), copes = (points, half = .17) => slab(points, half, u => pavingLevel(u) - .02, u => pavingLevel(u) + .12);
  s.wall(line([BED.north, edge + .04], [west - .3, edge + .04]), 0, floor, blocks);
  copes([[BED.north, edge - .11], [west, edge - .11]]); rail(spread([[BED.north, edge - .11], [west - .1, edge - .11]], 1.5), u => pavingLevel(u) + .12);
  const round = Array.from({ length: 13 }, (_, k) => { const u = LOOKOUT.middle + LOOKOUT.half * (k / 6 - 1); return [u, terraceEdge(u)]; });
  round.slice(1).forEach((p, k) => s.wall(line(round[k], p), .1, floor, { color: STONE, style: 'slabs', bay: .68, tall: .56 }));
  copes(round.map(([u, v]) => [u, v - .11])); rail(round.map(([u, v]) => [u, v - .11]), () => floor + .12);
  const low = line([east + .3, edge + .04], [north, edge + .04]), ends = [0, 66 - east - .3, low.length], tops = ends.map(u => pavingLevel(east + .3 + u));
  s.wall(partOf(low, 0, ends[1]), .7, floor, blocks);
  s.shape(low, [[ends[1], 1.6], [ends[2], 1.6], [ends[2], tops[2]], [ends[1], tops[1]]], { color: BLOCKS, style: 'slabs', bay: .85, tall: .34 });
  s.wall(line([north, edge + .04], [north, edge - .28]), 1.6, tops[2] + .12, { color: BLOCKS });
  copes([[east, edge - .11], [66, edge - .11], [north, edge - .11]]); rail(spread([[east + .1, edge - .11], [66, edge - .11], [north, edge - .11]], 1.6), u => pavingLevel(u) + .12);

  // The beds at the south-western end behind walls of raw concrete: the upper one slopes from the terrace, the others lie lower.
  const foot = (u, v) => ground(u, v) - .35, raw = { color: CONCRETE, style: 'slabs', bay: 1.1, tall: .36, open: .94 }, upper = (u, v) => bedLevel(BED.step, v) + .1, low1 = () => BED.low + .1;
  slab(spread([[BED.north, edge + .1], [BED.north, BED.edge], [BED.step, BED.edge]], 1.6), .1, foot, upper, raw);
  slab([[BED.step, BED.edge], [BED.step, edge], [BED.step, WAY.to]], .12, foot, upper, raw); slab([[BED.step, WAY.to + .06], [TERRACE.south, WAY.to + .06], [TERRACE.south, edge]], .09, foot, () => floor + .16, raw);
  slab([[BED.step, BED.edge], [BED.south, BED.edge], [BED.south, BED.inner], [BED.middle, BED.inner], [BED.middle, WAY.to + .06], [BED.step, WAY.to + .06]], .12, foot, low1, raw);
  rail(spread([[BED.north, BED.edge], [BED.step, BED.edge]], 1.4), upper, .4); rail(spread([[BED.step + .1, BED.edge], [BED.south, BED.edge], [BED.south, BED.inner + .1]], 1.4), low1, .4);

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
  slab([[-18.9, WAY.from - .08], [-17.4, WAY.from - .08]], .09, foot, () => 1, { color: SMOOTH });
  for (const v of [WAY.from, WAY.to]) slab(WAY.drops.filter(([u]) => u <= -17.6).map(([u]) => [u, v]), .06, foot, u => pavingLevel(u) + .03, { color: COPING });

  // Where the promenade stands above the garden, and the ramp that comes up beside the house under a roof of dark glass.
  const [r0, r1] = RAMP.sides, side = v => rampLevel(r1, v), run = [-16, -13, -10, -7, -4, -1, .2];
  slab([[41.5, .28], [50.6, .28]], .08, foot, u => pavingLevel(u) + .1); rail(spread([[41.5, .28], [50.4, .28]], 1.5), u => pavingLevel(u) + .1, .42);
  for (const u of [r0, r1]) slab(run.map(v => [u, v]), .05, foot, (_, v) => side(v) + .06, { color: BLOCKS });
  for (const u of [r0 + .02, r1]) rail(spread([[u, -14.2], [u, -.7]], 1.5), (_, v) => side(v) + .05);
  s.box(L, [r0 - .1, r1 + .15], [-15.7, -.35], [4.92, 5.06], { color: WHITE, under: true, lid: { color: '#46525a', style: 'solar' } });
  for (let v = -15.4; v < -.3; v += 2.46) s.box(L, [r1 - .01, r1 + .09], [v - .05, v + .05], [ground(r1, v) - .2, 4.92], { color: WHITE });

  // The covered ways: posts in pairs, a pale beam, green glass over it and a slanting pane towards the road.
  const { front, back, rows, beam: [b0, b1], rise } = COLONNADE;
  for (const row of rows) {
    const span = [row[0] - .45, row.at(-1) + .45], [u0, u1] = span, y = floor + b0;
    s.box(L, span, [back - .25, front + .25], [y, floor + b1], { color: '#efece3', under: true, lid: false });
    s.vault(L, span, [back - .25, front + .25], floor + b1, rise, { color: '#90b8aa', end: '#dfe8e2', segments: 6 });
    for (const [sign, look] of [[1, { color: '#dcebe5' }], [-1, { color: '#cfdcd6', open: .75 }]]) s.face([put(u0, front + .25, y + .2), put(u1, front + .25, y + .2), put(u1, front + .95, y - .24), put(u0, front + .95, y - .24)], [ox * .53 * sign, .85 * sign, oz * .53 * sign], look);
    for (const u of row) for (const v of [front, back]) s.box(L, [u - .15, u + .15], [v - .15, v + .15], [floor - .1, y], { color: '#ece8dd', lid: false });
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
  bank(-12.4, FLIGHTS[0].foot[0] - .9, [[.45, .74, .42], [1.05, .8, .36]]);
  bank(FLIGHTS[1].foot[1] + .9, 73.6, [[.42, .82, .4], [.98, 1.5, .34]]);

  // On the promenade: shelters for bicycles with glass roofs, and a round bench where it meets the road.
  for (const [u0, u1] of [[51.1, 57.4], [61.7, 65], [66.4, 72.4]]) {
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
