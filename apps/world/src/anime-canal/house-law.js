import { block, inward, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { LAW_COURT } from './house-annexes.js';
import { hillWalls, spread } from './hill-walls.js';
import { FOOT, RIM, wallsBy, WHITE } from './house-kit.js';
import { fir } from './houses-east.js';
import { HALLS, LAW_LINE, LAW_RAIL, LAW_RAILS, RAMP, STAIRS, STAIRS_FOOT } from './law-front.js';

// 로스쿨관. Its front was measured in two aerial photographs, its rear and the court between its wings in a third.

const PANEL = { color: '#f1f3f2', style: 'slabs', bay: 1.24, tall: .85 }, GREEN = '#96dba8', DECK = '#3f8a63', WOOD = '#84504a', STEP = '#d3d5d1', RISER = '#aeb2af', RAW = { color: '#ddd8cc' }, H = 10.15;

/** Groups of four slits on every floor, at a rhythm of 4.4, one above the other: pale blinds above, dark panes on the lowest floor. */
const GROUP = { wide: 3.15, gap: 1.25, low: 1.42, first: 3.55, high: 9.94 }, slits = bays => [[1.86, PANEL], [3.3, { ...PANEL, style: 'stu_slot', bays, floors: 1 }], [GROUP.first, PANEL], [GROUP.high, { ...PANEL, style: 'law', bays, floors: 3 }], [H, PANEL]];
function groups(length) {
  const many = Math.max(1, Math.round((length - .4) / (GROUP.wide + GROUP.gap))), step = length / many, wide = Math.min(GROUP.wide, step - .5), rows = slits(Math.max(1, Math.round(wide / .79)));
  return [...Array.from({ length: many }, (_, k) => [[(k + .5) * step - wide / 2], [(k + .5) * step + wide / 2, rows]]).flat(), [0]];
}

/** The walls of the two frames, by the edge of the outline: where their balconies begin and end, null for none. */
const FRAMES = { 1: [0, 0], 2: [0, -1.06], 3: [0, null], 9: [0, null], 10: [.93, 0], 11: [0, 0] };

/** The court between the wings, one floor up: brick, two planters, a row of clipped conifers behind the wall that closes it. */
function court(s, ring) {
  const back = wallFrom(ring[6], ring[7]), { from, to, floor, top } = LAW_COURT, white = { color: WHITE }, brick = { color: '#8f5145' };
  s.level([block(back, [0, back.length], [from, to])], floor, { color: '#b27a60', style: 'slabs', size: [.9, .9] });
  // The hall before the wall of glass: a flat roof with a round light, doors under its beam.
  s.box(back, [0, back.length], [0, from], [-1, 3.9], { ...PANEL, lid: { color: '#cdd2cd', style: 'roof' }, walls: ({ index }) => index ? null : [[floor, PANEL], [2.95, { ...white, style: 'law_door', bays: 6 }], [3.9, PANEL]] });
  s.post(back, 2.1, from * .5, [3.9, 4], .62, { color: '#e3e7e3', sides: 10, lid: '#eef1ee' });
  // The wall towards the road, and what stands before it.
  s.box(back, [0, back.length], [to - .2, to], [-1, top], { ...RAW });
  for (let u = .6; u < back.length - .2; u += .88) fir(s, back.at(u, to - .62), floor, .3, .98, u % 2 < 1.2 ? '#3d4a33' : '#4d5a36');
  for (const [us, vs] of [[[2, 4.2], [6.3, 8.2]], [[5.6, 7.8], [4.2, 6.1]]]) {
    s.box(back, us, vs, [floor, floor + .36], { ...brick, lid: { color: '#6a3a34' } });
    for (const [a, b, r] of [[.28, .3, .42], [.72, .4, .38], [.42, .75, .4]]) s.bush(back.at(us[0] + (us[1] - us[0]) * a, vs[0] + (vs[1] - vs[0]) * b), floor + .3, r, a > .5 ? '#7d3a34' : '#8a4238');
  }
  s.box(back, [.35, .8], [4.6, 6.4], [floor + .2, floor + .3], { color: WOOD, under: true });
}

/**
 * Four floors in white panels under a green roof. Two halls of green glass, three
 * floors high, stand before the road with the entrance between them; on their roof
 * lies a terrace with wooden tables behind a white pergola. Behind them two wings
 * run back on either side of a court, each with a frame of balconies at its end.
 */
export function lawSchool(s, { rings: [ring] }) {
  const DECKS = 7.6, tops = [H, H + RIM], halls = [DECKS, DECKS + .55], white = { color: WHITE }, W = wallsBy(ring), L = LAW_LINE;
  const a = W(19).at(-1.5), b = W(25).at(2.3), main = [...ring.slice(0, 20), a, b, ...ring.slice(26)], M = wallsBy(main), front = ring.slice(19, 27).concat([b, a]);
  s.plinth([ring], FOOT);
  s.core(main.filter((_, i) => ![2, 3, 10, 11].includes(i)), H - .1); s.core(front, DECKS - .1);

  // Slender windows in groups along the sides. The blocks at either end of the front are blank but for a small window on every floor beside the glass.
  for (const wall of wallsOf(main)) {
    const { index, length } = wall;
    if (index > 18 && index < 22) {                         // the fourth floor stands back behind the terrace
      const band = [[DECKS + .3, PANEL], [H - .3, { ...PANEL, style: 'law_glass', bay: 1.2, floors: 1 }], [H, PANEL]];
      s.front(wall, [...tops, DECKS], PANEL, length > 3 ? [[.6], [-.6, band], [0]] : [[0]]);
    } else if (index === 6) {                              // the wall of glass at the back of the court
      s.front(wall, tops, PANEL, [[0, [[4.2, PANEL], [9.2, { ...PANEL, style: 'law_glass', bays: 6, floors: 3 }], [H, PANEL]]]]);
    } else if (index === 5 || index === 7) {
      const ends = [[.85, 4], [5.15, 8.3], [9.45, 12.6], [13.1, 13.5, 1], [14.3, 14.7, 1]].map(([from, to, bays = 4]) => index === 5 ? [from, to, bays] : [length - to, length - from, bays]).sort((p, q) => p[0] - q[0]);
      s.front(wall, tops, PANEL, [...ends.flatMap(([from, to, bays]) => [[from], [to, slits(bays)]]), [0]]);
    } else if (index in FRAMES) {
      // The frames of bare concrete: a broad pier, open to the other side, balconies between a deep beam and the ground.
      const open = [[1.7, RAW], [9.5, { ...RAW, style: 'law_balcony', bays: length > 1 ? 2 : 1, floors: 4 }], [H, RAW]], [from, to] = FRAMES[index];
      s.front(wall, tops, RAW, [...(from ? [[from]] : []), ...(to === null ? [] : [[to, open]]), ...(to === 0 ? [] : [[0]])]);
    } else s.front(wall, tops, PANEL, index === 18 || index === 22 || length < 3 ? [[0]] : groups(length));
  }
  for (const part of [partOf(W(18), -.46, -.08, .02), partOf(W(26), .08, .46, .02)]) for (let k = 0; k < 4; k++) s.wall(part, 1.62 + 2.1 * k, 2.56 + 2.1 * k, { color: '#3c6462' });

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
  // The pergola: a beam and a rail on posts all along it, with crossbeams to the wall behind.
  s.box(L, [-6.55, 9.65], [-1.06, -.7], [9.16, 9.6], { ...white, under: true }); s.box(L, [-6.55, 9.65], [-.96, -.8], [8.5, 8.64], { ...white, under: true });
  for (let k = 0; k < 8; k++) {
    const u = -6.38 + k * 2.266;
    s.box(L, [u - .17, u + .17], [-1.05, -.71], [DECKS, 9.16], { ...white, lid: false });
    s.box(L, [u - .13, u + .13], [-1.62, -1.05], [9.22, 9.54], { ...white, under: true });
  }

  // The roof and its two stair houses, the western one open above the coolers inside.
  s.roof([main], H, { color: GREEN, cap: '#f4f6f5' });
  const top = 12.5, DEEP = [-8.2, -3.6];
  for (const [us, floor] of [[[-5.95, -2], GREEN], [[7.26, 11.1], '#566474']]) {
    s.box(L, us, DEEP, [H, top], { ...PANEL, lid: false });
    s.roof([[[us[0], DEEP[1]], [us[1], DEEP[1]], [us[1], DEEP[0]], [us[0], DEEP[0]]].map(p => L.at(...p))], top, { color: floor, rim: .4, wide: .2, cap: '#f4f6f5' });
  }
  for (const u of [8, 9.3]) s.box(L, [u, u + .95], [-6.4, -4.2], [top - .4, top + .06], { color: '#c3a79c', lid: { color: '#d8c3ba' } });
  // Beside them a cooling tower on legs, a row of coolers along the court and the pipes to them.
  s.box(L, [-6.3, -4], [-9.65, -8.35], [H + .3, H + 1.6], { color: '#eceadf', under: true, lid: { color: '#d3cbb8' } });
  s.post(L, -5.1, -9, [H + 1.6, H + 1.72], .46, { color: '#a99f89', sides: 8, lid: '#7d7464' });
  s.coolers(L, [7.5, 8.4], [-13.6, -11.4], H, { step: .62, size: .44, high: .6 });
  for (const [u, v, w, d, high] of [[8.3, -9.9, 1.5, .5, .5], [10.1, -9.7, .7, .7, .62]]) s.box(L, [u, u + w], [v, v + d], [H, H + high], { color: '#dfe2df', lid: { color: '#c9cdc9' } });
  s.word(W(13), .9, 10.38, .74, '법학전문대학원', { step: [.92, 0], color: '#33466b', wide: .12 });

  // The base along the outer wall stands out, with long windows of the floor below the ground.
  s.box(W(13), [0, W(13).length], [0, .1], [-1, 1.1], { color: '#e2e0d8' });
  for (let k = 0; k < 4; k++) for (const u of [.9, 2.7]) s.wall(partOf(W(13), k * 4.2 + u, k * 4.2 + u + 1.15, .115), .36, .78, { color: '#48555a' });
  court(s, ring);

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
