import { fillFivePhotoEntry, NORTH_PHOTO_COLORS } from '../north-campus-photo-geometry.js';
import { fillWalkwayEntrance, fillWalkwayProps } from '../north-walkway-geometry.js';
import { arc, block, inward, joined, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { FOOT, keep, LIME, METAL, MINT, PALE, RIM, wallsBy, WHITE } from './house-kit.js';

// 2호관, 4호관, 5호관 and 60주년기념관.

/** 2호관 남관: fins and white slabs to the south-west, a white grid under a mint roof towards the pond. */
export function hall2South(s, { rings: [ring] }) {
  const H = 11, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  const street = joined(W(3), W(4)), west = joined(W(0), W(2)), pond = joined(W(5), W(6));
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);

  // The street front: strip, fins, middle slab, fins, slab.
  const slots = { style: 'two_slot', floors: 4 }, stone = { color: '#e4dfd2' };
  const fins = [[2.5, { ...stone, style: 'two_base', bay: 3.7 }], [2.8, stone], [10.6, { color: '#6d6a61', style: 'two_fins', bay: 1.86, floors: 3, top: 10.6, eave: .3 }]];
  s.front(street, tops, white, [[1.5], [2.6, slots], [4.1], [22.3, fins, -.3], [34, null], [49.9, fins, -.3], [54.4], [55.5, slots], [0]]);
  for (const range of [[4.1, 22.3], [34, 49.9]]) s.box(street, range, [-.3, .06], [10.6, tops[1]], { color: '#a7a398', lid: white, under: true });
  // The middle: two blank slabs, between them a white one with paired openings, behind it a barrel roof and the lift tower.
  s.box(street, [22.3, 34], [-1.6, .1], [0, 13.6], { color: '#eaecec', style: 'slabs', bay: 1.6, tall: 1.1 });
  const pair = { style: 'two_slab', bays: 2 };
  s.front(partOf(street, 25.4, 31, .1), [14.8, 14.8], white, [[0, [[2.6, { style: 'two_door', bays: 2 }], [3.1, {}], [5.4, { style: 'two_slab', bays: 1 }], [8.2, pair], [11, pair], [13, pair], [14.4, pair]], .2]]);
  s.box(street, [25.4, 31], [-1.6, .1], [13.6, 14.8], white);
  s.box(street, [25.4, 31], [.3, 1.5], [2.7, 2.95], { ...white, under: true });
  s.box(street, [23.6, 32.8], [-7.6, -1.6], [H, 13], { ...white, style: 'two_slot', bay: 2.3 });
  s.vault(inward(street, 24.2, -1.6, -7.6), [0, 6], [0, 8], 13, 1.5, { color: '#a9b0c4', end: '#c9cdd4' });
  s.box(street, [24, 32.4], [-11.6, -7.6], [H, 16.2], { color: '#e2e4e5' });

  // Towards 60주년.
  s.front(west, tops, white, [[1], [3.1, { style: 'two_slot', bays: 2, floors: 4 }], [5.3], [9.4, { style: 'two_tall', bays: 2, floors: 4 }], [0]]);
  s.number(west, 14.6, 9.5, 1.15, 2);
  s.box(west, [3.9, 7.6], [0, 1.5], [2.5, 2.75], { ...white, under: true });

  // Towards the pond: the end of the street wing, then the white grid with its entrance canopy.
  const grid = { style: 'two_grid', bay: 1.86, floors: 4 };
  s.front(pond, tops, white, [[4], [6.7, { style: 'two_tall', bays: 2, floors: 4 }], [9.1], [10, slots], [10.5], [27.4, grid], [32.7, [[2.7, { style: 'two_door', bays: 3 }], [H, { ...grid, floors: 3 }]]], [0, grid]]);
  s.box(pond, [26.2, 31.6], [.02, 2.6], [2.75, 3.05], { ...white, under: true });
  s.around(ring, 0, H, ({ index }) => index === 7 ? white : null);

  // The inner side: red-brown bands behind the wing, white walls behind the street front.
  const brown = { ...white, style: 'two_brown', bay: 2.4, floors: 4 }, plain = { ...white, style: 'two_north', bay: 3, floors: 4 };
  s.around(ring, 0, H, ({ index }) => index === 10 || index === 11 || index === 12 ? brown : index >= 13 ? plain : null);
  s.around(ring, H, tops[1], ({ index }) => index >= 10 || index === 7 ? white : null);

  // Roofs: white over the street wing, mint over the grid, a block of its own at the far end.
  const inner = ring[13], far = W(10).at(5.3), a = [...ring.slice(0, 6), pond.at(10.5), inner, ...ring.slice(14)];
  s.roof([a], H, { color: PALE });
  s.roof([[pond.at(10.5), ring[6], ring[7], ring[8], far, ring[11], ring[12], inner]], H, { color: MINT, rim: RIM });
  const block = [ring[8], ring[9], ring[10], far], small = { ...white, style: 'two_slot', bays: 2, floors: 5 };
  s.around(block, 0, 13.4, wall => wall.index < 2 ? small : null);
  s.around(block, 0, 13.85, wall => wall.index < 2 ? [[0.01, white], [13.4, small], [13.85, white]] : null);
  s.around(block, H, 13.85, wall => wall.index > 1 ? white : null);
  s.roof([block], 13.4, { color: PALE });
  s.number(wallsOf(block)[0], 3.9, 11.9, 1, 2);
  s.box(pond, [28.1, 33.9], [-6.2, -.1], [H, 13.7], { ...white, style: 'slabs', bay: 1.4, tall: .9, lid: { color: LIME, style: 'roof' } });
  for (const u of [13.5, 18.5, 23.5, 38, 45, 52]) s.box(pond, [u, u + 1.6], [-8.6, -7.6], [H, H + .55], { color: '#d8d6cf' });
  // On the white roofs: a glass gable on either wing and air conditioners.
  for (const u of [8, 40]) s.gable(street, [u, u + 5.2], [-6.2, -3], H + .1, 1.5, { color: '#dfe9e8', end: '#a9cbc4', style: 'skylight', over: 0 });
  s.coolers(street, [44, 49], [-8.6, -6], H); s.coolers(street, [13, 19.5], [-9.4, -7.4], H);
}

/** 2호관 북관: five rows of green windows under pale barrel roofs. */
export function hall2North(s, { rings: [ring] }) {
  const H = 11, top = H + .3, W = wallsBy(ring), white = { color: WHITE }, rows = { ...white, style: 'two_north', bay: 2.7, floors: 5 };
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  s.around(ring, 0, top, ({ index }) => index === 7 ? [[H, { ...white, style: 'two_slot', bays: 3, floors: 5 }], [top, white]] : [[H, rows], [top, white]]);
  s.roof([ring], H + .05, { color: '#dfe3e4', rim: .25 });
  // Two barrels over the front part, two over the long part, and a plain block at the pond's end.
  const front = W(4), long = W(6), metal = { color: METAL, end: '#eef0ee', segments: 12 };
  s.vault(front, [.3, front.length - .3], [-6.6, -.3], H + .3, 1.5, metal);
  s.vault(front, [.3, front.length - .3], [-13, -6.9], H + .3, 1.5, metal);
  s.vault(long, [.2, long.length - 6], [-4.6, -.2], H + .3, 1.1, metal);
  s.vault(long, [.2, long.length - 3.6], [-9.8, -4.9], H + .3, 1.6, metal);
  s.box(long, [long.length - 3.6, long.length], [-10, 0], [H, 13.4], { ...white, style: 'two_slot', bay: 3.2, lid: { color: PALE, style: 'roof' } });
  // The green glass canopy along the car park.
  s.box(long, [0, 9.5], [.02, 1.9], [2.6, 2.75], { color: '#6fae9d', style: 'pane', under: true });
}

/** 4호관: ground floor behind bars, a white band, an overhanging dark row of windows and a low metal roof. */
export function hall4(s, { rings: [ring] }) {
  const W = wallsBy(ring), white = { color: '#eceeed' }, yard = joined(W(5), W(6)), court = joined(W(1), W(2)), back = joined(W(3), W(4)), front = W(0);
  s.plinth([ring], FOOT);
  s.core(ring, 7.6);
  const low = [[.35, white], [2.6, { ...white, style: 'four_bars', bay: 2.3 }], [3.5, white], [5.1, { ...white, style: 'four', bay: 2.3 }], [5.35, white]];
  for (const wall of [yard, back, court, front]) {
    s.rows(wall, 0, low);
    s.wall(partOf(wall, 0, wall.length, .35), 5.35, 7.3, { color: '#c9c8bf', style: 'four_dark', bay: 2.3 });
    s.wall(partOf(wall, 0, wall.length, .4), 7.3, 7.75, white);
  }
  const wide = ring.slice(1, 3).length && [ring[0], ring[1], ring[3], ring[4], ring[5]];
  s.level([wide], 7.75, { color: '#d9d8d0', style: 'roof' });
  // The set-back storey under its roof, with the pipes at the corner.
  const over = partOf(yard, 1.2, -1.2, -1.2), deep = 10;
  s.box(yard, [1.2, yard.length - 1.2], [-1.2 - deep, -1.2], [7.75, 9.7], { ...white, style: 'four_small', bay: 2.2, lid: false });
  s.gable(over, [0, over.length], [-deep, 0], 9.7, 1, { color: '#a8afb8', end: WHITE, over: .3 });
  s.number(over, 3.2, 8.15, 1, 4);
  for (const u of [.5, .95, 1.4]) s.post(yard, u, .62, [2.9, 9.4], .13, { color: '#e2e1da', sides: 6 });
}

/** 5호관: a white square round a wooded court, arches and light blue roofs to the street, a clock tower in their middle. */
export function hall5(s, { rings }) {
  const H = 12, tops = [H, H + RIM], [ring, yard] = rings, W = wallsBy(ring), C = wallsBy(yard, true), white = { color: WHITE };
  s.plinth(rings, FOOT);
  s.core(ring, H - .1); s.core(yard, H - .1, { hole: true });
  const bay = 3.85, arches = [[.35, white], [8.95, { ...white, style: 'five_row', floors: 4, bay }], [H, { ...white, style: 'five_arch', bay }]];
  const wing = { ...white, style: 'five_wing', bay: 3.4, floors: 5 }, stair = { ...white, style: 'five_stair', bays: 1, floors: 7 }, small = { style: 'five_small', bays: 1, floors: 5 };
  // Towards the street: the western run of arches, and two runs with the clock tower between them.
  const street = joined(W(6), W(7)), middle = W(6).length;
  s.front(W(2), tops, white, [[0, arches]]);
  s.front(street, tops, white, [[middle - 2.1, arches], [middle + 2.1, null], [0, arches]]);
  s.front(W(3), tops, white, [[0]]); s.front(W(5), tops, white, [[0]]);
  s.front(W(4), tops, white, [[1.2], [-1.2, [[2.6, { style: 'two_door', bays: 3 }], [H, { style: 'five_stair', bays: 2, floors: 5 }]]], [0]]);
  // South-east corner: a blank gable with one row of small windows, a glazed stair, then the long wing.
  s.front(W(8), tops, white, [[5.6], [6.6, small], [0]]);
  s.front(W(10), tops, white, [[.6], [-.6, stair], [0]]);
  for (const i of [9, 11, 12, 15]) s.front(W(i), tops, white, [[0]]);
  s.front(W(13), tops, white, [[1.2], [5, stair], [0, wing]]);
  s.front(W(14), tops, white, [[12, wing], [15.4, stair], [0, wing]]);
  s.front(W(16), tops, white, [[0]]); s.front(W(17), tops, white, [[0]]);
  s.front(W(18), tops, white, [[31, wing], [34.6, stair], [0, wing]]);
  s.front(W(0), tops, white, [[0, wing]]);
  s.front(W(1), tops, white, [[14, wing], [17.4, stair], [40, wing], [43.4, stair], [0, wing]]);
  for (const [i, at] of [[0, 15], [1, 22], [2, 15], [3, 22]]) s.front(C(i), tops, white, [[at, wing], [at + 3.6, [[2.6, { style: 'two_door', bays: 2 }], [H, stair]]], [0, wing]]);
  s.roof(rings, H, { color: MINT });

  // Light blue roofs over the arches, a deeper blue barrel to the north, solar rows and air conditioners between them.
  const sky = { color: '#a3d6ee', end: WHITE, segments: 6 };
  s.vault(street, [.3, middle - 2.3], [-6.4, -.3], H + .2, .85, sky);
  s.vault(street, [middle + 2.3, street.length - .3], [-6.4, -.3], H + .2, .85, sky);
  s.vault(W(18), [40, 63], [-15, -2.4], H + .2, 1.9, { color: '#7fb0e2', end: WHITE });
  s.coolers(street, [3, 17], [-10.6, -8.2], H); s.coolers(street, [27, 41], [-10.6, -8.2], H);
  s.solar(W(2), [2, 23], [-12, -2], H);
  s.solar(W(14), [2, 25], [-14, -2.5], H); s.solar(W(13), [7, 18], [-14, -7], H);
  s.solar(W(18), [10, 30], [-14, -3], H); s.solar(W(1), [6, 26], [-12, -2.5], H); s.solar(W(1), [31, 52], [-12, -2.5], H);
  s.box(W(13), [2.4, 7], [-9.6, -5.2], [H, H + 1.7], { ...white, lid: { color: '#c4c8c6' } });
  s.box(W(14), [26.8, 30], [-9, -4], [H, H + 1.5], { ...white, lid: { color: LIME, style: 'roof' } });

  // The clock tower, whose dark glazing runs from the entrance to the clock.
  const glazed = high => [[.8], [-.8, [[high, stair]]], [0]];
  const tower = block(street, [middle - 2.1, middle + 2.1], [-4.2, .14]);
  for (const wall of wallsOf(tower)) s.front(wall, [21, 23.6, wall.index ? H : 0], white, wall.index ? glazed(20.8) : [[.95], [-.95, [[3.75, {}], [20.8, { ...stair, floors: 11 }]]], [0]]);
  s.level([tower], 23.6, { color: '#e3e5e4' });
  s.shades([tower], 23.6);
  s.box(street, [middle - 1.5, middle + 1.5], [-3.6, -.5], [23.6, 24.6], white);
  s.clock(wallsOf(tower)[0], 2.1, 22.2, .98);
  keep(s, fillFivePhotoEntry);
  s.box(street, [middle - 3.4, middle + 3.4], [.1, 2.9], [3.32, 3.72], { ...white, under: true });

  // The tower at the back gate's corner, number 5 on its shoulder.
  const back = block(W(17), [0, 7.6], [-7.6, .1]);
  for (const wall of wallsOf(back)) s.front(wall, [17, 18.2, H], white, [[1.3], [3.3, [[17, stair]]], [4.4], [6.4, [[17, stair]]], [0]]);
  s.front(partOf(W(17), 0, 7.6, .1), [H, H], white, [[1.3], [3.3, [[3, {}], [H, { ...stair, floors: 5 }]]], [4.4], [6.4, [[3, {}], [H, { ...stair, floors: 5 }]]], [0]]);
  s.level([back], 18.2, { color: '#e3e5e4' });
  s.shades([back], 18.2);
  s.box(W(17), [1.9, 5.7], [-5.7, -1.8], [18.2, 20.2], white);
  s.number(partOf(W(17), 0, 7.6, -1.8), 3.3, 18.75, 1.1, 5);
}

/** 60주년기념관: a teal glass slab on a long glazed base, tied together by one grey band. */
export function hall60(s, { rings: [ring] }) {
  const H = 11.6, LOW = 8.9, W = wallsBy(ring), metal = { color: '#b3b9bd' }, dark = { color: '#8f989c' }, white = { color: '#d5d8d8' };
  const glass = { color: '#9fb0b0', style: 'sixty', bay: 2.7 }, grey = { ...glass, style: 'sixty_grey' }, base = { ...dark, style: 'sixty_base', bay: 2.7 };
  const pond = W(0), lane = [W(2), W(3)], corner = lane[0].length, cut = 11.3;
  s.plinth([ring], '#b4b8b7');
  s.core(ring, LOW - .2, { color: '#4d6468' });
  const body = high => [[2.7, base], [high, { ...glass, tall: 1.8 }]], low = [[2.7, base], [LOW, { ...grey, tall: 1.55 }]];
  // Towards 5호관, towards 2호관, and the two ends.
  s.rows(lane[0], 0, body(H));
  s.rows(partOf(lane[1], 0, -cut), 0, body(H));
  s.front(partOf(lane[1], -cut), [LOW, LOW], grey, [[2.75, low], [8.2, null], [0, low]]);
  s.wall(partOf(lane[1], -cut + 2.75, -cut + 8.2), 3.3, LOW, { ...grey, tall: 1.6 });
  s.rows(partOf(pond, 0, cut), 0, low);
  s.front(partOf(pond, cut), [H, H], glass, [[19.5 - cut, body(H)], [24.5 - cut, [[3.1, { ...dark, style: 'two_door', bays: 4 }], [H, { ...glass, tall: 1.8 }]]], [0, body(H)]]);
  s.rows(W(1), 0, body(H)); s.rows(W(4), 0, low);
  const step = wallFrom(lane[1].at(lane[1].length - cut), pond.at(cut));
  s.wall(step, LOW, H + .45, metal);
  const high = [pond.at(cut), ring[1], ring[2], ring[3], lane[1].at(lane[1].length - cut)], flat = [ring[0], pond.at(cut), lane[1].at(lane[1].length - cut), ring[4]];
  s.around(high, H, H + .45, metal); s.around(flat, LOW, LOW + .4, wall => wall.index === 1 ? null : metal);
  s.roof([high], H, { color: '#dcdbd4', cap: metal.color }); s.roof([flat], LOW, { color: '#dcdbd4', cap: metal.color, rim: .4 });

  // The band: along the roof's edge, down in a curve, low under the dark glass and up into the slab.
  const run = 26.3, band = (wall, points) => s.band(wall, points, .42, [0, .19], metal);
  const wave = [[0, 11.25], [15.2, 11.25], ...arc(15.2, 9.05, 2.2, 90, 25), ...arc(20.9, 5.6, 2.2, 205, 270), [24.2, 3.4], ...arc(24.2, 5.5, 2.1, 270, 360), [run, H]];
  s.shape(lane[0], [[17.2, 11.2], [19.3, 5.4], [20.9, 3.5], [run, 3.5], [run, 11.2]], { ...grey, bay: 2.7, tall: 1.55, out: .05 });
  band(lane[0], wave);
  const tail = lane[1].length - cut;
  band(lane[1], [[tail, 0], [tail, LOW - 2], ...arc(tail + 2, LOW - 2.1, 2, 180, 90), [lane[1].length, LOW - .1]]);
  band(pond, [[0, LOW - .1], ...arc(cut - 2, LOW - 2.1, 2, 90, 0), [cut, 0]]);
  s.shape(pond, [[36.6, 3.5], [42.4, 3.5], [44, 5.4], [46.4, 11.2], [36.6, 11.2]], { ...grey, bay: 2.7, tall: 1.55, out: .05 });
  band(pond, [[36.3, H], ...arc(38.4, 5.5, 2.1, 180, 270), ...arc(42.3, 5.6, 2.2, 270, 335), ...arc(48.2, 9.05, 2.2, 155, 90), [pond.length, 11.25]]);
  s.sheet(pond, [[19, 3.35], [25, 3.35]], [.1, 1.9], metal); s.box(pond, [19, 25], [.1, 1.9], [3.15, 3.35], { ...metal, under: true });

  // The slab: glass on both long sides in a round-cornered frame, ribbed metal with a strip of glass at the ends.
  const face = joined(lane[0], lane[1]), [a, b] = [26.1, 51.1], T = 36, front = partOf(face, a, b, -1.05), rear = wallFrom(face.at(b, -11.4), face.at(a, -11.4)), long = b - a, turn = 2.4;
  const crown = [[0, H], [0, T - turn], ...arc(turn, T - turn, turn, 180, 90), ...arc(long - turn, T - turn, turn, 90, 0), [long, H]];
  for (const wall of [front, rear]) {
    s.shape(wall, crown, { ...glass, bay: 3.1, tall: 1.5, out: -.12 });
    s.band(wall, [[.45, H], [.45, T - turn], ...arc(turn + .1, T - turn - .1, turn - .35, 180, 90), ...arc(long - turn - .1, T - turn - .1, turn - .35, 90, 0), [long - .45, H]], .45, [-.12, .05], metal);
  }
  const deep = 10.35;
  s.shades([block(front, [0, long], [-deep, 0])], T);
  for (const end of [wallFrom(front.at(long), front.at(long, -deep)), wallFrom(front.at(0, -deep), front.at(0))]) s.front(end, [T - turn, T - turn, H], { ...metal, style: 'seam' }, [[3.3, { ...metal, style: 'seam', bay: .55 }], [7, { ...glass, style: 'sixty', bays: 2, tall: 1.5 }, -.1], [0, { ...metal, style: 'seam', bay: .55 }]]);
  s.sheet(front, crown.slice(1, -1), [-deep, 0], { color: '#c3c8cb' });
  s.box(front, [4, 21], [-7.6, -3], [T, T + 1.3], { color: '#d9dcdc', lid: { color: '#c9cdce' } });
  s.coolers(front, [4, 20], [-2.6, -.6], T);

  // The roof garden on the base, and the walkway's own entrance and pergolas.
  for (const u of [40, 45, 50, 55]) s.box(pond, [u, u + 2], [-8.4, -6.6], [H, H + .5], { color: '#cbc7bb', lid: { color: '#7fa95a', style: 'roof' } });
  s.box(pond, [38, 52], [-5.4, -2.4], [H, H + .06], { color: '#a07c63' });
  s.coolers(pond, [55, 61], [-5.4, -2.2], H);
  keep(s, batch => { fillWalkwayEntrance(batch, NORTH_PHOTO_COLORS); fillWalkwayProps(batch); fillWalkwayProps(batch, 'DETAIL'); }, { '#657a47': null });
}
