import { wallFrom } from './building-shapes.js';
import { COPING, hillWalls } from './hill-walls.js';
import { frontAt, LIBRARY_LINE } from './library-front.js';
import { BENCH_HIGH, BENCHES, BOWL, DROPS, FRAME, LOW_BED, lowBedWalls, PLINTH, ringPieces, RINGS, SMALL_LOT, STELE } from './library-garden.js';

// What stands in the garden south of 정석학술정보관. Heights count from the lawns of
// the canal, places are in the frame of the library's front.

const GRANITE = '#b9bcb8', PALE = '#f1f0ec', RAW = '#bdb3a3', RED = '#b8544a';

/**
 * Polished steel: every ring of a drop shows another part of what is around it. Its lower half mirrors the pale plinth, a dark line
 * runs where the ground ends, and the shoulder above it is grey with one bright side. The long stem is silver with a breath of
 * brown: streaks of trees and houses, light and dark beside each other. [part of the height, part of the radius, colours of the
 * band that ends there, side by side]
 */
const STEM = ['#7d7461', '#91887a', '#cfd1ce', '#6f6755', '#857c68', '#a8a294', '#dfe3e2', '#776e5c'];
const STEEL = [[0, .04], [.006, .4, ['#85837d']], [.02, .69, ['#a3a19b']], [.042, .91, ['#c4c3bd', '#b3b2ac']], [.065, 1, ['#dddcd6', '#cbcac4']], [.074, .99, ['#4a4642']], [.098, .88, ['#76736e', '#66635f', '#8f8d88', '#a9a8a3', '#7f7c76']], [.127, .67, ['#94928d', '#7b7873', '#c9c9c5', '#e9e9e6', '#8b8882']], [.152, .45, ['#a5a39e', '#84817b', '#dcdcd9', '#c6c6c2', '#928f89']],
  [.175, .34, ['#b9bab6', '#8d8a80']], [.4, .27, STEM], [.62, .21, STEM], [.83, .125, STEM], [1, .03, STEM]];

export function libraryGarden(s) {
  const L = LIBRARY_LINE, { along, out } = L, { put, ground } = hillWalls(s), points = ring => ring.map(p => frontAt(...p));

  // The plinth, and the drops on it. They lean the way the wind would blow them, out to the road.
  const { top, ring } = PLINTH, { at: places, high, lean, radius } = DROPS;
  s.body(points(ring), 0, top, { color: '#d3d1c9', open: .9, lid: { color: PALE } });
  const sides = 8, turns = Array.from({ length: sides + 1 }, (_, k) => { const a = (k + .5) * 2 * Math.PI / sides; return [Math.cos(a), Math.sin(a)]; });
  for (const [u, v] of places) for (let j = 1; j < STEEL.length; j++) {
    const [[t0, r0], [t1, r1, colors]] = [STEEL[j - 1], STEEL[j]], slope = (r0 - r1) * radius / ((t1 - t0) * high), long = Math.hypot(1, slope);
    const place = ([a, b], t, r) => put(u + a * r * radius, v + b * r * radius + lean * high * t, top + high * t), normal = ([a, b]) => [(along.x * a + out.x * b) / long, slope / long, (along.z * a + out.z * b) / long];
    for (let k = 1; k <= sides; k++) { const [p, q] = [turns[k - 1], turns[k]]; s.face([place(p, t0, r0), place(q, t0, r0), place(q, t1, r1), place(p, t1, r1)], [normal(p), normal(q), normal(q), normal(p)], { color: colors[k % colors.length], open: j < 3 ? .8 : 1 }); }
  }
  s.post(L, ...BOWL.at, [top, top + BOWL.high], BOWL.radius, { sides: 8, color: '#a9b3b8', lid: '#dfe3e2' });

  // Low walls in two rings.
  const facing = ([a, b]) => { const long = Math.hypot(a, b); return [(along.x * a + out.x * b) / long, 0, (along.z * a + out.z * b) / long]; };
  for (const arc of RINGS) for (const one of arc.arcs) {
    const pieces = ringPieces(arc, one), [mu, mv] = arc.middle;
    pieces.forEach((piece, k) => {
      const [a, b, c, d] = piece, tops = piece.map(p => ground(...p) + arc.high), away = [(a[0] + b[0]) / 2 - mu, (a[1] + b[1]) / 2 - mv], ahead = [b[0] - a[0], b[1] - a[1]];
      const side = (i, j, n) => s.face([put(...piece[i], tops[i] - .4), put(...piece[j], tops[j] - .4), put(...piece[j], tops[j]), put(...piece[i], tops[i])], facing(n), { color: '#a4a8a5' });
      side(0, 1, away); side(2, 3, away.map(n => -n));
      if (!k) side(3, 0, ahead.map(n => -n));
      if (k === pieces.length - 1) side(1, 2, ahead);
      s.face([a, b, c, d].map((p, i) => put(...p, tops[i])), [0, 1, 0], { color: GRANITE });
    });
  }

  // The square court: a low stone frame, five long benches, a stele with a slanted plate.
  const floor = ring => Math.max(...ring.map(p => ground(...p))), [outer, inner] = [FRAME.outer, FRAME.inner].map(points), y0 = floor(FRAME.outer), y1 = y0 + FRAME.high;
  s.around(outer, y0 - .3, y1, { color: '#a4a8a5' }); s.around(inner, y0 - .3, y1, { color: '#a4a8a5' }, { hole: true }); s.strip(outer, inner, y1, y1, () => [0, 1, 0], { color: GRANITE });
  for (const bench of BENCHES) { const y = floor(bench); s.body(points(bench), y - .3, y + BENCH_HIGH, { color: '#9fa5a4', lid: { color: '#c4c8c5' } }); }
  { const { at: [u, v], half, high: tall } = STELE, y = ground(u, v); s.box(L, [u - half, u + half], [v - half * .8, v + half * .8], [y - .1, y + tall], { color: '#8f979b', lid: false }); s.face([put(u - half, v - half * .8, y + tall - .02), put(u - half, v + half * .8, y + tall - .02), put(u + half, v + half * .8, y + tall + .16), put(u + half, v - half * .8, y + tall + .16)], [-along.x * .49, .87, -along.z * .49], { color: '#4a86bd' }); }

  // Beside the stepped way: a low bed with a tree in it, and bollards around the small lot.
  const soil = floor(LOW_BED.ring) + LOW_BED.high;
  for (const wall of lowBedWalls()) s.body(points(wall), soil - .8, soil, { color: RAW, open: .95, lid: { color: COPING } });
  s.level([points(LOW_BED.ring)], soil - .1, { color: '#8a7b55', open: .85 });
  for (let k = 0; k < 4; k++) { const [a, b] = SMALL_LOT.slice(2), u = a[0] + (b[0] - a[0]) * (k + .5) / 4, v = a[1] + (b[1] - a[1]) * (k + .5) / 4 - .3, y = ground(u, v); s.post(L, u, v, [y - .1, y + .4], .055, { sides: 6, color: '#dfe1df' }); }

  // Red picnic tables under the row of cherry trees, and a boulder with an inscription near the road.
  for (const [u, v, a] of [[-19.6, -13, .1], [-19.5, -11.2, -.05], [-19.4, -8.5, -.12], [-18.5, -5.2, .2]]) {
    const y = ground(u, v), c = Math.cos(a), d = Math.sin(a), wall = wallFrom(frontAt(u, v), frontAt(u + d, v + c));
    s.box(wall, [-.45, .45], [-.2, .2], [y + .34, y + .38], { color: RED, under: true });
    for (const side of [-1, 1]) s.box(wall, [-.45, .45], [side * .38 - .07, side * .38 + .07], [y + .19, y + .22], { color: RED, under: true });
    for (const end of [-.32, .32]) s.box(wall, [end - .03, end + .03], [-.4, .4], [y - .05, y + .19], { color: '#7d4a42', lid: false });
  }
  s.rock(frontAt(-20.1, -1.05), ground(-20.1, -1.05) + .1, .5, '#a9a598', 5.2);
}
