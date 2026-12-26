import { NORTH_APPROACHES } from '../north-campus-layout.js';
import { arc, block, inward, joined, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { wayHeight } from './five-east.js';
import { doorSteps, FOOT, LIME, MINT, PALE, wallsBy, WHITE } from './house-kit.js';
import { porchPosts, TWO_STEPS, TWO_YARD } from './house-annexes.js';

// 2호관, 4호관 and 60주년기념관.

const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

/** The low parts between the wing towards the pond and 4호관: roofs of three levels, a glass roof, a white pergola and a stair house. */
function backYard(s, wall) {
  const { us: [from, to], vs: [far, near] } = TWO_YARD, white = { color: '#eceae5' }, olive = { color: '#a3977a', style: 'roof' }, lid = (color, style = 'roof') => ({ lid: { color, style } });
  s.box(wall, [from, 31], [-17.5, near], [0, 2.2], { ...white, lid: false }); s.roof([block(wall, [from, 31], [-17.5, near])], 2, { ...olive, rim: .3, cap: '#f0eee8' });
  s.box(wall, [23.8, 30.1], [-17.5, -13.1], [2, 5.4], { color: '#c2c6b2', style: 'two_ridge', bay: .8, tall: .85, lid: { color: '#cfd3bf', style: 'two_ridge' } });
  s.box(wall, [31, 35.8], [far, -10.9], [0, 4.5], { ...white, lid: false }); s.roof([block(wall, [31, 35.8], [far, -10.9])], 4.2, { ...olive, rim: .3, wide: .5, cap: '#f0eee8' });
  for (let k = 0; k < 7; k++) s.box(wall, [28.9 + k * .82, 29.2 + k * .82], [-14.4, -11.4], [4.6, 4.85], { ...white, under: true });
  s.box(wall, [28.7, 34.4], [-11.5, -11.3], [4.35, 4.6], white); s.box(wall, [28.7, 34.4], [-14.5, -14.3], [4.35, 4.6], white);
  // At the car park: a lime roof with the stair house on it.
  s.box(wall, [35.8, to], [far, near], [0, 4.4], { ...white, walls: ({ index }) => index === 1 ? { style: 'two_small', bay: 2.2, floors: 2 } : {}, lid: false }); s.roof([block(wall, [35.8, to], [far, near])], 4.1, { color: LIME, rim: .3, cap: '#f3f2ec' });
  s.box(wall, [37.2, to], [-14.2, -11], [4.1, 6.3], { ...white, ...lid(PALE) }); s.box(wall, [35.2, to], [far, -16.3], [4.1, 6.1], { ...white, ...lid(PALE) });
}

/**
 * 2호관 남관: a street wing of four floors with a raised middle, a wing of three
 * floors behind a white grid towards the pond, and low parts in the yard. Places
 * and heights come from two aerials, counted from the foot of the same walls.
 */
export function hall2South(s, { rings: [ring] }) {
  const H = 7.8, TOP = 8.2, WING = 7.5, tops = [H, TOP], white = { color: WHITE }, cream = { color: '#eeece6' }, W = wallsBy(ring);
  const street = joined(W(3), W(4)), end = joined(W(0), W(2)), pond = joined(W(5), W(6));
  const corner = pond.at(10.4), yard = end.at(6.75), far = W(10).at(5.3);
  const main = [ring[3], ring[4], ring[5], corner, ring[13], ring[14], ring[18], ring[19], yard], wing = [corner, ring[6], ring[7], ring[8], far, ring[11], ring[12], ring[13]];
  const low = [ring[19], ring[20], ring[0], ring[1], yard], tower = [ring[8], ring[9], ring[10], far], link = [between(ring[14], ring[18], .567), between(ring[15], ring[16], .568), ring[16], ring[17], ring[18]];
  s.plinth([ring], FOOT);
  s.core(main, H - .1); s.core(wing, WING - .1);

  // The street front: a blank end with the windows of its stair, eleven bays between fins, the raised middle, eleven bays, the other end.
  const stair = [[1.55, {}], [7.25, { style: 'two_stair', bays: 1, floors: 6 }]], fins = [[1.95, { color: '#dedacf', style: 'two_base', bay: 1.87 }], [2.7, { color: '#ebe7dd' }], [TOP, { color: '#c3bbad', style: 'two_fins', bay: 1.87, floors: 3, top: TOP, eave: .3 }]];
  s.front(street, tops, cream, [[1.51], [2.45, stair], [4.12], [24.68, fins, -.24], [32.93, null], [53.48, fins, -.24], [54.94], [55.99, stair], [0]]);
  for (const range of [[4.12, 24.68], [32.93, 53.48]]) s.box(street, range, [-.24, .1], [TOP - .22, TOP], { color: '#a39a8c', lid: white, under: true });
  for (const range of [[24.68, 26.35], [31.36, 32.93]]) s.box(street, range, [-1.2, .1], [0, 9.55], { color: '#dfe0de', style: 'slabs', bay: .56, lid: white });
  for (const range of [[26.35, 26.65], [31.06, 31.36]]) s.wall(partOf(street, ...range, -.2), 0, 9.4, { color: '#b9bdbd', style: 'two_stair', bays: 1, floors: 9 });
  const pair = { style: 'two_pair', bays: 2 }, middle = [26.65, 31.06];
  s.front(partOf(street, ...middle, .14), [10.65, 10.65], white, [[0, [[.08, {}], [1.5, { style: 'two_door', bays: 3 }], [2.65, {}], [3.2, { style: 'two_pair', bays: 1 }], [4, {}], [5.05, pair], [5.8, {}], [6.9, pair], [7.65, {}], [8.25, pair], [8.6, {}], [9.9, pair]]]]);
  s.box(street, middle, [-1.2, .14], [0, 10.65], { ...white, walls: ({ index }) => index === 0 ? null : {} });
  s.box(street, [26.9, 30.8], [.14, 1.6], [2, 2.25], { ...white, under: true });
  // Behind it a raised storey under a barrel roof, and the lift house with an aerial.
  s.box(street, [24.8, 32.9], [-6.2, -1.2], [H, 10], { ...cream, walls: ({ index }) => index === 1 || index === 3 ? { style: 'two_small', bay: 1.15 } : {}, lid: { color: PALE, style: 'roof' } });
  s.vault(inward(street, 25.9, -1.2, -6.2), [0, 5], [0, 5.5], 10, 1.05, { color: '#c5c4d8', end: '#e3e4ea', segments: 8 });
  s.box(street, [26.4, 34.4], [-10.25, -6.2], [H, 10.3], { ...cream, lid: { color: '#d5d4cf', style: 'roof' } }); s.box(street, [31, 34.4], [-10.1, -6.4], [10.3, 11.5], { ...cream, lid: { color: PALE, style: 'roof' } });
  s.post(street, 28.6, -8.3, [10.3, 15.6], .09, { color: '#8a9396', sides: 6 });
  for (const y of [13.3, 14.1, 14.9]) s.post(street, 28.6, -8.3, [y, y + .07], .74, { color: '#a7afb1', sides: 9 });
  for (const [a, b] of [[.7, .2], [-.6, .4], [.1, -.7], [-.3, -.6]]) s.post(street, 28.6 + a, -8.3 + b, [13.2, 15.4], .05, { color: '#c9cfd0', sides: 4 });
  for (const u of [27.2, 29.8]) s.box(street, [u, u + .8], [-9.4, -7.6], [10.3, 11], { color: '#cfd3d3' });

  // The end towards 60주년기념관, and that towards the pond with a door at half height.
  s.front(partOf(end, 6.75, 16.8), tops, cream, [[.35], [1.2, [[7.8, { style: 'two_small', bays: 1, floors: 4 }]]], [3.7], [6.3, [[7.8, { style: 'two_tall', bays: 2, floors: 4 }]]], [0]]);
  s.number(end, 14.6, 6.3, .85, 2);
  const grid = { ...cream, style: 'two_grid' }, brown = { color: '#6d5551' }, rows = look => [[1.15, { color: '#8d877c' }], [1.6, brown], [2.8, look], [3.5, brown], [4.9, look], [5.6, brown], [6.75, look], [7.3, brown], [WING + .3, white]];
  s.front(pond, tops, cream, [[3.75], [6.35, [[.2, {}], [7.8, { style: 'two_tall', bays: 2, floors: 4 }]]], [8.9], [9.75, [[.2, {}], [7.8, { style: 'two_small', bays: 1, floors: 4 }]]], [10.4]]);
  s.front(pond, [WING, WING + .3], white, [[10.4, null], [14.1, rows({ ...grid, bays: 4 }), -.36], [0, rows({ ...grid, bay: 1.195 }), -.36]]);
  // The white grid before its windows: thin slabs in pairs with a dark band between them, and uprights every second window.
  for (const [y, thick] of [[1.02, .3], [1.65, .13], [2.85, .13], [3.55, .13], [4.95, .13], [5.65, .13], [6.8, .13]]) s.box(pond, [10.4, pond.length], [-.36, 0], [y - thick / 2, y + thick / 2], { ...white, walls: ({ index }) => index === 0 ? {} : null, under: true });
  s.box(pond, [10.4, pond.length], [-.36, .06], [7.32, WING + .3], { ...white, walls: ({ index }) => index === 0 ? {} : null, under: true });
  const uprights = [10.47, 11.3, 12.25, 13.18, ...Array.from({ length: 21 }, (_, k) => 14.1 + k * 2.39)];
  for (const u of uprights) s.box(pond, [u - .07, u + .07], [-.36, .12], [.9, WING + .3], { ...white, walls: ({ index }) => index === 2 ? null : {}, lid: false });
  for (const [u, y] of [[16.9, 2.95], [22.4, 5.05], [31.6, 5.05], [33.9, 5.05], [36.6, 2.95], [38.9, 5.05], [41.5, 2.95], [46.4, 5.05], [51.3, 5.05], [53.1, 5.05], [55.6, 2.95], [58.6, 5.05]]) s.box(pond, [u, u + .55], [-.34, .04], [y, y + .42], { color: '#dfe0dc' });
  // Its entrance under a white slab, up a few steps.
  const { us: [a, b], out } = TWO_STEPS;
  s.box(pond, [24.7, 29.6], [0, 2.9], [3.5, 3.72], { ...white, under: true });
  s.wall(partOf(pond, a, b, .02), 1.17, 3.3, { ...white, style: 'two_door', bays: 3 });
  for (let k = 0; k < 4; k++) s.box(pond, [a, b], [0, out * (k + 1) / 4], [-1, 1.17 - k * .25], { color: '#cfcbc1' });
  for (const { before, places, half, high } of porchPosts('bldg_02_south')) for (const [u, v] of places) s.post(before, u, v, [-1, high], half, { color: '#e6e6e2', sides: 6, lid: false });

  // The sides of the yard: red-brown bands behind the wing, white walls behind the street front.
  const bands = [[1.2, cream], [7.3, { ...white, style: 'two_brown', bay: 2.4, floors: 3 }], [WING + .3, white]], plain = [[TOP - .4, { ...white, style: 'two_north', bay: 3.4, floors: 4 }], [TOP, white]];
  s.around(wing, 0, WING + .3, ({ index }) => index === 2 ? white : index > 3 && index < 7 ? bands : null);
  s.around(main, 0, TOP, ({ index }) => index > 3 && index < 8 ? plain : null); s.around(main, WING, TOP, ({ index }) => index === 3 ? white : null);
  s.around(tower, 0, 12.3, ({ index }) => index === 0 ? null : index === 1 ? [[.85, white], [10.05, { ...white, style: 'two_slot', bays: 1, floors: 5 }], [12.3, white]] : white);
  const small = [[.85, {}], [10.05, { style: 'two_small', bays: 1, floors: 5 }]], face = wallsOf(tower).find(({ index }) => index === 0);
  s.front(face, [12.3, 12.3], white, [[1.55], [2.35, small], [3.85], [4.65, small], [0]]);
  s.number(face, 2.75, 10.75, .8, 2);

  // Roofs: white over the street wing, mint over the grid with a lime house in its middle.
  s.roof([main], H, { color: PALE, rim: TOP - H });
  s.roof([wing], WING, { color: MINT, rim: .3 });
  s.roof([tower], 11.95, { color: PALE, rim: .35 });
  s.box(pond, [28.1, 33.4], [-7.4, -.04], [WING, 10.1], { ...white, style: 'slabs', bay: 1.32, tall: .85, lid: { color: LIME, style: 'roof' } });
  for (const u of [11.8, 16.5, 21.3, 26]) s.box(pond, [u, u + 1.5], [-5.4, -4.5], [WING, WING + .6], { color: '#e9e9e5', lid: { color: '#a79a8b' } });
  s.box(pond, [51.8, 58.3], [-7.4, -4.4], [8.55, 8.75], { ...cream, under: true }); for (const u of [52.6, 55, 57.5]) s.box(pond, [u, u + .2], [-4.9, -4.7], [WING, 8.55], { ...cream, lid: false });
  const ridge = { color: '#86a19c', end: '#b9c9c4', style: 'two_ridge', over: 0 };
  for (const u of [9.6, 45.4]) s.gable(street, [u, u + 4.4], [-6.9, -4.6], H + .1, 1.15, ridge);
  for (let k = 0; k < 5; k++) s.box(street, [50.3 + k * .6, 50.72 + k * .6], [-7.1, -5.8], [H, H + .95], { color: '#e6e8e5', walls: ({ index }) => index === 1 ? { color: '#5d686d' } : {} });
  for (const range of [[13.8, 25], [34.4, 45.4]]) s.box(street, range, [-10.2, -10], [H, 9.15], { color: '#dfdcd4' });

  // Behind the street wing a low house with a glass ridge, an alley full of coolers between them, and the link to 4호관.
  const garden = wallsOf(low).find(({ index }) => index === 1), alley = wallsOf(main).find(({ index }) => index === 7);
  s.around(low, 0, 3, ({ index }) => index === 4 ? null : index === 1 ? { ...white, style: 'two_small', bay: 2.4, floors: 1 } : white);
  s.roof([low], 2.75, { color: '#dfe2de', rim: .25 });
  s.gable(garden, [3, 14.6], [-2.5, -.8], 2.8, .85, ridge);
  s.level([block(alley, [.2, alley.length - .3], [.02, 1.3])], 2.8, { color: '#7c8283' }); s.coolers(alley, [.8, alley.length - .8], [.3, 1.1], 2.82, { step: 1.9, size: .66, high: .7 });
  const pale = { color: '#d2e5dd', style: 'two_link' };
  s.around(link, 0, 5.7, ({ index }) => index === 0 ? [[1.4, { ...pale, bays: 2 }], [5.4, { ...pale, bays: 3, floors: 3 }], [5.7, { color: '#a59a97' }]] : index === 2 || index === 3 ? [[5.4, { ...pale, bay: 1.3, floors: 4 }], [5.7, { color: '#a59a97' }]] : null);
  s.roof([link], 5.5, { color: '#9b8d8b', rim: .2 });
  backYard(s, pond);
}

/** 2호관 북관: five rows of wide green windows under two pairs of pale barrel roofs, which end at a white stair tower. */
export function hall2North(s, { rings: [ring] }) {
  const H = 9.35, top = H + .2, W = wallsBy(ring), white = { color: WHITE }, wide = { ...white, style: 'two_north', floors: 5 }, small = [[H, { ...white, style: 'two_small', bays: 1, floors: 5 }]];
  const front = W(4), long = W(6), end = W(5), tops = [H, top], metal = { color: '#c3c9d0', end: '#aeb6bf', segments: 12 };
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  s.front(front, tops, white, [[2.7], [20.95, [[H, { ...wide, bays: 5 }]]], [21.3], [24.3, small], [0]]);
  s.front(end, tops, white, [[2.1], [3.5, small], [4.65], [7.55, [[H, { ...wide, bays: 1 }]]], [8.3], [10.35, [[H, { ...wide, bays: 1 }]]], [0]]);
  s.front(long, tops, white, [[20.1, [[H, { ...wide, bay: 3.65 }]]], [21.5], [22.3, small], [0]]);
  s.around(ring, 0, top, ({ index }) => index === 4 || index === 5 || index === 6 ? null : index === 7 ? [[H, { ...white, style: 'two_slot', bays: 3, floors: 5 }], [top, white]] : [[H, { ...wide, bay: 3.65 }], [top, white]]);
  for (const u of [4.1, 7.95]) s.box(end, [u - .06, u + .06], [0, .12], [0, H], { color: '#b9bdbc', lid: false });
  s.roof([ring], H + .02, { color: '#dfe3e4', rim: .18 });
  // Two barrels over the front part, two over the long part; the outer one starts beside a lift house.
  s.vault(front, [.2, front.length], [-7.55, -.95], H + .1, 1.45, metal);
  s.vault(front, [.2, front.length], [-13.3, -7.55], H + .1, 1.35, metal);
  s.vault(long, [0, 20.4], [-5.1, -.1], H + .1, 1.15, metal);
  s.vault(long, [-8, 21.6], [-10.2, -5.1], H + .1, 1.45, metal);
  s.box(long, [-12.7, -8.2], [-10.1, -4.7], [H, H + 2], { ...white, lid: { color: PALE, style: 'roof' } });
  s.box(long, [20.6, 24.2], [-5, -.05], [H, H + .45], { ...white, lid: { color: PALE, style: 'roof' } });
  // The green glass canopy along the car park, around the corner.
  s.box(end, [4.2, end.length], [.02, 1.9], [1.75, 1.88], { color: '#6fae9d', style: 'pane', under: true });
  s.box(long, [-1.9, 9.5], [.02, 1.9], [1.75, 1.88], { color: '#6fae9d', style: 'pane', under: true });
  for (const { before, places, half, high } of porchPosts('bldg_02_north')) for (const [u, v] of places) s.post(before, u, v, [0, high], half, { color: '#c6d2cd', sides: 5, lid: false });
}

/** 4호관: ground floor behind bars, a white band, an overhanging dark row of windows, and a set-back row of dark windows under a low metal roof. */
export function hall4(s, { rings: [ring] }) {
  const W = wallsBy(ring), white = { color: '#eceeed' }, yard = joined(W(5), W(6)), court = joined(W(1), W(2)), back = joined(W(3), W(4)), front = W(0), LID = 6, EAVE = 7;
  s.plinth([ring], FOOT);
  s.core(ring, LID - .15);
  const low = [[.3, white], [2, { ...white, style: 'four_bars', bay: 2.3 }], [2.7, white], [3.9, { ...white, style: 'four', bay: 2.3 }], [4.15, white]];
  for (const wall of [yard, back, front]) {
    s.rows(wall, 0, low);
    s.wall(partOf(wall, 0, wall.length, .3), 4.15, 5.65, { color: '#c9c8bf', style: 'four_dark', bay: 2.3 });
    s.wall(partOf(wall, 0, wall.length, .35), 5.65, LID, white);
  }
  s.rows(court, 0, [[1.1, white], [1.75, { ...white, style: 'four_dark', bay: 2.2 }], [2.8, white], [3.5, { ...white, style: 'four_dark', bay: 2.2 }], [LID, white]]);
  const wide = [ring[0], ring[1], ring[3], ring[4], ring[5]];
  s.level([wide], LID, { color: '#d9d8d0', style: 'roof' }); s.shades([wide], LID);
  // The set-back storey under its roof with a white rim, a flat strip of roof towards 2호관, and bundles of pipes.
  const over = partOf(yard, .6, -2.3, -.5), deep = 11.4, grey = { color: '#c9c9c4' };
  s.box(over, [0, over.length], [-deep, 0], [LID, EAVE], { ...grey, walls: ({ index }) => index === 0 || index === 2 ? { style: 'four_row', bay: 2.1 } : white, lid: false });
  s.gable(over, [0, over.length], [-deep, 0], EAVE, .55, { color: '#a2a7ab', end: WHITE, over: .22 }); s.shades([block(over, [0, over.length], [-deep, 0])], EAVE + .5);
  for (const u of [-.1, over.length]) s.box(over, [u, u + .16], [-deep - .15, .15], [EAVE - .3, EAVE + .28], { color: '#eff0ee' });
  s.box(over, [0, over.length], [-deep - .2, -deep - .05], [EAVE - .1, EAVE + .16], { color: '#eff0ee' });
  s.box(over, [over.length + .16, over.length + 2], [-deep, 0], [LID, EAVE], { ...white, lid: { color: '#aeb8c0', style: 'roof' } });
  for (const u of [1.7, 8.8]) s.box(court, [u, u + 1.2], [-.6, .3], [4, EAVE - .1], { color: '#bcc0c0', style: 'seam', bay: .24 });
  s.number(over, 3.2, 6.35, .55, 4);
  for (const u of [.5, .95, 1.4]) s.post(yard, u, .55, [2.4, 6.8], .12, { color: '#e2e1da', sides: 6 });
}

/**
 * 60주년기념관: one grey ribbon runs along the roof of a low glass house, slants
 * down under its lower middle and goes once around a tall slab of teal glass.
 * Places and heights come from four aerials (within about one unit).
 */
export function hall60(s, { rings: [ring] }) {
  const LOW = 7, HIGH = 8.8, TOP = 29.4, EDGE = 2.9, HALF = .46, BACK = -.3, W = wallsBy(ring);
  const metal = { color: '#a6a8a9' }, ribs = { color: '#97989b', style: 'seam', bay: .55 }, pale = { color: '#dcdedb' }, dark = { color: '#4a4f51' };
  const teal = { style: 'sixty', color: '#6f9490' }, grey = { style: 'sixty_grey', color: '#8f9c9a' }, BAY = 1.62, TALL = 1.96;
  const pond = W(0), south = partOf(pond, 0, pond.length, -1), start = W(2), L = 22.6;
  // One pattern for a whole front, however many pieces it is cut into; the first corner may be the apex of a fan.
  const glass = (wall, points, look, out = BACK) => s.face(points.map(([u, y]) => { const p = wall.at(u, out); return [p.x, y, p.z]; }), [wall.out.x, 0, wall.out.z],
    { ...look, cells: points.map(([u, y]) => [u / BAY, y / TALL]), size: [BAY, TALL], many: [Math.round(wall.length / BAY), 15] });
  const ribbon = (wall, points) => s.band(wall, points, HALF, [BACK, 0], metal);

  // The slab. Its outline is the same on both sides: up from the ground in a curve, back under the glass, over the top and down.
  const [a, b] = [.45, .45 + L], D = 12.8, front = partOf(south, a, b), rear = wallFrom(front.at(L, -D), front.at(0, -D)), north = wallFrom(start.at(0), rear.at(0)), N = north.length, LEG = 9.9, FOOT_AT = 3.1, r = 2, R = 1.9, side = TOP - HALF - R;
  // On the side of 5호관 the way lies below the floor, the more the farther south; there the glass reaches down to it (five-east.js).
  const DOWN = -2.45, way = u => wayHeight(u) - 6.1;
  s.plinth([[pond.at(1.55), pond.at(pond.length), start.at(0), north.at(0, -.95), north.at(N, -.95), rear.at(0, -1.35), rear.at(L - 1.15, -1.35)]], '#c3c5c1');
  const outline = (d, foot, low = 0) => [[LEG - d, low], ...arc(LEG - r, FOOT_AT - r, r - d, 0, 90), ...arc(HALF + r, FOOT_AT + r, r + d, 270, 180), ...arc(HALF + R, side, R + d, 180, 90), ...arc(L - HALF - R, side, R + d, 90, 0), [L - HALF + d, foot]];
  for (const [wall, turned, foot, low] of [[front, u => u, EDGE, 0], [rear, u => L - u, 3.3, DOWN]]) {
    const at = points => points.map(([u, y]) => [turned(u), y]);
    glass(wall, at([...arc(HALF + r, FOOT_AT + r, r, 270, 180), ...arc(HALF + R, side, R, 180, 90), ...arc(L - HALF - R, side, R, 90, 0), [L - HALF, FOOT_AT]]), teal);
    glass(wall, at([[LEG, low], [L, low], [L, FOOT_AT], [LEG, FOOT_AT]]), teal);
    glass(wall, at([[LEG, FOOT_AT], ...arc(LEG - r, FOOT_AT - r, r, 0, 90)]), teal);
    glass(wall, at([[1.1, low], [LEG, low], [LEG, FOOT_AT], [1.1, FOOT_AT]]), grey, -1.3);
    ribbon(wall, at(outline(0, foot, low)));
  }
  const edge = outline(HALF, FOOT_AT);
  s.sheet(front, edge.slice(0, 15), [-D, 0], { color: '#9aa2a6', open: .7 }); s.sheet(front, [[LEG - HALF, DOWN], [LEG - HALF, 0]], [-D, 1.3 - D], { color: '#9aa2a6', open: .7 });
  s.sheet(front, edge.slice(14, 21), [-D, 0], metal); s.sheet(front, edge.slice(21), [-D, 0], metal);
  s.roof([block(front, [HALF + R, L - HALF - R], [-D, 0])], TOP - 1, { color: '#d9d9d3', cap: metal.color, rim: 1, wide: .7 });
  s.shades([block(front, [0, L], [-D, 0])], TOP);
  s.wall(wallFrom(front.at(1.1, 1.3 - D), front.at(1.1, -1.3)), DOWN, FOOT_AT, { ...grey, bay: BAY, tall: TALL });
  const ends = [
    [wallFrom(front.at(0, -D), front.at(0)), FOOT_AT + r, [[5.6, [[17.4, ribs], [side, { ...teal, bay: BAY, tall: TALL }]]], [6.6, { ...teal, bays: 1, tall: TALL }, -.12], [0, ribs]], [8.4, 10.3]],
    [wallFrom(front.at(L), front.at(L, -D)), 0, [[4.7, ribs], [9.4, { ...teal, bay: BAY, tall: TALL }, -.12], [0, ribs]], [1.4, 3]]
  ];
  for (const [wall, low, strips, columns] of ends) {
    s.front(wall, [side, side, low], metal, strips);
    for (const u of columns) for (let y = 8.6; y < side - .6; y += TALL) s.shape(wall, [[u - .4, y], [u + .4, y], [u + .4, y + .2], [u - .4, y + .2]], { color: '#eef1f0', out: .07 });
  }
  // On its roof: a long house for the lifts, racks of cooling units around the northern end, a duct and a row of white frames.
  s.box(front, [8.6, 19.6], [-5.2, -1.5], [TOP - 1, TOP + .8], { color: '#e7e0d2', lid: { color: '#eff0ee' } });
  for (const [u, v] of [[20.3, -3.2], [20.3, -4.6], [20.3, -6], [20.3, -7.4], [18.6, -7.4], [17.2, -7.4], [15.8, -7.4], [18.6, -9], [17.2, -9]]) s.box(front, [u, u + .8], [v - 1, v], [TOP - 1, TOP + .15], { color: '#d5d8d7', lid: { color: '#8d9698' } });
  s.post(front, 11.4, -6.4, [TOP - 1, TOP + .1], .55, { color: '#c3c9cc', sides: 7 });
  for (let k = 0; k < 5; k++) s.box(front, [4.4 + k * .8, 4.56 + k * .8], [-4.6, -1.8], [TOP - 1, TOP + .7], { color: '#eceeed' });
  // The door below the ribbon, on the level of the way, and a planted edge towards the lane.
  const sill = way(11);
  s.box(rear, [L - 8.6, L - 3.2], [-1.3, .1], [sill - .1, sill + 1.5], { ...metal, style: 'two_door', bay: 1.35, lid: pale });
  s.box(rear, [L - 9.2, L - 2.6], [-1.3, 1.1], [sill + 1.5, sill + 1.72], { ...pale, under: true });
  s.box(front, [10.6, 13.8], [.1, .8], [0, .42], { color: '#cfcfc6', lid: { color: '#6f9b4d', style: 'roof' } });
  s.box(front, [14.2, 17], [-.3, .1], [0, 2.2], { ...dark, style: 'two_door', bays: 2 }); s.box(front, [13.9, 17.3], [-.3, 1.2], [2.2, 2.4], { ...pale, under: true });

  // The long low house: a dark base towards the lane, and the ribbon that slants from its roof down to the middle.
  const end = pond.length, tilt = 20 * Math.PI / 180, lean = Math.tan(tilt), q = 1.7, high = HIGH - HALF, LOWER = 1.3;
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
  glass(north, [[DOOR, DOWN], [join, DOWN], [join, SILL], [DOOR, SILL]], teal); glass(north, [[join, DOWN], [N, DOWN], [N, LOWER], [join, LOWER]], teal);
  glass(north, [[join, LOWER], [join, SILL], ...bowl], teal);
  glass(north, [[DOOR, SILL], ...arc(DOOR - q, SILL - q, q, 0, 90)], teal);
  glass(north, [[0, DOWN], [DOOR, DOWN], [DOOR, SILL], [0, SILL]], grey, -.9);
  s.sheet(north, [[DOOR - HALF, DOWN], ...arc(DOOR - q, SILL - q, q - HALF, 0, 90), [0, SILL - HALF]], [-.9, 0], { color: '#9aa2a6', open: .7 });
  ribbon(north, [[0, SILL], ...arc(DOOR - q, SILL - q, q, 90, 0), [DOOR, DOWN]]);
  ribbon(north, [[0, high], ...arc(nx, high - q, q, 90, 20), ...bowl, ...arc(N - r + HALF, LOWER + r, r, 270, 360)]);
  // Four double doors in a frame of pale bronze under a canopy of the same metal as the ribbon.
  const step = way(61.9);
  s.box(north, [2.4, 8], [-.9, -.3], [step - .1, step + 1.18], { color: '#c9b795', style: 'two_door', bay: 1.4, lid: pale }); s.box(north, [2.1, 8.9], [-.9, .75], [step + 1.18, step + 1.52], { ...metal, under: { color: '#fff4f0', open: 1 } });
  const last = partOf(W(1), 1);
  s.rows(last, 0, [[EDGE, { ...dark, style: 'two_slot', bay: 2.7 }], [high, { ...teal, bay: BAY, tall: TALL }], [HIGH, metal]]);

  // The steps at the side of 2호관, as people walk them.
  doorSteps(s, pond, NORTH_APPROACHES.find(({ owner }) => owner === 'bldg_60th'), '#c6c4bc');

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
}
