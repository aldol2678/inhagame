import { block, wallFrom } from './building-shapes.js';
import { hillWalls } from './hill-walls.js';
import { BENCH, BENCHES, COURT, DECK, FIGURE, FLAGPOLE, FLOOR, LOWER, PARAPET, PARAPET_TOP, ROOFS, ROUND_BED, TECH_LINE, TUB, TUBS } from './tech-square.js';
import { fir } from './houses-east.js';

// What stands on the square before 하이테크센터 and on the court below it: the wall that
// carries the slabs, with the windows and doors of the lower floor under its parapet, tubs
// with small firs, benches, a flagpole, and the roofs of the court. Heights count from the
// lawns of the canal, places are those of tech-square.js, all read from one photograph.

const PALE = '#ece7dd', WALL = '#dcd5c9', BROWN = '#96573f', POST = '#7d4f3b', PANEL = '#4b515b', FIR = '#5d8646';

export function techTerrace(s) {
  const L = TECH_LINE, { slab } = hillWalls(s, L), under = FLOOR - .42, foot = COURT - .3, band = { color: PALE };
  const [west, corner, east, end] = [PARAPET.slice(0, 3), PARAPET[2], PARAPET[3], PARAPET.slice(3)];
  slab(west, .17, () => foot, () => PARAPET_TOP, band); slab(end, .17, () => LOWER - .3, () => PARAPET_TOP, band);
  slab([corner, east], .17, () => under, () => PARAPET_TOP, band); slab(DECK.slice(6, 9), .1, () => foot, () => FLOOR + .04, band);   // a kerb where the slabs end in the west
  // Under it the lower floor: a row of small windows, and glass doors where the path arrives.
  const wall = wallFrom(L.at(...corner), L.at(...east)), doors = [11.35, 13.45], deep = -1.1;
  s.front(wall, [under, under, foot], { color: WALL }, [[1.2], [10.6, [[5.72, {}], [6.5, { style: 'tech_low', bays: 9, floors: 1 }]]], [doors[0]], [doors[1], [[under, { color: '#e7e3da', style: 'tech_strip', bays: 3, floors: 1 }]], deep], [0]]);
  s.level([block(wall, doors, [deep, 0])], under, { up: false, color: '#c9c3b7', open: .6 }); s.level([block(wall, [0, wall.length], [0, .17])], under, { up: false, color: '#d8d2c6', open: .8 });

  for (const [u, v] of TUBS) { s.box(L, [u - TUB[0], u + TUB[0]], [v - TUB[1], v + TUB[1]], [FLOOR + .03, FLOOR + .34], { color: BROWN, lid: { color: '#6d5a44' } }); fir(s, L.at(u, v), FLOOR + .32, .3, .62, FIR); }
  for (const [u, v] of BENCHES) bench(s, L, [u - BENCH[0], u + BENCH[0]], [v - BENCH[1], v + BENCH[1]], FLOOR + .03);
  s.post(L, FLAGPOLE.u, FLAGPOLE.v, [FLOOR, FLOOR + FLAGPOLE.high], .055, { color: '#f3f3ee', sides: 6 });
  // A white figure of stone on its block; what it shows is too small to tell.
  s.box(L, [FIGURE.u - .28, FIGURE.u + .28], [FIGURE.v - .24, FIGURE.v + .24], [FLOOR, FLOOR + .34], { color: '#d9d6cd' });
  s.post(L, FIGURE.u, FIGURE.v, [FLOOR + .34, FLOOR + .84], .17, { color: '#f4f2ec', sides: 7 }); s.rock(L.at(FIGURE.u, FIGURE.v), FLOOR + .92, .17, '#f4f2ec', 5);

  // The court: dark panels on brown posts over benches; three roofs are flat, two are arched.
  for (const { us: [u0, u1], vs: [v0, v1], arched } of ROOFS) {
    const top = COURT + 1.66, many = Math.max(2, Math.round((u1 - u0) / 2.1) + 1), at = k => u0 + .12 + (u1 - u0 - .24) * k / (many - 1);
    for (let k = 0; k < many; k++) for (const v of [v0 + .1, v1 - .14]) s.box(L, [at(k) - .05, at(k) + .05], [v - .05, v + .05], [COURT - .1, top], { color: POST, lid: false });
    if (arched) s.vault(L, [u0 - .1, u1 + .1], [v0 - .1, v1 + .1], top, .3, { color: PANEL, end: POST, style: 'seam', segments: 6 });
    else s.box(L, [u0, u1], [v0, v1], [top, top + .09], { color: POST, under: true, lid: { color: PANEL, style: 'slabs', cells: [[0, 0], [many * 3, 0], [many * 3, 2], [0, 2]], size: [(u1 - u0) / many / 3, (v1 - v0) / 2] } });
    for (let k = 1; k < many; k++) bench(s, L, [at(k - 1) + .22, at(k) - .22], [v0 + .3, v0 + .78], COURT);
  }
  s.post(L, ROUND_BED.u, ROUND_BED.v, [COURT - .1, COURT + .26], ROUND_BED.radius, { color: BROWN, sides: 10, lid: true }); fir(s, L.at(ROUND_BED.u, ROUND_BED.v), COURT + .24, .55, 1.4, '#7a9a4c');
}

/** A seat on two feet, with a back on its far side. */
function bench(s, wall, [u0, u1], [v0, v1], y) {
  const wood = { color: BROWN };
  s.box(wall, [u0, u1], [v0, v1 - .06], [y + .2, y + .26], { ...wood, under: true });
  for (const u of [u0 + .1, u1 - .1]) s.box(wall, [u - .03, u + .03], [v0 + .04, v1 - .1], [y - .02, y + .2], { color: '#57504a', lid: false });
  s.box(wall, [u0, u1], [v0, v0 + .05], [y + .3, y + .5], wood);
}
