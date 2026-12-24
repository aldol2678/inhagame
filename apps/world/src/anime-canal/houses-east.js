import { fillHitechEntry } from '../hitech-entry-geometry.js';
import { block, joined, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { FOOT, keep, LEAF, MINT, PALE, RIM, wallsBy, WHITE } from './house-kit.js';

// 6호관, 9호관, 하이테크센터, 김현태 인하드림센터, 현경체육관, C호관, 인하드림센터 2·3관, 제2생활관.

const DARK = '#3a3632';

/** The ends of 6호관 and 9호관 towards the road: two fields of bronze glass and a blank slab between them. */
function streetEnd(s, wall, H, digit, at) {
  const L = wall.length, white = { color: WHITE }, glass = [[1.3, {}], [9.1, { style: 'six_bars', bays: 1, floors: 3 }]];
  s.front(wall, [H, H + RIM], white, [[2], [4.4, glass, -.22], [L - 4.4], [L - 2, glass, -.22], [0]]);
  s.box(wall, [4.4, L - 4.4], [-.2, .16], [0, 8.9], white);
  s.box(wall, [4.6, L - 4.6], [-.2, .75], [8.9, 9.5], { color: '#4b4744', under: true });
  s.number(wall, at, 9.65, 1, digit);
}

/** Tall dark arches between white uprights, as many as the wall has room for. */
const arches = (bays, H) => [[.6, {}], [10.35, { style: 'six_arch', bays }], [H, {}]];

/** 6호관: arches on both long sides, half of the roof under a round metal vault. */
export function hall6(s, { rings: [ring] }) {
  const H = 11, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1, { color: DARK });
  s.front(W(0), tops, white, [[.35], [-.35, arches(9, H)], [0]]);
  s.front(W(2), tops, white, [[.35], [-.35, arches(10, H)], [0]]);
  s.box(W(2), [14.4, 17.2], [.04, 1.5], [2.5, 2.8], { ...white, under: true });
  streetEnd(s, W(3), H, 6, 3.4);
  s.front(W(1), tops, white, [[.8], [-.8, { style: 'six_back', bays: 3, floors: 4 }], [0]]);
  s.roof([ring], H, { color: PALE });
  s.box(W(0), [5.2, 24], [-6.2, -.5], [H, H + 1], { ...white, style: 'two_slot', bay: 2.6, lid: false });
  s.vault(W(0), [5.2, 24], [-6.2, -.5], H + 1, 1.7, { color: '#c6ccd2', end: WHITE });
  s.box(W(2), [7.6, 10.2], [-4, -1.2], [H, H + 1.7], white);
  s.level([block(W(2), [.7, 6.8], [-3.6, -.7])], H + .05, { color: MINT, style: 'roof' });
  s.coolers(W(2), [1, 6.4], [-3.4, -1.2], H + .05);
}

/** 9호관: an L with the same arches, a light blue metal roof and white roofs on the link. */
export function hall9(s, { rings: [ring] }) {
  const H = 11, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1, { color: DARK });
  s.front(W(6), tops, white, [[.35], [-.35, arches(8, H)], [0]]);
  s.front(W(4), tops, white, [[.35], [-.35, arches(10, H)], [0]]);
  s.front(W(7), tops, white, [[.35], [-.35, arches(7, H)], [0]]);
  s.box(W(7), [12.2, 15.3], [.04, 1.6], [4.1, 4.45], { color: '#9ea6a6', under: true });      // above the terrace people stand on
  streetEnd(s, W(5), H, 9, 5.6);
  s.front(W(1), tops, white, [[.35], [-.35, arches(7, H)], [0]]);
  s.front(W(3), tops, white, [[1], [-1, { style: 'six_back', bays: 4, floors: 4 }], [0]]);
  for (const i of [0, 2]) s.front(W(i), tops, white, [[0]]);
  // The wing towards the road lies under the blue roof, with a white well near the court.
  const long = W(6), blue = '#62abe2';
  s.roof([ring], H, { color: PALE });
  s.gable(long, [-2.6, long.length - .1], [-12.1, -.1], H + .3, .95, { color: blue, end: WHITE, over: .12 });
  s.box(long, [3.4, 9], [-4.9, -1.3], [H + .3, H + 1.25], { ...white, lid: { color: '#dfe3e4', style: 'roof' } });
  s.box(long, [2.9, 9.5], [-5.4, -.8], [H + .3, H + .95], { color: blue });
  s.coolers(W(7), [2, 12], [-3.2, -1], H); s.coolers(W(7), [15, 25], [-3.2, -1], H);
  s.box(W(7), [12.6, 14.8], [-5.2, -2.6], [H, H + 1.5], white);
}

/** 하이테크센터: a stone tower of fifteen floors in front of a wing of five. The tower stands on the southern leg of the outline. */
export function hitech(s, { rings: [ring], ...facility }) {
  const H = 12, T = 28.6, LID = 30.3, tops = [H, H + RIM], W = wallsBy(ring), stone = { color: '#d9d0c1' };
  const wing = { ...stone, style: 'tech_wing', bay: 3.3, floors: 5 }, bands = { ...stone, style: 'tech_stone', bays: 1 };
  s.plinth([ring], '#b9b2a3');
  s.core(ring, H - .1, { color: '#6f7876' });
  s.front(W(3), tops, stone, [[1], [-1, wing], [0]]);
  s.front(W(2), tops, stone, [[1], [-1, wing], [0]]);
  s.front(W(5), tops, stone, [[1.4], [3.2, { ...stone, style: 'tech_small', bays: 1, floors: 5 }], [5.2], [-1.4, { ...wing, bays: 2 }], [0]]);
  s.front(W(4), tops, stone, [[0]]);
  s.front(W(6), tops, stone, [[1], [10.6, wing], [14.6, [[4.8, { ...stone, style: 'tech_strip', bays: 1, floors: 2 }], [H, { ...wing, floors: 3 }]]], [-.6, wing], [0]]);
  s.front(partOf(W(1), 16.2), tops, stone, [[.6], [-.6, wing], [0]]);

  // The tower: paired windows on the long sides, a glass strip and the name of the university at the end.
  const end = W(0), west = joined(W(7), W(8)), east = partOf(W(1), 0, 16.2), foot = [ring[0], ring[1], east.at(16.2), ring[7]], back = wallFrom(east.at(16.2), west.at(0));
  const rows = { ...stone, style: 'tech_tower', bays: 4, floors: 13 }, lobby = { ...stone, style: 'tech_strip', bays: 4, floors: 1 }, slits = { ...stone, style: 'tech_louvre', bay: .42 };
  for (const wall of [west, east]) s.front(wall, [T, T], stone, [[.8], [-.8, [[2.9, lobby], [T, rows]]], [0]]);
  s.front(back, [T, T, H], stone, [[1.4], [-1.4, { ...rows, bays: 2, floors: 8 }], [0]]);
  s.front(end, [LID, LID], stone, [[2.5, { ...bands, floors: 15 }], [5.1, { ...stone, style: 'tech_strip', bays: 1, floors: 15 }, .12], [8.7, { ...bands, floors: 15 }], [9.4, { ...stone, style: 'tech_small', bays: 1, floors: 15 }], [0, { ...bands, floors: 15 }]]);
  s.wall(west, T, LID, slits); s.wall(east, T, LID, slits); s.wall(back, T, LID, slits);
  s.word(end, 5.75, 28.9, 1.75, '인하대학교', { step: [0, -2.05], wide: .15 });
  const cover = { color: '#d7dad6', end: '#efece2', style: 'plain', segments: 8 };
  s.shades([foot], LID);
  s.vault(west, [-.5, 16.7], [-10.7, 1.1], LID, 1.15, cover);
  s.level([block(west, [-.5, 16.7], [-10.7, 1.1])], LID, { up: false, color: '#c9c6bc', open: .6 });
  // The entrance in the corner between tower and wing, and the one people know from the road side.
  s.box(west, [3.6, 9.6], [.04, 1.9], [2.7, 3], { color: '#eceae2', under: true });
  keep(s, batch => fillHitechEntry(batch, { rings: [ring], ...facility }));

  // The roof garden of the wing.
  s.roof([[ring[2], ring[3], ring[4], ring[5], ring[6], ring[7], east.at(16.2)]], H, { color: '#d9d4c8', cap: stone.color });
  for (const [wall, from] of [[W(6), 1.6], [W(3), 2.4]]) for (let u = from, k = 0; u < wall.length - 2; u += 2.1 + (k * 7 % 5) * .32, k++) s.bush(wall.at(u, -1), H, .62 + (k * 5 % 4) * .13, k % 3 ? LEAF : '#8fae55');
  s.coolers(W(3), [6, 20], [-8.4, -6], H);
  s.box(W(3), [26, 31], [-9, -5.4], [H, H + 1.8], { ...stone, lid: { color: '#cfcac0' } });
}

/** 김현태 인하드림센터: cream stone, narrow dark windows between thin dark ledges, a roof terrace to the south. */
export function dream1(s, { rings: [ring] }) {
  const H = 14, W = wallsBy(ring), stone = { color: '#dcd7cb' }, street = W(3), rows = { ...stone, style: 'dream', floors: 7 };
  s.plinth([ring], '#b7b1a4');
  s.core(ring, H - 2, { color: '#5d6462' });
  s.front(street, [H, H + .6], stone, [[.5], [13.4, { ...rows, bays: 8 }], [14.4, { ...stone, style: 'dream_strip', bays: 1, floors: 7 }, -.2], [0]]);
  s.front(W(2), [H, H + .6], stone, [[1.7], [-.5, { ...rows, bays: 4 }], [0]]);
  s.front(W(0), [H, H + .6], stone, [[2.8], [-.6, { ...rows, bays: 4 }], [0]]);
  s.front(W(1), [H, H + .6], stone, [[4.4, { ...rows, bays: 2 }], [5.4, { ...stone, style: 'dream_strip', bays: 1, floors: 7 }, -.2], [-.5, { ...rows, bays: 6 }], [0]]);
  for (let k = 1; k <= 7; k++) s.ledge(ring, k * 2 - .07, k * 2 + .05, .07, { color: '#77726a' });
  // The main roof, one floor below it the terrace with its garden, and the stair house at the corner.
  const cut = 11, main = [ring[3], street.at(cut), W(1).at(W(1).length - cut), ring[2]], low = [street.at(cut), ring[0], ring[1], W(1).at(W(1).length - cut)];
  s.roof([main], H, { color: '#cfc6b4', rim: .6, cap: '#e4dfd3' });
  s.level([low], H - 2, { color: '#d9d2c2' });
  s.wall(wallFrom(street.at(cut), W(1).at(W(1).length - cut)), H - 2, H + .6, { ...stone, style: 'dream_plain', bays: 3 });
  for (const wall of [partOf(street, cut), W(0), partOf(W(1), 0, W(1).length - cut)]) s.wall(wallFrom(wall.at(wall.length, -.3), wall.at(0, -.3)), H - 2, H + .6, stone);
  s.box(W(0), [.3, 3.4], [-3, -.3], [H - 2, H + 1.4], stone);
  s.coolers(W(0), [4.6, 8.4], [-2.8, -.5], H - 2);
  for (const [u, v, r] of [[2, -4.6, .5], [3.1, -5, .6], [4.4, -4.8, .45], [7.6, -4.5, .55], [6.6, -5, .4]]) s.bush(W(0).at(u, v), H - 2, r, r > .5 ? '#c98a3a' : LEAF);
}

/** 현경체육관: a grey metal gable behind a dark, low entrance front. */
export function gym(s, { rings: [ring] }) {
  const W = wallsBy(ring), dark = { color: '#565c61' }, front = W(0), side = W(2), EAVE = 5.3;
  s.plinth([ring], '#a9a9a5');
  s.core(ring, 3.4, { color: '#4a5054' });
  for (const i of [7, 0, 1]) s.rows(W(i), 0, [[2.8, { ...dark, style: 'gym_front', bay: 2.05 }], [3.7, dark]]);
  for (const i of [2, 6]) s.rows(W(i), 0, [[.5, dark], [4.5, { ...dark, style: 'gym_side', bay: 1.7 }], [EAVE, dark]]);
  for (const i of [3, 4, 5]) s.rows(W(i), 0, [[1.6, {}], [2.9, { style: 'small', bay: 2.2 }], [3.7, {}]], { color: '#e6e4dd' });
  // The canopy along the front carries the name of the house in reality.
  s.box(front, [-2, 12.1], [-.2, 1.15], [2.75, 3.75], { color: '#454b50', under: true });
  s.level([[ring[7], ring[0], ring[1], ring[2]]], 3.7, { color: '#777d82', style: 'roof' });
  s.level([[ring[3], ring[4], ring[5], ring[6]]], 3.7, { color: '#d6d7d3', style: 'roof' });
  const wide = 14.3;
  for (const [a, b] of [[side.at(0, -wide), side.at(0)], [side.at(side.length), side.at(side.length, -wide)]]) s.wall(wallFrom(a, b), 3.7, EAVE, { color: '#6b7176', style: 'gym_side', bay: 2.4 });
  s.gable(side, [0, side.length], [-wide, 0], EAVE, 2.7, { color: '#989ea1', end: '#6b7176', over: .35 });
  s.level([block(side, [-.35, side.length + .35], [-wide - .3, .3])], EAVE - .02, { up: false, color: '#565c61', open: .5 });
}

/** C호관, 인하드림센터 2·3관: no photograph shows them well, so they are kept simple. */
export function hallC(s, { rings: [ring] }) {
  const H = 10, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring), rows = { style: 'ribbon', bay: 2.9, floors: 4 };
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  for (const wall of wallsOf(ring)) s.front(wall, tops, white, wall.length > 5 ? [[.6], [-.6, rows], [0]] : [[0]]);
  s.roof([ring], H, { color: PALE });
  s.box(W(1), [6, 9.5], [-5, -1.8], [H, H + 1.6], white);
  s.coolers(W(1), [10.5, 15.5], [-4, -1.6], H);
}
export const dream2 = (s, facility) => dreamPlain(s, facility, 8, 1), dream3 = (s, facility) => dreamPlain(s, facility, 7, 1);
function dreamPlain(s, { rings: [ring] }, H, back) {
  const tops = [H, H + RIM], stone = { color: '#e6e0d3' }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  for (const wall of wallsOf(ring)) s.front(wall, tops, stone, wall.length > 4 ? [[.5], [-.5, { style: 'dream_plain', bay: 1.9, floors: 3 }], [0]] : [[0]]);
  s.roof([ring], H, { color: '#d8d6cf' });
  s.coolers(W(back), [.6, 3], [-3, -1], H);
}

/** 제2생활관: grey plaster over a stone base, single windows, glazed stairs at the two bends. */
export function dorm2(s, { rings: [ring] }) {
  const H = 17, tops = [H, H + RIM], plaster = { color: '#d3cfc1' }, base = { color: '#e9e0df' };
  s.plinth([ring], '#b9b4ab');
  s.core(ring, H - .1, { color: '#7f8683' });
  const rows = [[4.8, { ...base, style: 'dorm_tall', bay: 1.75, floors: 2 }], [4.95, { color: '#6f726f' }], [H, { style: 'dorm_tall', bay: 1.75, floors: 5 }]];
  for (const wall of wallsOf(ring)) {
    if ([3, 4, 8, 10].includes(wall.index)) s.front(wall, tops, plaster, [[0, [[1.2, base], [16.2, { style: 'dorm_bands', bays: 1, floors: 14 }], [H, {}]]]]);
    else s.front(wall, tops, plaster, wall.length > 5 ? [[.4, [[4.8, base], [4.95, { color: '#6f726f' }], [H, {}]]], [-.4, rows], [0, [[4.8, base], [4.95, { color: '#6f726f' }], [H, {}]]]] : [[0]]);
  }
  s.roof([ring], H, { color: '#d9d7cd' });
  const W = wallsBy(ring);
  s.box(W(2), [1, 5], [-5.4, -2], [H, H + 2], plaster); s.box(W(5), [7, 10.5], [-5, -2], [H, H + 2], plaster);
  s.coolers(W(2), [7, 14], [-4.8, -2.4], H);
}
