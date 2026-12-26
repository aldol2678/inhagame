import { fillHitechEntry } from '../hitech-entry-geometry.js';
import { block, joined, moved, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { HALL_C, HITECH_PORCH, HITECH_SHAFT } from './house-annexes.js';
import { FOOT, keep, railing, RIM, wallsBy } from './house-kit.js';

// 하이테크센터, 김현태 인하드림센터, 현경체육관, C호관, 인하드림센터 2·3관, 제2생활관.

/** The trees of a roof garden: a small fir, and a pine with a broad crown in two clouds. */
export function fir(s, { x, z }, y, radius, high, color) {
  const long = Math.hypot(radius, high), on = k => { const a = k * Math.PI / 3; return [Math.cos(a), Math.sin(a)]; };
  const lean = ([i, j]) => [i * high / long, radius / long, j * high / long], put = ([i, j]) => [x + i * radius, y, z + j * radius];
  for (let k = 0; k < 6; k++) s.face([put(on(k)), put(on(k + 1)), [x, y + high, z]], [lean(on(k)), lean(on(k + 1)), lean(on(k + .5))], { color, style: 'roof' });
}
function pine(s, wall, u, v, y, radius, high, color) {
  s.post(wall, u, v, [y, y + high * .7], .07, { color: '#7f6c57', sides: 5, lid: false });
  s.bush(wall.at(u - radius * .38, v - .1), y + high * .42, radius * .62, color); s.bush(wall.at(u + radius * .36, v + .14), y + high * .5, radius * .6, color);
}

/**
 * 하이테크센터: a tower of fifteen floors before a wing of six, read off two aerial photographs.
 * The windows of the wing stand in groups of three. A frame of stone rises over the
 * garden on its roof and comes down to the ground at the western end.
 */
export function hitech(s, { rings: [ring], ...facility }) {
  const H = 12, DECK = 11.5, T = 27.6, EAVE = 29.65, BEAM = 14.3, tops = [H, H + .1], W = wallsBy(ring);
  const stone = { color: '#e5d8ca' }, pale = { color: '#f1ebe1' }, white = { color: '#f3f3ee' };
  const pairs = (bays, floors = 1) => ({ style: 'tech_pair', bays, floors }), tall = (bays, floors = 2) => ({ style: 'tech_tall', bays, floors }), glass = (bays, floors = 1) => ({ style: 'tech_strip', bays, floors });
  const six = [[3.8, pairs(6, 2)], [7.6, tall(3)], [11.4, { style: 'tech_wing', bays: 3, floors: 2 }]], hall = [[2.5, {}], [7.55, glass(2, 3)], [7.6, {}], six[2]];
  /** Groups of windows, each in a field of 4.3, with a slim pier between them. */
  const groups = (first, many, over = -1) => [[first], ...Array.from({ length: many }, (_, k) => [[first + 4.5 * k + 4.3, k === over ? hall : six], [first + 4.5 * (k + 1)]]).flat()];
  s.plinth([ring], '#d8ccbf', -2.6);          // before the narrow end of the tower the ground lies a floor lower
  // The glass of two floors stands over the entrance that people know; the corner by the tower steps back.
  const front = W(6), recess = 33.25, back = -1.9, side = W(5), notch = [front.at(recess), front.at(recess, back), front.at(front.length, back)];
  s.core([...ring.slice(0, 7), ...notch, ...ring.slice(7)], DECK - .1, { color: '#6f7876' });
  s.front(front, tops, stone, [...groups(1.75, 7, 1), [0, [[11.4, tall(1, 6)]], back]]);
  s.front(W(3), tops, stone, [...groups(2.8, 9), [0]]);
  s.front(W(2), tops, stone, [[2.15], [6.45, six], [0]]);
  s.front(partOf(W(1), 16.2), tops, stone, [[1.65], [5.95, six], [0]]);
  s.front(W(4), tops, stone, [[0]]);
  s.front(side, tops, stone, [[7.7], [8.9, [[11.4, tall(1, 6)]], -.5], [11.2], [12.3, { style: 'tech_small', bays: 1, floors: 6 }], [0]]);

  // The tower: single columns of windows, then groups of three between thick posts, and glass over its door.
  const end = W(0), west = joined(W(7), W(8)), east = partOf(W(1), 0, 16.2), foot = [ring[0], ring[1], east.at(16.2), ring[7]], north = wallFrom(east.at(16.2), west.at(0));
  const floors = bays => [[2.25, pairs(bays * 2)], [4, pairs(bays * 2)], [7.52, tall(bays)], [26.85, { style: 'tech_row', bays, floors: 11 }]];
  const door = [[2.4, glass(2)], [3.1, {}], [7.45, glass(2, 3)], [7.52, {}], floors(3)[3]], post = [pale, .1];
  s.front(west, [T, T], stone, [[.44], [1.52, floors(1)], [2.94], [3.97, floors(1)], [4.31], [7.94, floors(3)], [8.23, ...post], [11.9, door], [12.2, ...post], [15.95, floors(3)], [0]]);
  s.front(east, [T, T], stone, [[.25], [4, floors(3)], [4.3, ...post], [7.97, floors(3)], [8.26, ...post], [11.89, floors(3)], [12.23], [13.26, floors(1)], [14.68], [15.76, floors(1)], [0]]);
  s.front(north, [T, T, H], stone, [[1.4], [-1.4, { style: 'tech_row', bays: 5, floors: 9 }], [0]]);
  // The narrow end: bands of two tones, a loggia under the roof, the shaft of the lifts in glass, small windows by the corner.
  const bands = top => [[2.25, {}], [top, { style: 'tech_stone', bays: 1, floors: 15 }]], slit = [EAVE, { color: '#5d6461' }];
  s.front(end, [EAVE, EAVE], stone, [[.66, bands(EAVE)], [2.9, [...bands(28), [EAVE, glass(1)]]], [5.08, bands(EAVE)], [9.33, [...bands(29.25), slit]], [9.78, [[2.25, {}], [28.6, { style: 'tech_small', bays: 1, floors: 15 }], [29.25, {}], slit]], [0, [...bands(29.25), slit]]]);
  s.box(end, HITECH_SHAFT.us, [0, HITECH_SHAFT.out - .05], [0, HITECH_SHAFT.high], { ...white, walls: () => [[28.65, { ...white, ...glass(1, 16) }], [29, white]] });
  for (const u of [3.35, 5]) s.box(end, [u, u + .13], [1.59, 1.72], [0, 28.9], white);
  s.word(end, 7.72, 27.7, 1.4, '인하대학교', { step: [0, -1.62], color: '#87a3c4', wide: .14 });
  // Its head: a step at the northern end, louvres, and a thin roof that arches across the narrow side.
  s.roof([foot], T, { rim: .12, wide: .2, cap: stone.color, color: '#cfc8bd' });
  s.box(west, [1.5, 4.15], [-9.9, 0], [T, 29.1], stone);
  s.box(west, [4.15, 16], [-9.7, -.2], [T, EAVE], { ...stone, lid: false, walls: wall => [[EAVE, { ...stone, style: 'tech_louvre', bays: Math.round(wall.length / 1.32) }]] });
  s.shades([foot], EAVE);
  s.vault(west, [3, 16.9], [-9.6, .45], EAVE, .88, { color: '#d9dcd9', end: '#efece2', style: 'plain', segments: 8 });
  s.level([block(west, [3, 16.9], [-9.6, .45])], EAVE, { up: false, color: '#c9c6bc', open: .6 });
  // A porch of glass under a flat canopy, and the entrance that people know.
  s.box(west, [6.17, 12.84], [.04, 1.9], [2.2, 2.52], { color: '#eceae2', under: true });
  s.box(west, HITECH_PORCH.us, [0, HITECH_PORCH.out], [0, 2.2], { ...white, lid: false, walls: wall => [[2.2, { ...white, ...glass(wall.length > 2 ? 2 : 1) }]] });
  keep(s, batch => fillHitechEntry(batch, { rings: [ring], ...facility }));

  // The garden on the wing: a hedge and pines behind the parapet, and the beam of stone on its posts.
  s.roof([[ring[2], ring[3], ring[4], ring[5], ring[6], ...notch, ring[7], east.at(16.2)]], DECK, { color: '#d9d4c8', cap: stone.color, rim: .6, wide: .3 });
  s.box(front, [5.4, recess - .5], [-.95, -.4], [DECK, 12.4], { color: '#5f8a48' });
  s.box(front, [5.4, recess - .5], [-.36, -.32], [12.62, 12.67], white);
  for (const [u, v, radius, high] of [[6.6, -2, .85, 1.9], [16.3, -2.2, .6, 1.4], [29.4, -2, .6, 1.4]]) fir(s, front.at(u, v), DECK + .1, radius, high + .5, '#5d8646');
  for (const [u, v, radius, high, color] of [[8.9, -2.2, 1.55, 2.3, '#79a24f'], [13.3, -2.4, 1.65, 2.6, '#557f45'], [20.2, -2.3, 1.75, 2.2, '#6c974b'], [26.5, -2.4, 1.6, 2.6, '#557f45'], [32, -2.6, 1.3, 2.1, '#c5a94c']]) pine(s, front, u, v, DECK, radius, high, color);
  s.box(front, [0, recess], [-6.5, -5.8], [13.15, BEAM], { ...stone, under: true }); s.box(side, [0, 7.7], [-.9, 0], [H, BEAM], stone);
  for (let k = 0; k < 7; k++) s.box(front, [6.02 + 4.5 * k, 6.28 + 4.5 * k], [-6.3, -6.04], [DECK, 13.15], { ...white, lid: false });
  s.box(front, [10.7, 15.1], [-9.4, -6.52], [DECK, 13.15], { color: '#8f8c86', lid: { color: '#cfcac0' } });
  s.box(front, [.6, 4.6], [-3.4, -1.2], [DECK, DECK + .3], white); s.coolers(front, [.8, 4.5], [-3.2, -1.4], DECK + .3);
  s.coolers(W(3), [6, 20], [-5.4, -3], DECK);
}

/**
 * 김현태 인하드림센터: pale stone between dark lines, slits of blue glass from line to
 * line, a ground floor of glass. In the south a strip of glass parts a blind block
 * from the rest; its walls rise above the roof and hide the machines there.
 */
export function dream1(s, { rings: [ring] }) {
  const FLOOR = 2, DECK = 12, EAVE = 12.65, HIGH = 14.1, [south, east, north, street] = [0, 1, 2, 3].map(wallsBy(ring));
  const stone = { color: '#dfdbd4' }, cap = '#efece4', brown = { color: '#9a6a45' }, slit = { style: 'dream_slot', bays: 1 }, glass = { style: 'dream_glass' }, half = .29;
  const block1 = 13.8, block2 = 14.95, main = 10.75, high = 3.3, bays = many => ({ style: 'dream_slit', bays: many, floors: 5 });
  /** Strips of wall with a slit in the middle of every given place. */
  const slots = (places, floors) => places.flatMap(u => [[u - half], [u + half, { ...slit, floors }]]);
  s.plinth([ring], '#b3ada3');
  s.core(ring, DECK - .1, { color: '#4d5659', in: 1.35 });
  // The five upper floors, and what stands from the ground to the top.
  s.front(street, [DECK, EAVE, FLOOR], stone, [[.02], [13.3, bays(8)], [block1], [0, null]]);
  s.front(street, [DECK, EAVE - .1], stone, [[block1, null], [block2, { ...glass, bays: 1, floors: 6 }, -.35], [0, null]]);
  s.front(street, [HIGH, HIGH], stone, [[block2, null], [0]]);
  s.front(south, [DECK, HIGH], stone, [...slots([.68, 2.57, 4.4, 6.19, 7.5], 6), [0]]);
  s.front(east, [HIGH, HIGH], stone, [[high], [0, null]]);
  s.front(east, [DECK, EAVE, FLOOR], stone, [[high, null], [16.5, bays(8)], [0]]);
  s.front(north, [DECK, EAVE, FLOOR], stone, [[1.68], [0, bays(4)]]);
  // The ground floor: glass below a beam along the street, the door in the north under the corner, another one to the yard.
  s.wall(partOf(street, 0, block1, -.45), 0, 1.55, { ...stone, ...glass, bay: 1.2 });
  s.wall(partOf(street, 0, block1), 1.55, FLOOR, { color: '#b5b0a8' });
  s.level([block(street, [0, block1], [-.45, 0])], 1.55, { up: false, ...stone, open: .6 });
  s.box(street, [7.4, 9.35], [0, .5], [1.5, 1.64], { color: cap, under: true });
  s.front(north, [FLOOR, FLOOR], stone, [...slots([2.55], 1), [4], [6.1, brown, -1], [0, { ...glass, bays: 2 }, -.75]]);
  s.box(north, [4.3, 5.9], [-.4, -.28], [1.86, 1.93], { color: '#ffffff', under: true });
  s.front(east, [FLOOR, FLOOR], stone, [[high, null], [3.7], [9.7, [[.7, {}], [1.9, { ...glass, bays: 5 }]]], [10.1], [13.7, brown, -.9], ...slots([15.67], 1), [0]]);
  s.box(east, [11.2, 12.7], [-.9, -.82], [0, 1.65], { ...stone, ...glass, bays: 2 });
  for (const [wall, us, deep] of [[north, [4, north.length], 1], [east, [10.1, 13.7], .9]]) s.level([block(wall, us, [-deep, 0])], FLOOR, { up: false, color: '#f3e9dd', style: 'slabs', open: .7 });
  const notched = [ring[3], street.at(block1), street.at(block1, -.35), street.at(block2, -.35), street.at(block2), ring[0], ring[1], ring[2]];
  for (let y = FLOOR; y <= DECK; y += FLOOR) s.ledge(notched, y - .08, y + .06, .06, { color: '#75706a' });

  // The great roof, and behind it a terrace with shrubs, the stair house and the machines.
  const cut = east.length - main, back = [street.at(main), east.at(cut)], rail = (wall, from, to, top) => s.box(wall, [from, to], [-.26, -.005], [DECK, top], { ...stone, lid: { color: cap } });
  s.roof([[ring[3], back[0], back[1], ring[2]]], DECK + .1, { color: '#d3cabb', rim: EAVE - DECK - .1, cap });
  s.wall(wallFrom(back[0], back[1]), DECK, EAVE, stone);
  s.level([[back[0], ring[0], ring[1], back[1]]], DECK, { color: '#dad6cd', style: 'slabs' });
  rail(street, main, block1, EAVE); rail(east, high, cut, EAVE); rail(east, 0, high, HIGH); rail(south, 5.2, south.length - .26, HIGH);
  s.box(street, [block2, street.length - .005], [-5.2, -.005], [DECK, HIGH], { ...stone, lid: false });
  s.roof([block(street, [block2, street.length], [-5.2, 0])], HIGH - .35, { color: '#d3cabb', rim: .35, cap, shade: .5 });
  s.shades([[back[0], ring[0], ring[1], back[1]]], EAVE);
  s.coolers(south, [5.35, 8.6], [-2.75, -.35], DECK, { step: 1.1, size: .92 });
  s.coolers(street, [12.3, 14.3], [-5.6, -5], DECK, { step: .68, size: .56, high: .6 });
  const soil = { color: '#8d6f4e' };
  s.level([block(street, [main + .05, 13.6], [-8.6, -5.9])], DECK + .02, soil); s.level([block(street, [main + .05, main + .45], [-5.9, -.3])], DECK + .02, soil);
  for (const [u, v, r, color] of [[11.4, -8, .5, '#c99a35'], [12.4, -7.7, .55, '#a9803a'], [13, -6.6, .45, '#d2ab3c'], [11.5, -6.7, .5, '#93914a'], [11, -5, .24, '#d2ab3c'], [11, -3.6, .22, '#a9973f'], [11, -2.2, .24, '#c99a35'], [11, -.9, .26, '#d2ab3c']]) s.bush(street.at(u, v), DECK, r, color);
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

/**
 * C호관: built into the slope behind 학생회관. Its flat white roof lies little higher than
 * the lane on the one side; the yard on the other side is a storey lower, and there
 * dark windows stand in a row under the edge. No photograph shows the wall to the lane.
 */
export function hallC(s, { rings: [ring] }) {
  const H = HALL_C.roof, LOW = -3.75, W = wallsBy(ring), white = { color: '#eceff0' }, row = bays => [[-.85, {}], [.05, { style: 'tech_strip', bays }], [H, {}]];
  s.front(W(4), [H, H, LOW], white, [[.3], [3.3, row(2)], [3.5], [5.4, row(1)], [0]]);
  s.front(W(3), [H, H, LOW], { color: '#d3d8da' }, [[.9], [4.4, row(2)], [5.2], [8.7, row(2)], [0]]);
  for (const i of [0, 1, 2]) s.wall(W(i), LOW, H, white);
  s.roof([ring], H, { rim: .08, wide: .24, cap: '#f6f7f6', color: '#eef0f0' });
  railing(s, [...moved(ring, -.12), moved(ring, -.12)[0]], H + .08);
  for (const u of [8.4, 9.2, 10.1, 12.2, 13.8]) s.box(W(1), [u, u + .3], [-1.6, -1.3], [H, H + .22], { color: '#b9bfc0' });
  s.coolers(W(4), [.5, 1.4], [-1.3, -.4], H); s.coolers(W(4), [8, 8.9], [-1.4, -.5], H);
}

/** 인하드림센터 2·3관: no photograph shows them well, so they are kept simple. */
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
