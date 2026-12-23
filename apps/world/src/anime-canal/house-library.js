import { LIBRARY_ROOF_PARTS } from '../basic-campus.js';
import { fillJeongseokEntry } from '../jeongseok-entry-geometry.js';
import { fillPhotoLibraryRoof } from '../photo-hall-library-geometry.js';
import { besides, block, inward, partOf, wallFrom } from './building-shapes.js';
import { keep, wallsBy } from './house-kit.js';
import {
  BED, bedLevel, BENCH, COLONNADE, FLIGHT, flightFoot, flightLevel, FLIGHTS, flightSides, frontAt, frontGround, LIBRARY_LINE, LOOKOUT, PARAPET, pavingLevel, PODIUM, RAMP, rampLevel, SHRUBS, stripEdge,
  TERRACE, terraceEdge, TREADS, WAY
} from './library-front.js';

// 정석학술정보관 and the terrace it stands on.

const STONE = '#eceae6', BLOCKS = '#dcd6c9', COPING = '#efece4', WHITE = '#f4f4ef', TREAD = '#ece8de', RISE = '#d2ccbf';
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
  // The basement stands out into the garden, with doors to it and a terrace on top.
  const garden = W(11);
  s.box(garden, [0, garden.length], [0, PODIUM], [DOWN, FLOOR], { ...stone, lid: { color: '#d9d4c7' }, walls: ({ index }) => index === 2 ? null : index ? slabs : [[-.6, slabs], [1.15, { ...lobby, bays: 5 }], [FLOOR, slabs]] });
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
  s.roof([[ring[5], at(right, 0), at(right, -18.6), ring[3], ring[4]].reverse()], LOW, { ...flat, color: '#e2e1db', rim: .55 });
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

/** Points on a line of [u, v] places, no farther than `gap` apart. */
const spread = (line, gap) => line.flatMap((p, i) => {
  if (!i) return [p];
  const from = line[i - 1], parts = Math.max(1, Math.round(Math.hypot(p[0] - from[0], p[1] - from[1]) / gap));
  return Array.from({ length: parts }, (_, k) => [0, 1].map(n => from[n] + (p[n] - from[n]) * (k + 1) / parts));
});

/**
 * What stands on the hills before it: the retaining walls of the terrace, the two
 * flights beside the rounded wall, covered ways with green glass vaults, railings,
 * boulders in the bank. Heights count from the lawns of the canal.
 */
export function libraryFront(s, { vertices: ring }) {
  const L = LIBRARY_LINE, { floor, edge, north } = TERRACE, { x: ox, z: oz } = L.out, { x: ax, z: az } = L.along;
  const put = (u, v, y) => { const p = frontAt(u, v); return [p.x, y, p.z]; }, line = (p, q) => wallFrom(frontAt(...p), frontAt(...q));
  const ground = (u, v) => { const { x, z } = frontAt(u, v); return frontGround(x, z); }, blocks = { color: BLOCKS, style: 'slabs', bay: .85, tall: .34, open: .92 };

  /** An upright slab along [u, v] places; its foot and its top follow two functions. */
  const slab = (points, half, low, high, look = { color: COPING }) => {
    const [left, right] = besides(points, half), last = points.length - 1;
    for (let i = 1; i <= last; i++) {
      const [a, b] = [points[i - 1], points[i]], y0 = Math.min(low(...a), low(...b)), y = [high(...a), high(...b)], du = b[0] - a[0], dv = b[1] - a[1], long = Math.hypot(du, dv);
      for (const [side, sign] of [[left, 1], [right, -1]]) { const n = [-dv / long * sign, du / long * sign]; s.face([put(...side[i - 1], y0), put(...side[i], y0), put(...side[i], y[1]), put(...side[i - 1], y[0])], [ax * n[0] + ox * n[1], 0, az * n[0] + oz * n[1]], look); }
      s.face([put(...left[i - 1], y[0]), put(...left[i], y[1]), put(...right[i], y[1]), put(...right[i - 1], y[0])], [0, 1, 0], look);
    }
    for (const [i, k] of [[0, 1], [last, last - 1]]) { const du = points[i][0] - points[k][0], dv = points[i][1] - points[k][1], long = Math.hypot(du, dv), y0 = low(...points[i]); s.face([put(...left[i], y0), put(...right[i], y0), put(...right[i], high(...points[i])), put(...left[i], high(...points[i]))], [(ax * du + ox * dv) / long, 0, (az * du + oz * dv) / long], look); }
  };
  /** A white railing: a post at every [u, v], a bar on top and one below it; `foot` tells what it stands on. */
  const rail = (points, foot, high = .44) => points.forEach((p, i) => {
    const next = points[i + 1], wall = line(p, next ?? [2 * p[0] - points[i - 1][0], 2 * p[1] - points[i - 1][1]]), y = foot(...p);
    s.box(wall, [-.025, .025], [-.025, .025], [y - .04, y + high], { color: WHITE });
    if (!next) return;
    const rise = foot(...next) - y, a = wall.at(0), b = wall.at(wall.length);
    for (const [low, top] of [[high - .02, high + .035], [high * .45, high * .45 + .04]]) {
      for (const side of [1, -1]) s.face([[a.x, y + low, a.z], [b.x, y + rise + low, b.z], [b.x, y + rise + top, b.z], [a.x, y + top, a.z]], [wall.out.x * side, 0, wall.out.z * side], { color: WHITE });
      const [c, d, e, f] = [wall.at(0, .03), wall.at(wall.length, .03), wall.at(wall.length, -.03), wall.at(0, -.03)];
      s.face([[c.x, y + top, c.z], [d.x, y + rise + top, d.z], [e.x, y + rise + top, e.z], [f.x, y + top, f.z]], [0, 1, 0], { color: WHITE });
    }
  });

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

  // The bed at the south-western end with its lower wall, and the parapet towards the garden.
  const bed = (u, v) => bedLevel(Math.max(edge, v)) + .1, foot = (u, v) => ground(u, v) - .35;
  s.wall(line([BED.south, BED.edge + .04], [BED.north, BED.edge + .04]), -.1, bed(0, BED.edge) - .02, blocks);
  const around = [[BED.north, edge + .1], [BED.north, BED.edge], [BED.south, BED.edge], [BED.south, WAY.to]];
  slab(spread(around, 1.4), .1, foot, bed);
  rail(spread([[BED.north, BED.edge], [BED.south, BED.edge], [BED.south, WAY.to + .1]], 1.4), bed, .4);
  const stations = WAY.drops.map(([u]) => u).filter(u => u > -17 && u < TERRACE.south);
  slab([[-17, 1.2], ...stations.map(u => [u, 1.2]), [TERRACE.south, 1.2], ...PARAPET.slice(1)], .1, foot, u => pavingLevel(u) + .46, { color: '#efece3' });
  slab([[-17, WAY.to], ...stations.map(u => [u, WAY.to]), [BED.south, WAY.to]], .1, foot, u => pavingLevel(u) + .1);
  rail(spread([[-17, WAY.to], [BED.south, WAY.to]], 1.3), u => pavingLevel(u) + .1, .4);
  for (const v of [WAY.from, WAY.to]) slab(WAY.drops.filter(([u]) => u <= -17).map(([u]) => [u, v]), .1, foot, u => pavingLevel(u) + .05);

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
  for (const [u0, u1] of [[43.8, 49.2], [51.2, 57], [62.4, 68.2]]) {
    const y = u => pavingLevel(u), roof = (u, v, up) => put(u, v, y(u) + 1.28 + (v - .5) * .14 + up);
    for (const [up, normal, look] of [[.05, [0, 1, 0], { color: '#5d8f88' }], [0, [0, -1, 0], { color: '#8fb3ab', open: .7 }]]) s.face([roof(u0, .42, up), roof(u1, .42, up), roof(u1, 1.8, up), roof(u0, 1.8, up)], normal, look);
    for (const [v, sign] of [[1.8, 1], [.42, -1]]) s.face([roof(u0, v, -.03), roof(u1, v, -.03), roof(u1, v, .07), roof(u0, v, .07)], [ox * sign, 0, oz * sign], { color: '#4c565a' });
    for (let k = 0, n = 3; k <= n; k++) { const u = u0 + .15 + (u1 - u0 - .3) * k / n; s.box(L, [u - .04, u + .04], [.62, .7], [y(u) - .05, y(u) + 1.31], { color: '#59646a', lid: false }); }
  }
  const { u, v, radius, high } = BENCH, y = ground(u, v), disc = r => Array.from({ length: 12 }, (_, k) => frontAt(u + Math.cos(k * Math.PI / 6) * r, v + Math.sin(k * Math.PI / 6) * r));
  s.post(L, u, v, [y - .3, y + high - .03], radius, { sides: 12, color: '#d9d2c4', lid: '#6a5746' });
  s.strip(disc(radius + .03), disc(radius * .66), y + high, y + high, () => [0, 1, 0], { color: COPING });

  // The steps of the rear door, and a railing on the terrace of the basement.
  const rear = wallsBy(ring)(13), wide = [.55, rear.length - .55], yard = .55;
  for (let k = 0; k < 3; k++) s.box(rear, wide, [0, 1.1 + .4 * k], [yard - .4, yard + .3 - .1 * k], { color: k ? TREAD : COPING, open: .95 });
  for (const at of [[0, .55], [rear.length - .55, rear.length]]) s.box(rear, at, [0, 2.3], [yard - .4, yard + .34], { color: BLOCKS, lid: { color: COPING } });
  const garden = wallsBy(ring)(11), rim = garden.length, corner = p => { const q = garden.at(...p), dx = q.x - ring[11].x, dz = q.z - ring[11].z; return [dx * ax + dz * az, dx * ox + dz * oz]; };
  rail(spread([[.06, .1], [.06, PODIUM - .08], [rim - .06, PODIUM - .08]].map(corner), 1.7), () => floor);
}
