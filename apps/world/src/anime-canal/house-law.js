import { inward, wallsOf } from './building-shapes.js';
import { hillWalls, spread } from './hill-walls.js';
import { FOOT, RIM, wallsBy, WHITE } from './house-kit.js';
import { HALLS, LAW_LINE, LAW_RAIL, LAW_RAILS, RAMP, STAIRS, STAIRS_FOOT } from './law-front.js';

// 로스쿨관. Its front was measured in two aerial photographs, the rear follows them loosely.

const PANEL = { color: '#f1f3f2', style: 'slabs', bay: 1.24, tall: .85 }, GREEN = '#5fbd8c', DECK = '#3f8a63', WOOD = '#84504a', STEP = '#d3d5d1', RISER = '#aeb2af';

/**
 * Four floors in white panels under a green roof. Two halls of green glass, three
 * floors high, stand before the road with the entrance between them; on their roof
 * lies a terrace with wooden tables behind a white pergola.
 */
export function lawSchool(s, { rings: [ring] }) {
  const H = 10.15, DECKS = 7.6, tops = [H, H + RIM], halls = [DECKS, DECKS + .55], white = { color: WHITE }, W = wallsBy(ring), L = LAW_LINE;
  const a = W(19).at(-1.5), b = W(25).at(2.3), main = [...ring.slice(0, 20), a, b, ...ring.slice(26)], M = wallsBy(main), front = ring.slice(19, 27).concat([b, a]);
  s.plinth([ring], FOOT);
  s.core(main, H - .1); s.core(front, DECKS - .1);

  // The long sides: small square windows in groups of four, one above the other.
  const rows = bays => ({ ...PANEL, style: 'law', bays, floors: 4 }), slits = { ...PANEL, style: 'law', bays: 1, floors: 4 };
  s.front(W(13), tops, PANEL, [[.55], [7, rows(4)], [7.9], [14.3, rows(4)], [-.5, rows(1)], [0]]);
  s.front(W(31), tops, PANEL, [[.55], [2.1, rows(1)], [2.9], [9.3, rows(4)], [10.2], [-.5, rows(4)], [0]]);
  for (const wall of wallsOf(main)) {
    const { index, length } = wall;
    if (index > 18 && index < 22) {                         // the fourth floor stands back behind the terrace
      const band = [[DECKS + .3, PANEL], [H - .3, { ...PANEL, style: 'law_glass', bay: 1.2, floors: 1 }], [H, PANEL]];
      s.front(wall, [...tops, DECKS], PANEL, length > 3 ? [[.6], [-.6, band], [0]] : [[0]]);
    } else if (![13, 31].includes(index)) s.front(wall, tops, PANEL, index === 14 ? [[.6], [1.5, slits], [0]] : index === 18 || length < 3 ? [[0]] : [[.5], [-.5, { ...PANEL, style: 'law', bay: 1.7, floors: 4 }], [0]]);
  }

  // The halls of glass in white frames, and the wall of the doors between them.
  const glass = { ...white, style: 'law_glass', bay: 1.2, floors: 3 }, pane = [[.3, white], [DECKS - .06, glass]];
  for (const i of [19, 21, 23, 25]) s.front(W(i), halls, white, W(i).length > .7 ? [[.12], [-.12, [[.3, white], [DECKS - .06, { ...glass, bays: 1 }]]], [0]] : [[0]]);
  for (const i of [20, 24]) s.front(W(i), halls, white, [[.2], [-.2, pane], [0]]);
  s.front(W(22), halls, white, [[0, [[STAIRS.high, white], [3.1, { ...white, style: 'law_door', bay: 1.23 }], [DECKS - .06, { ...white, style: 'law_glass', bay: 1.23, floors: 2 }]]]]);

  // The terrace on their roof: a parapet, green floor, tables, conifers in pots.
  s.shades([front], DECKS + .55); s.level([front], DECKS, { color: DECK });
  for (let i = 19; i < 26; i++) s.box(W(i), [0, W(i).length], [-.24, 0], [DECKS, DECKS + .55], { ...white, open: .85, walls: wall => wall.index === 0 ? null : {}, lid: { color: '#f7f8f6' } });
  for (const u of [-5.7, -3.5, -1.4, 6.2, 8.3, 10.5]) {
    s.box(L, [u - .42, u + .42], [.02, .4], [DECKS + .34, DECKS + .39], { color: WOOD, under: true });
    for (const v of [-.2, .5]) s.box(L, [u - .42, u + .42], [v, v + .14], [DECKS + .18, DECKS + .22], { color: WOOD });
    s.box(L, [u - .05, u + .05], [-.12, .56], [DECKS, DECKS + .34], { color: '#5e6266', lid: false });
  }
  for (const u of [-.5, 5.4, 11.9]) { s.box(L, [u - .17, u + .17], [.36, .7], [DECKS, DECKS + .3], { color: '#a8624f' }); s.bush(L.at(u, .53), DECKS + .28, .2, '#b7a94a'); s.bush(L.at(u, .53), DECKS + .5, .13, '#c4b552'); }
  // The pergola: a beam on posts all along it, with crossbeams to the wall behind.
  s.box(L, [-6.55, 9.65], [-1.06, -.7], [9.12, 9.56], { ...white, under: true });
  for (let k = 0; k < 7; k++) {
    const u = -6.25 + k * 2.6;
    s.box(L, [u - .17, u + .17], [-1.05, -.71], [DECKS, 9.12], { ...white, lid: false });
    s.box(L, [u - .13, u + .13], [-1.62, -1.05], [9.18, 9.5], { ...white, under: true });
  }

  // The roof, its stair house, and coolers.
  s.roof([main], H, { color: GREEN, cap: '#f4f6f5' });
  const top = 12.3, house = { ...PANEL, lid: { color: '#e3e8e4' } };
  s.box(L, [-5.9, -2.2], [-8.6, -2.7], [H, top], house); s.box(L, [-5.1, -4.5], [-2.72, -2.66], [H + .7, H + 1.4], { color: '#35716f' });
  s.box(W(13), [1.6, 4.6], [-6.4, -3.2], [H, H + 1.5], house); s.box(W(31), [12.2, 15.2], [-6.2, -3.4], [H, H + 1.5], house);
  s.coolers(W(13), [6, 12.4], [-3, -.8], H); s.coolers(W(31), [4, 11], [-3, -.8], H);

  // The canopy over the doors: dark green, bent like a leaf, with a white rim.
  const side = inward(L, L.length, 1.55, 0), leaf = [[0, 3.42], [.3, 3.62], [.75, 3.76], [1.55, 3.78]].reverse();
  s.plate(side, leaf, .05, [-L.length - 1, 0], { top: { color: '#3c7466', style: 'seam', size: [.6, 1] }, under: { color: '#d9e2dd', open: .7 }, rim: { color: WHITE } });

  // Stairs along the whole entrance, a ramp beside them, white railings.
  const { from, to, top: edge, step, count, high } = STAIRS, tread = high / count, { slab, rail, put } = hillWalls(s, L, () => 0);
  for (let k = 0; k < count; k++) s.box(L, [from, to], [k ? edge - .05 : 0, edge + step * k], [-.5, high - tread * k], { color: RISER, open: .9, lid: { color: STEP } });
  const [r0, r1] = RAMP.sides, slope = LAW_RAILS[0].level;
  s.face([put(RAMP.from, r0 - .2, .01), put(from, r0 - .2, high), put(from, r1, high), put(RAMP.from, r1, .01)], [0, 1, 0], { color: '#c3c7c5' });
  slab([[RAMP.from, r1], [from, r1]], .06, () => -.5, u => slope(u) + .1, { color: '#e2e5e2' });
  slab([[from, r1], [from, STAIRS_FOOT]], .06, () => -.5, () => high + .1, { color: '#e2e5e2' });
  slab([[to, HALLS], [to, STAIRS_FOOT]], .06, () => -.5, (_, v) => v > edge + .1 ? .3 : high + .1, { color: '#e2e5e2' });
  for (const { line, level } of LAW_RAILS) rail(spread(line, 1.3), (u, v) => level(u, v) + .1, LAW_RAIL - .1);
}
