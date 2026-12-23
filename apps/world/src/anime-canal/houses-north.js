import { fillFivePhotoEntry } from '../north-campus-photo-geometry.js';
import { fillWalkwayProps } from '../north-walkway-geometry.js';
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

/**
 * 60주년기념관: one grey ribbon runs along the roof of a low glass house, slants
 * down under its lower middle and goes once around a tall slab of teal glass.
 * Places and heights come from four aerials (within about one unit).
 */
export function hall60(s, { rings: [ring] }) {
  const LOW = 7, HIGH = 8.8, TOP = 29.4, EDGE = 2.9, HALF = .46, BACK = -.3, W = wallsBy(ring);
  const metal = { color: '#b7bdc1' }, ribs = { color: '#a6aeb3', style: 'seam', bay: .55 }, pale = { color: '#dcdedb' }, dark = { color: '#535c61' };
  const teal = { style: 'sixty', color: '#8fa6a6' }, grey = { style: 'sixty_grey', color: '#9fb0b0' }, BAY = 1.62, TALL = 1.96;
  const pond = W(0), south = partOf(pond, 0, pond.length, -1), start = W(2), L = 22.6;
  // One pattern for a whole front, however many pieces it is cut into; the first corner may be the apex of a fan.
  const glass = (wall, points, look, out = BACK) => s.face(points.map(([u, y]) => { const p = wall.at(u, out); return [p.x, y, p.z]; }), [wall.out.x, 0, wall.out.z],
    { ...look, cells: points.map(([u, y]) => [u / BAY, y / TALL]), size: [BAY, TALL], many: [Math.round(wall.length / BAY), 15] });
  const ribbon = (wall, points) => s.band(wall, points, HALF, [BACK, 0], metal);
  s.plinth([ring], '#c3c5c1');

  // The slab. Its outline is the same on both sides: up from the ground in a curve, back under the glass, over the top and down.
  const [a, b] = [.45, .45 + L], D = 12.8, front = partOf(south, a, b), rear = wallFrom(front.at(L, -D), front.at(0, -D)), LEG = 9.9, FOOT_AT = 3.1, r = 2, R = 1.9, side = TOP - HALF - R;
  const outline = (d, foot) => [[LEG - d, 0], ...arc(LEG - r, FOOT_AT - r, r - d, 0, 90), ...arc(HALF + r, FOOT_AT + r, r + d, 270, 180), ...arc(HALF + R, side, R + d, 180, 90), ...arc(L - HALF - R, side, R + d, 90, 0), [L - HALF + d, foot]];
  for (const [wall, turned, foot] of [[front, u => u, EDGE], [rear, u => L - u, 3.3]]) {
    const at = points => points.map(([u, y]) => [turned(u), y]);
    glass(wall, at([...arc(HALF + r, FOOT_AT + r, r, 270, 180), ...arc(HALF + R, side, R, 180, 90), ...arc(L - HALF - R, side, R, 90, 0), [L - HALF, FOOT_AT]]), teal);
    glass(wall, at([[LEG, 0], [L, 0], [L, FOOT_AT], [LEG, FOOT_AT]]), teal);
    glass(wall, at([[LEG, FOOT_AT], ...arc(LEG - r, FOOT_AT - r, r, 0, 90)]), teal);
    glass(wall, at([[1.1, 0], [LEG, 0], [LEG, FOOT_AT], [1.1, FOOT_AT]]), grey, -1.3);
    ribbon(wall, at(outline(0, foot)));
  }
  const edge = outline(HALF, FOOT_AT);
  s.sheet(front, edge.slice(0, 15), [-D, 0], { color: '#9aa2a6', open: .7 });
  s.sheet(front, edge.slice(14, 21), [-D, 0], metal); s.sheet(front, edge.slice(21), [-D, 0], metal);
  s.roof([block(front, [HALF + R, L - HALF - R], [-D, 0])], TOP - 1, { color: '#d9d9d3', cap: metal.color, rim: 1, wide: .7 });
  s.shades([block(front, [0, L], [-D, 0])], TOP);
  s.wall(wallFrom(front.at(1.1, 1.3 - D), front.at(1.1, -1.3)), 0, FOOT_AT, { ...grey, bay: BAY, tall: TALL });
  const ends = [
    [wallFrom(front.at(0, -D), front.at(0)), FOOT_AT + r, [[5.6, [[17.4, ribs], [side, { ...teal, bay: BAY, tall: TALL }]]], [6.6, { ...teal, bays: 1, tall: TALL }, -.12], [0, ribs]], [8.4, 10.3]],
    [wallFrom(front.at(L), front.at(L, -D)), 0, [[4.7, ribs], [9.4, { ...teal, bay: BAY, tall: TALL }, -.12], [0, ribs]], [1.4, 3]]
  ];
  for (const [wall, low, strips, columns] of ends) {
    s.front(wall, [side, side, low], metal, strips);
    for (const u of columns) for (let y = 8.6; y < side - .6; y += TALL) s.shape(wall, [[u - .4, y], [u + .4, y], [u + .4, y + .2], [u - .4, y + .2]], { color: '#eef1f0', out: .07 });
  }
  s.box(front, [6, 16.6], [-8.6, -3.6], [TOP - 1, TOP + .5], { color: '#d3d7d7', lid: { color: '#c4c9ca' } });
  s.coolers(front, [4, 18], [-11.6, -9.6], TOP - 1);
  // The door below the ribbon, where today's entrance is, and a planted edge towards the lane.
  s.box(rear, [L - 8.6, L - 3.2], [-1.3, .1], [0, 2.3], { ...metal, style: 'two_door', bay: 1.35, lid: pale });
  s.box(rear, [L - 9.2, L - 2.6], [-1.3, 1.1], [2.3, 2.52], { ...pale, under: true });
  s.box(front, [10.6, 13.8], [.1, .8], [0, .42], { color: '#cfcfc6', lid: { color: '#6f9b4d', style: 'roof' } });
  s.box(front, [14.2, 17], [-.3, .1], [0, 2.2], { ...dark, style: 'two_door', bays: 2 }); s.box(front, [13.9, 17.3], [-.3, 1.2], [2.2, 2.4], { ...pale, under: true });

  // The long low house: a dark base towards the lane, and the ribbon that slants from its roof down to the middle.
  const end = pond.length, north = wallFrom(start.at(0), rear.at(0)), N = north.length, tilt = 20 * Math.PI / 180, lean = Math.tan(tilt), q = 1.7, high = HIGH - HALF, LOWER = 1.3;
  s.rows(partOf(pond, 17.4, end), -1, [[EDGE - .1, { ...dark, style: 'two_slot', bay: 2.7 }]]);
  s.level([block(pond, [17.4, end], [-1.4, 0])], EDGE - .1, pale); s.wall(wallFrom(pond.at(17.4, -1.4), pond.at(17.4)), 0, EDGE - .1, dark);
  s.box(pond, [17.2, end], [-1, .12], [EDGE - .1, EDGE + .1], { ...pale, under: true });
  s.box(pond, [41, 45.4], [0, .5], [2, 2.2], { ...pale, under: true }); s.box(pond, [41.4, 45], [-.1, .06], [0, 2], { ...dark, style: 'two_door', bays: 3 });
  const sx = 39.4, corner = q * Math.cos(tilt), knee = high - q + q * Math.sin(tilt), foot = sx - corner - (knee - EDGE) * lean, onSlant = y => sx - corner - (knee - y) * lean;
  glass(south, [[b, EDGE], [foot, EDGE], [onSlant(LOW), LOW], [b, LOW]], grey);
  glass(south, [[foot, EDGE], [end, EDGE], [end, high], ...arc(sx, high - q, q, 90, 160)], teal);
  ribbon(south, [[foot, EDGE], ...arc(sx, high - q, q, 160, 90), [end, high]]);
  const nx = 21.4, down = nx + corner + (knee - LOWER - q + q * Math.sin(tilt)) * lean, bx = down + corner, slantAt = y => nx + corner + (knee - y) * lean, DOOR = 11.3, SILL = 3.4, join = slantAt(SILL);
  const bowl = arc(bx, LOWER + q, q, 200, 270);
  glass(north, [[slantAt(LOW), LOW], ...bowl, [N - r + HALF, LOWER], ...arc(N - r + HALF, LOWER + r, r, 270, 345), [N, LOW]], { ...grey, color: '#8f9b98' });
  glass(north, [[0, SILL], [join, SILL], ...arc(nx, high - q, q, 20, 90), [0, high]], teal);
  glass(north, [[DOOR, 0], [join, 0], [join, SILL], [DOOR, SILL]], teal); glass(north, [[join, 0], [N, 0], [N, LOWER], [join, LOWER]], teal);
  glass(north, [[join, LOWER], [join, SILL], ...bowl], teal);
  glass(north, [[DOOR, SILL], ...arc(DOOR - q, SILL - q, q, 0, 90)], teal);
  glass(north, [[0, 0], [DOOR, 0], [DOOR, SILL], [0, SILL]], grey, -.9);
  s.sheet(north, [[DOOR - HALF, 0], ...arc(DOOR - q, SILL - q, q - HALF, 0, 90), [0, SILL - HALF]], [-.9, 0], { color: '#9aa2a6', open: .7 });
  ribbon(north, [[0, SILL], ...arc(DOOR - q, SILL - q, q, 90, 0), [DOOR, 0]]);
  ribbon(north, [[0, high], ...arc(nx, high - q, q, 90, 20), ...bowl, ...arc(N - r + HALF, LOWER + r, r, 270, 360)]);
  s.box(north, [2.6, 8], [-.9, -.3], [0, 2.1], { ...metal, style: 'two_door', bay: 1.35, lid: pale }); s.box(north, [2.2, 8.4], [-.9, .9], [2.1, 2.3], { ...pale, under: true });
  const last = partOf(W(1), 1);
  s.rows(last, 0, [[EDGE, { ...dark, style: 'two_slot', bay: 2.7 }], [high, { ...teal, bay: BAY, tall: TALL }], [HIGH, metal]]);

  // Its roof: a terrace with a wooden deck, benches and beds; behind the raised ribbons the cooling units.
  const deck = [south.at(b, BACK), south.at(end, BACK), W(1).at(W(1).length), north.at(N, BACK)];
  s.shades([deck], LOW); s.level([deck], LOW - .02, { color: '#dddcd4', style: 'roof' });
  s.box(south, [b, onSlant(LOW)], [BACK, .02], [LOW - .02, LOW + .32], pale); s.box(north, [slantAt(LOW), N], [BACK, .02], [LOW - .02, LOW + .32], pale);
  for (const [wall, from, to, deep, top, lead] of [[south, sx, end, 2.2, HIGH, [[onSlant(LOW), LOW], ...arc(sx, high - q, q + HALF, 160, 90)]], [north, 0, nx, .8, HIGH, [...arc(nx, high - q, q + HALF, 90, 20), [slantAt(LOW), LOW]]]]) {
    s.level([block(wall, [from, to], [-deep, 0])], top, metal); s.sheet(wall, lead, [-deep, 0], metal);
    s.wall(wallFrom(wall.at(to, -deep), wall.at(from, -deep)), LOW - .1, top, pale);
  }
  s.box(last, [2, last.length - .8], [-.5, 0], [LOW - .1, HIGH], metal);
  s.coolers(south, [44, 58], [-6.4, -3.4], LOW); s.box(south, [41, 50], [-11.4, -8.6], [LOW, LOW + 1.1], { color: '#e4e6e3' });
  s.box(north, [N - 9.6, N - .4], [-4.6, -1], [LOW, LOW + .05], { color: '#8f7362' });
  for (let k = 0; k < 5; k++) s.box(north, [N - 9 + k * 1.75, N - 8 + k * 1.75], [-3.4, -2.2], [LOW + .05, LOW + .42], { color: '#a4604b' });
  for (const u of [27.4, 30.8, 34.2]) s.box(south, [u, u + 1.9], [-2.4, -1.1], [LOW, LOW + .45], { color: '#9a7660', lid: { color: '#7fa95a', style: 'roof' } });
  [[N - 11.6, 1.5, '#5f8a4a'], [N - 12.9, 1.4, '#d9a944'], [N - 14.4, 1.7, '#4f7d48']].forEach(([u, out, color], k) => s.bush(north.at(u, -out), LOW, .8 + k % 2 * .25, color));
  keep(s, batch => { fillWalkwayProps(batch); fillWalkwayProps(batch, 'DETAIL'); }, { '#657a47': null });
}
