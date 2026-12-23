import { buildDorm1EntranceDetail } from '../dorm1-detail-geometry.js';
import { block, inward, joined, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { FOOT, keep, MINT, PALE, RIM, wallsBy, WHITE } from './house-kit.js';

// 서호관, 나빌레관, 로스쿨관, 학군단, 평생교육관, 제1생활관.

/** 서호관: pink panels between white uprights, a gabled stair tower with a green glass strip. */
export function westHall(s, { rings: [ring] }) {
  const H = 11, TOP = 10.1, tops = [TOP, H + RIM], pink = { color: '#e3c4b6' }, white = { color: WHITE }, W = wallsBy(ring), front = W(4);
  s.plinth([ring], '#c3ab9f');
  s.core(ring, H - .1);
  const rows = bays => [[.45, pink], [TOP, { ...pink, style: 'west_pink', bays, floors: 4, top: 10.1, eave: .06 }]];
  const run = (wall, from, to) => {
    const pairs = Math.max(1, Math.round((to - from) / 3.7));
    for (let k = 1; k < pairs; k++) { const u = from + (to - from) * k / pairs; s.box(wall, [u - .17, u + .17], [-.05, .13], [0, TOP], { ...white, lid: false }); }
    return [to, rows(pairs * 2), 0, white];
  };
  s.front(front, tops, white, [[.6], run(front, .6, 19.1), [22.7], run(front, 22.7, 40), [0]]);
  s.front(W(3), tops, white, [[.6], run(W(3), .6, 22.1), [0]]);
  s.front(W(0), tops, white, [[.6], run(W(0), .6, 29.9), [0]]);
  s.front(W(1), tops, white, [[.6], run(W(1), .6, 11.6), [0]]);
  s.front(W(2), tops, white, [[.6], run(W(2), .6, 9.5), [0]]);
  // The end towards 비룡주차장: two blank fields, a row of stair windows and the name of the university.
  const end = W(5), plain = { color: '#dcc3c4' };
  s.front(end, [TOP - 1, H + RIM], white, [[.5], [3.1, plain], [3.4], [4.9, { ...plain, style: 'west_gable', bays: 1, floors: 4 }], [5.2], [-.5, plain], [0]]);
  s.word(end, 1.3, 11, 1.35, '인하대학교', { step: [1.72, 0] });
  // The stair tower.
  s.box(front, [19.1, 22.7], [-3.2, .17], [0, 12.5], { ...white, lid: false });
  s.gable(inward(front, 22.7, .17, -3.2), [0, 3.37], [-3.6, 0], 12.5, 1.15, { color: '#e6e9ea', end: WHITE, over: .06 });
  s.shape(front, [[20, 1.1], [21.8, 1.1], [21.8, 11.7], [20.9, 12.5], [20, 11.7]], { ...white, style: 'west_strip', tall: 1, out: .19 });
  s.box(front, [22.8, 28.4], [.14, 2], [2.6, 3], { ...white, under: true, lid: { color: '#cdb89a' } });
  s.roof([ring], H, { color: '#dfdfd9', cap: WHITE });
  s.coolers(front, [6, 16], [-4.6, -2.4], H); s.coolers(front, [26, 37], [-4.6, -2.4], H);
  s.box(front, [17.2, 24], [-7.2, -3.4], [H, H + 1.6], { ...white, style: 'two_slot', bay: 2.4 });
}

/** 나빌레관: white open galleries around a small court, pale yellow walls behind them, a bright blue stair wall. */
export function nabille(s, { rings: [ring] }) {
  const H = 5, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1, { in: 1.3 });
  const open = { style: 'gallery', bay: 2.6, floors: 2 };
  for (const i of [4, 5, 6]) s.front(W(i), tops, white, [[0, open]]);
  for (const i of [0, 1, 2, 3, 7, 8, 9, 10, 11]) s.front(W(i), tops, white, W(i).length > 4 ? [[.5], [-.5, { style: 'small', bay: 2.1, floors: 2 }], [0]] : [[0]]);
  s.box(W(5), [4.1, 5.7], [-1.4, .12], [0, 6.6], { color: '#37a0d2', lid: { color: WHITE } });
  s.roof([ring], H, { color: PALE, cap: WHITE });
  s.box(W(2), [2, 5], [-3.6, -1.4], [H, H + 1.2], { ...white, lid: { color: '#9fd6b0', style: 'roof' } });
}

/** 로스쿨관: two white wings under mint green roofs, joined by a taller middle with a large green glass front. */
export function lawSchool(s, { rings: [ring] }) {
  const H = 12, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  const rows = { style: 'law', bay: 1.95, floors: 5 }, curtain = [[.4, {}], [8.4, { style: 'law_glass', bay: 1.8, floors: 4 }], [H, { style: 'law', bay: 1.8, floors: 1 }]];
  const lobby = [[2.7, { style: 'two_door', bay: 2.4 }], [8.4, { style: 'law_glass', bay: 1.8, floors: 3 }], [H, { style: 'law', bay: 1.8, floors: 1 }]];
  for (const wall of wallsOf(ring)) {
    const { index, length } = wall;
    if ([18, 20].includes(index)) s.front(wall, tops, white, [[.25], [-.25, curtain], [0]]);
    else if (index === 22) s.front(wall, tops, white, [[0, lobby]]);
    else s.front(wall, tops, white, length > 3 ? [[.5], [-.5, rows], [0]] : [[0]]);
  }
  s.box(W(22), [-.6, 5.5], [.06, 2.3], [2.75, 3.05], { ...white, under: true });
  s.roof([ring], H, { color: MINT, cap: '#f4f6f5' });
  const long = W(13);
  s.box(long, [14.6, 19.3], [-16.6, -10.2], [H, H + 2.1], { ...white, style: 'two_slot', bay: 2.2 });
  s.box(long, [1.2, 4], [-7.6, -4.6], [H, H + 1.2], white); s.box(long, [1.2, 4], [-25, -22], [H, H + 1.2], white);
  s.coolers(long, [6, 13], [-3, -.8], H); s.coolers(long, [6, 13], [-25.4, -23.4], H);
}

/** 학군단: a low white house with a pale flat roof. */
export function rotc(s, { rings: [ring] }) {
  const H = 5, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  for (const wall of wallsOf(ring)) s.front(wall, tops, white, wall.length > 3 ? [[.5], [-.5, { style: 'ribbon', bay: 2.3, floors: 2 }], [0]] : [[0]]);
  s.roof([ring], H, { color: PALE, cap: WHITE });
  s.box(W(2), [3, 6], [-4, -1.4], [H, H + 1.1], white);
}

/** 평생교육관: white bands and dark ribbon windows, dark glass where its two blocks meet. */
export function continuing(s, { rings: [ring] }) {
  const H = 9, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring), dark = { style: 'five_stair', bays: 1, floors: 6 };
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  const rows = { style: 'ribbon', bay: 3, floors: 4 };
  for (const wall of wallsOf(ring)) {
    const { index, length } = wall;
    if (index === 3 || index === 14 || index === 21) s.front(wall, tops, white, [[.25], [-.25, [[2.4, { style: 'two_door', bays: 1 }], [H, dark]]], [0]]);
    else s.front(wall, tops, white, length > 3.8 ? [[.45], [-.45, rows], [0]] : [[0]]);
  }
  const front = W(5), left = W(1);
  s.roof([ring], H, { color: '#e6e6e1', cap: WHITE });
  s.box(front, [-3.2, .6], [-6.6, -1.6], [H, H + 1.9], { ...white, style: 'two_slot', bay: 2 });
  s.box(front, [9.6, 13.4], [-9.6, -6.6], [H, H + 1.7], white);
  // The western block is one step lower in its middle, with air conditioners behind the edge.
  s.coolers(front, [2.4, 8.6], [-3.4, -1.2], H); s.coolers(left, [2, 8], [-3.4, -1.2], H);
}

/** 제1생활관: a white comb with rows of single windows, brick in its middle, round glass stairs under pale louvres. */
export function dorm1(s, { rings: [ring] }) {
  const H = 12, tops = [H, H + RIM], white = { color: WHITE }, base = { color: '#d3c7b6' }, W = wallsBy(ring);
  s.plinth([ring], '#bcae9c');
  s.core(ring, H - .1);
  const rows = (look, bay = 1.95) => [[.55, base], [H, { ...look, style: 'dorm', bay, floors: 5 }]], blank = look => [[.55, base], [H, look]];
  for (const wall of wallsOf(ring)) {
    const { index, length } = wall, look = index === 5 ? { color: '#c79a8e' } : white;
    if (index === 3 || index === 7) s.front(wall, tops, white, [[.8, blank(white)], [-.8, [[.55, base], [H + RIM, { style: 'dorm_stair', bays: 2, floors: 9 }]]], [0, blank(white)]]);
    else if (index === 15 || index === 23) s.front(wall, tops, white, [[.7, blank(white)], [-.7, [[2.4, { style: 'two_door', bays: 1 }], [H, { style: 'dorm_stair', bays: 1, floors: 8 }]]], [0, blank(white)]]);
    else s.front(wall, tops, look, length > 2.5 ? [[.4, blank(look)], [-.4, rows(look)], [0, blank(look)]] : [[0, blank(look)]]);
  }
  s.roof([ring], H, { color: MINT, cap: '#f4f6f5' });
  // Pale louvres like stacked discs above the glass stairs.
  for (const i of [3, 7]) {
    const mid = W(i).length / 2;
    s.post(W(i), mid, -1.6, [H, H + 1.9], 1.1, { color: '#c9d0d0', sides: 10 });
    for (let k = 0; k < 4; k++) s.post(W(i), mid, -1.2, [H + .75 + k * .38, H + .87 + k * .38], 2.1 + k * .13, { color: '#e3e6e3', sides: 14 });
  }
  s.box(W(26), [2, 5], [-5, -2.2], [H, H + 1.5], white); s.box(W(18), [3, 6], [-5, -2.2], [H, H + 1.5], white);
  s.coolers(W(10), [5, 12], [-4, -1.8], H);
  // The door people know, with its canopy, apron, hedge and fence; today's flat stair bays give way to the round ones.
  keep(s, batch => { buildDorm1EntranceDetail(batch, 'NEAR'); buildDorm1EntranceDetail(batch, 'DETAIL'); }, { '#b4d0cb': null, '#607d78': null, '#727e7c': null }, 4);
}
