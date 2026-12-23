import { HALL_FRONT, LIBRARY_ROOF_PARTS } from '../basic-campus.js';
import { HALL_FOUNDATION_HEIGHT, hallPoint } from '../main-hall-approach.js';
import { fillJeongseokEntry } from '../jeongseok-entry-geometry.js';
import { fillPhotoLibraryRoof } from '../photo-hall-library-geometry.js';
import { block, inward, partOf, wallFrom } from './building-shapes.js';
import { bankHeight, flightHeight, HALL_BANK, HALL_PORCH, porchHeight } from './hall-front.js';
import { keep, RIM, wallsBy } from './house-kit.js';
import { LIFT_HOUSES } from './lift-data.js';

// 본관 and 정석학술정보관.

/**
 * 본관. The nine columns of the front stand where people walk into them today;
 * the wall behind them steps back into the house. Its floor lies on the stone
 * foundation, which is drawn with the stairs before it.
 */
export function mainHall(s, { rings: [ring] }) {
  const stone = { color: '#dedad1' }, slabs = { ...stone, style: 'slabs', bay: 1.25, tall: .62 }, pale = '#eceae4', white = '#f0f1ef';
  const W = wallsBy(ring), front = W(5), L = front.length, WING = 9.9, MAIN = 10.45, TOWER = 11.9, BACK = 7.2, deep = 1.15;
  s.core(ring, 7, { color: '#8a8a84', in: 1.7 });

  // The columns under their broad stone band, and the windows deep behind them.
  const wall = partOf(front, 0, L, -deep), door = L / 2, high = 9.15;
  s.rows(wall, .2, [[high, { style: 'hall_deep', bays: 16, floors: 5, top: high, eave: deep + .6 }]], { color: '#d2ccc1', open: .74 });
  s.level([block(front, [0, L], [-deep, .02])], .22, { color: '#d3cec4', open: .8 });
  s.level([block(front, [0, L], [-deep, .62])], high, { up: false, color: '#d0c9bc', open: .55 });
  for (const [u, side] of [[0, 1], [L, -1]]) s.wall(side > 0 ? inward(front, u, 0, -deep) : inward(front, u, -deep, 0), .2, high, slabs);
  for (let k = 0; k < 9; k++) {
    const u = door + (k / 8 - .5) * (HALL_FRONT.length - 1);
    s.box(front, [u - .325, u + .325], [-.12, .48], [.2, high], { ...slabs, bay: .7, lid: false });
    if (k < 8) s.box(front, [u + 1.62, u + 2], [-deep, -deep + .3], [.2, 6], stone);
    s.box(front, [u - .16, u + .16], [-deep, -.1], [high - .45, high], { ...stone, lid: false, under: true });
  }
  s.box(front, [-.02, L + .02], [-.6, .62], [high, MAIN + RIM], slabs);
  s.box(front, [-.02, L + .02], [-.66, .72], [MAIN + RIM, MAIN + RIM + .12], { color: pale });
  // Two glazed porches beside the middle column.
  s.body(block(front, [door - 1.72, door + 1.72], [-deep, -.13]), .2, 2.85, { ...stone, style: 'hall_door', bays: 4, floors: 1, lid: { color: '#eef0ec' }, walls: ({ index }) => index === 3 ? null : index === 1 ? {} : { bays: 1 } });

  // The two higher blocks with their grids of glass.
  const rows = floors => [[.35, {}], [WING - .75, { style: 'hall_wing', bay: 2, floors }], [WING, {}]], wingTop = [WING, WING + RIM];
  for (const [i, u0, u1, v0] of [[3, -6.1, 0, -7.6], [7, L, L + 5.9, -7.6]]) {
    const face = W(i), body = block(front, [u0, u1], [v0, i === 3 ? .8 : .5]), [a, b, c, d] = body;
    s.front(face, [TOWER, TOWER + RIM], slabs, [[1.35], [face.length - 1.35, [[.55, stone], [9.3, { ...stone, style: 'hall_grid', bays: 1, floors: 1 }], [TOWER, slabs]], -.32], [0]]);
    s.wall(wallFrom(b, c), i === 3 ? MAIN : WING, TOWER + RIM, slabs);
    s.front(wallFrom(c, d), [TOWER, TOWER + RIM, WING], slabs, [[1], [-1, { ...stone, style: 'hall_strip', bay: 1.9, floors: 1 }], [0]]);
    s.wall(wallFrom(d, a), i === 3 ? WING : MAIN, TOWER + RIM, slabs);
    s.roof([body], TOWER, { color: white, cap: pale });
  }
  for (const i of [2, 4, 6, 8]) s.wall(W(i), 0, i === 4 || i === 6 ? high : TOWER + RIM, slabs);

  // The outer wings, five floors between stone uprights.
  for (const i of [1, 9]) s.front(W(i), wingTop, stone, [[.35], [-.35, rows(5)], [0]]);
  for (const i of [0, 10]) s.front(W(i), wingTop, stone, [[.35], [-.35, rows(5)], [0]]);
  for (const i of [19, 11]) s.front(W(i), wingTop, stone, [[.35], [-.35, rows(5)], [0]]);
  const at = (u, v) => front.at(u, v);
  s.roof([[ring[0], ring[1], at(-6.1, -.5), at(-6.1, -7.6), at(-.3, -7.6), ring[19]]], WING, { color: white, cap: pale });
  s.roof([[at(L + 5.9, -1.4), ring[10], ring[11], ring[12], at(L - .2, -7.6), at(L + 5.9, -7.6)]], WING, { color: white, cap: pale });
  s.coolers(front, [-11.4, -1.4], [-10.9, -8.2], WING); s.coolers(front, [31.4, 41.4], [-11, -8.4], WING);

  // The long roof between them, and the ribbon windows of the rear.
  const mainTop = [MAIN, MAIN + RIM], ribbon = [[.4, {}], [MAIN - .5, { style: 'hall_ribbon', bay: 3.1, floors: 5 }], [MAIN, {}]];
  for (const i of [12, 18]) s.front(W(i), mainTop, stone, [[0]]);
  for (const i of [13, 17]) s.front(W(i), mainTop, stone, [[.3], [-.3, ribbon], [0]]);
  s.wall(joinBack(W), BACK, MAIN + RIM, slabs);
  s.roof([[at(0, -.6), at(L, -.6), ring[13], at(21.4, -9.7), at(9.5, -9.6), ring[18]]], MAIN, { color: white, cap: pale });
  s.box(front, [.5, L - .5], [-3.1, -2.9], [MAIN, MAIN + .3], { color: pale });
  s.box(front, [10, 20.9], [-9.5, -6.8], [MAIN, MAIN + 1.7], { ...slabs, walls: ({ index }) => index === 3 ? { style: 'two_slot', bay: 2.6 } : {}, lid: { color: white } });
  s.coolers(front, [10.4, 20.6], [-6.6, -4], MAIN); s.coolers(front, [10.4, 20.6], [-9.2, -7.4], MAIN + 1.7);

  // The great hall behind, with a porch of four columns under its wide roof.
  const back = W(15), porch = 1.9, hallTop = [BACK, BACK + RIM];
  for (const i of [14, 16]) {
    const side = W(i), glazed = [[.5, stone], [3.4, { ...stone, style: 'hall_strip', bay: 1.5, floors: 1 }], [BACK, slabs]];
    s.front(side, hallTop, slabs, i === 14 ? [[1.2], [6.6, glazed, -.2], [-porch], [0, null]] : [[porch, null], [side.length - 6.6], [-1.2, glazed, -.2], [0]]);
  }
  s.front(partOf(back, 0, back.length, -porch), hallTop, slabs, [[1.4], [-1.4, [[3.2, { ...stone, style: 'hall_door', bay: 1.5, floors: 1 }], [5.4, { ...stone, style: 'hall_strip', bay: 1.5, floors: 1 }], [BACK, slabs]]], [0]]);
  for (let k = 0; k < 4; k++) { const u = .5 + (back.length - 1) * k / 3; s.box(back, [u - .4, u + .4], [-.85, -.05], [0, BACK - .5], { ...slabs, bay: .8, lid: false }); }
  s.box(back, [-.3, back.length + .3], [-porch, .8], [BACK - .5, BACK + RIM], { ...slabs, under: true, lid: { color: white } });
  s.level([block(back, [0, back.length], [-porch, 0])], .06, { color: '#cfcac0', open: .7 });
  s.roof([[W(14).at(0), W(14).at(W(14).length - porch), W(16).at(porch), W(16).at(W(16).length)]], BACK, { color: white, cap: pale });
  s.coolers(back, [1, 6], [-4.6, -2.6], BACK);

  // Three flags over the middle.
  for (const [k, color] of [[-1, '#2f6db3'], [0, '#f5f5f1'], [1, '#d6453a']]) flag(s, front, door + k * 1.15, -1.4, MAIN + .2, 3.4 + (k ? 0 : .35), color, !k);
}

const BOULDERS = ['#8f8578', '#7f776d', '#9c9184', '#88796a'];

/**
 * What stands on the hills before 본관: the two great flights up the bank, the
 * boulders between them, the low steps into the porch and the foundation of the
 * house. Heights count from the lawns of the canal, not from the floor.
 */
export function mainHallFront(s, { vertices: ring }) {
  const { road, crown, toe, steps, flights } = HALL_BANK, { half, from, to, floor } = HALL_PORCH;
  const front = wallFrom(hallPoint(0, 0), hallPoint(1, 0)), pale = '#e6e3da', rise = '#c6c1b5', stone = '#b7b0a3';
  const place = (u, y, out) => { const p = front.at(u, out); return [p.x, y, p.z]; };
  const along = (u0, u1, points, normal, look) => {           // a sheet between two lines in planes across the front
    for (let i = 1; i < points.length; i++) { const [[a, y], [b, z]] = [points[i - 1], points[i]]; s.face([place(u0, y, a), place(u1, y, a), place(u1, z, b), place(u0, z, b)], normal, look); }
  };
  /** Steps from one distance to another; every tread lies where the ground under it lies in the middle. */
  const climb = (u0, u1, start, end, count, heightAt, low) => {
    let below = low;
    for (let k = 0; k < count; k++) {
      const a = start + (end - start) * k / count, b = start + (end - start) * (k + 1) / count, y = heightAt((a + b) / 2);
      along(u0, u1, [[a, below], [a, y]], [front.out.x, 0, front.out.z], { color: rise, open: .82 });
      along(u0, u1, [[a, y], [b, y]], [0, 1, 0], { color: pale });
      below = y;
    }
  };

  // The great flights with a low stone cheek on both sides.
  for (const [u0, u1] of flights) {
    climb(u0, u1, toe, crown, steps, flightHeight, HALL_BANK.foot - .3);
    const line = Array.from({ length: 13 }, (_, k) => { const out = toe + .25 + (crown - toe - .25) * k / 12; return [out, flightHeight(out) + .13]; });
    for (const [near, far, side] of [[u0, u0 - .24, -1], [u1, u1 + .24, 1]]) {
      along(near, far, line, [0, 1, 0], { color: stone });
      for (let k = 1; k < line.length; k++) {
        const [[a, y], [b, z]] = [line[k - 1], line[k]], out = front.along;
        s.face([place(far, y - 1.1, a), place(far, z - 1.1, b), place(far, z, b), place(far, y, a)], [out.x * side, 0, out.z * side], { color: stone, open: .85 });
        s.face([place(near, y - .3, a), place(near, z - .3, b), place(near, z, b), place(near, y, a)], [-out.x * side, 0, -out.z * side], { color: stone, open: .8 });
      }
      along(near, far, [[line[0][0], line[0][1] - 1], line[0]], [front.out.x, 0, front.out.z], { color: stone, open: .85 });
    }
    // Two pots with clipped bushes at the top.
    for (const u of [u0 + .55, u1 - .55]) {
      s.post(front, u, crown - .8, [road, road + .36], .22, { color: '#a98a72', sides: 8, lid: '#6d5a48' });
      s.bush(front.at(u, crown - .8), road + .34, .3, '#6f9147');
    }
    s.level([block(front, [u0 - .24, u1 + .24], [crown - .45, crown])], road + .04, { color: pale });
    along(u0 - .24, u1 + .24, [[crown, road - .4], [crown, road + .04]], [front.out.x, 0, front.out.z], { color: rise, open: .82 });
  }

  // Two walls of boulders, and dark earth between the stones.
  const u0 = flights[0][1] + .3, u1 = flights[1][0] - .3;
  for (const [near, far, low, high, rows] of [[13.62, 14.12, 1.55, 2.5, 2], [14.92, 15.62, .3, 1.5, 3]]) {
    along(u0, u1, [[far - .1, low - .4], [near + .1, high - .06]], [front.out.x * .8, .6, front.out.z * .8], { color: '#6b6254', open: .7 });
    for (let row = 0; row < rows; row++) for (let k = 0, u = u0 + .1 + (row % 2) * .3; u < u1; u += .62, k++) {
      const t = (row + .5) / rows, wave = Math.sin(k * 1.9 + row * 2.1 + near), p = front.at(u, far + (near - far) * t + .06 * Math.sin(k * 2.7 + row));
      s.rock(p, low + (high - low) * t - .06, .35 * (1 + .16 * wave), BOULDERS[(k * 3 + row) % 4], k + row * 40 + near);
    }
  }
  // Some more hold the bank beside the flights.
  for (const [u, out, size] of [[-11.7, 13.4, .42], [-12.4, 13.9, .5], [-11.8, 14.7, .46], [-12.6, 15.2, .4], [-13.3, 14.4, .44], [9, 13.7, .4], [9.8, 14.2, .5], [9.1, 15.1, .46], [10.5, 14.9, .42]])
    s.rock(front.at(u, out), flightHeight(out) + .04, size, BOULDERS[Math.round(out * 10 + 40 + u) % 4], out * 7);

  // The porch, its steps, and pale slabs before them.
  climb(-half, half, from, to, HALL_PORCH.steps, porchHeight, road - .2);
  along(-half, half, [[to, floor - .2], [to, floor + .012]], [front.out.x, 0, front.out.z], { color: rise, open: .82 });
  s.level([block(front, [-half, half], [from, from + .95])], road + .036, { color: '#d6d2c7' });
  along(-half, half, [[from + .95, road - .3], [from + .95, road + .036]], [front.out.x, 0, front.out.z], { color: rise, open: .82 });
  s.level([block(front, [-half, half], [.02, to])], floor + .012, { color: '#d6d1c6' });
  for (const [u, side] of [[-half, -1], [half, 1]]) s.face([place(u, road - .2, 0), place(u, road - .2, to), place(u, floor + .012, to), place(u, floor + .012, 0)], [front.along.x * side, 0, front.along.z * side], { color: stone });
  for (let k = 0; k < 8; k++) { const u = (k - 3.5) * 3.45; s.level([block(front, [u - .75, u + .75], [1.7, 2.75])], floor + .02, { color: '#efece3' }); }

  // The foundation goes down to wherever the ground lies.
  const top = LIFT_HOUSES.bldg_01 + HALL_FOUNDATION_HEIGHT;
  s.around(ring, top - 2.6, top + .02, { color: stone, open: .85 });
}
const joinBack = W => wallFrom(W(14).at(0), W(16).at(W(16).length));

function flag(s, wall, u, v, y, high, color, national) {
  s.post(wall, u, v, [y, y + high], .045, { color: '#e3e6e6', sides: 5 });
  const wide = 1.25, tall = .8, top = y + high - .05, wave = [0, .10, .03, .13], frame = wallFrom(wall.at(u, v), wall.at(u + 1, v));
  for (let k = 0; k < 3; k++) for (const side of [1, -1]) {
    const a = [wide * k / 3, wave[k]], b = [wide * (k + 1) / 3, wave[k + 1]], place = ([x, out], high2) => { const p = frame.at(x + .04, out); return [p.x, high2, p.z]; };
    s.face([place(a, top - tall), place(b, top - tall - .03), place(b, top - .03), place(a, top)], [wall.out.x * side, .2, wall.out.z * side], { color, open: .95 });
  }
  if (!national) return;
  // The circle in the middle of the flag, red above blue.
  const half = (from, to) => Array.from({ length: 7 }, (_, k) => { const a = (from + (to - from) * k / 6) * Math.PI / 180; return [wide / 2 + .04 + Math.cos(a) * .2, top - tall / 2 + Math.sin(a) * .2]; });
  for (const [points, shade] of [[half(0, 180), '#cf3b3f'], [half(180, 360), '#2b56a0']]) { s.shape(frame, points, { color: shade, out: .17 }); s.shape(wallFrom(frame.at(1), frame.at(0)), points.map(([x, h]) => [1 - x, h]), { color: shade, out: -.02 }); }
}

/**
 * 정석학술정보관. Two stone blocks, green glass bowed out between them, and a
 * white roof in two curved plates. The stairs, the covered way and the doors
 * stay today's; the glass bows out above the heads of the people before it.
 */
export function library(s, { rings: [ring] }) {
  const stone = { color: '#e4ddd0' }, slabs = { ...stone, style: 'slabs', bay: 1.3, tall: .85 }, cap = '#efeade', flat = { color: '#cfcac0', cap };
  const W = wallsBy(ring), front = W(6), mid = front.length / 2, FLOOR = 1.65, FOOT = 5, LOW = 15.2, HIGH = 17.4, PAV = 19.6;
  s.plinth([ring], '#b9b2a4');
  s.core(ring, LOW - .2, { color: '#7d827e' });
  const at = (u, v) => front.at(u, v), lowTop = [LOW, LOW + .6], highTop = [HIGH, HIGH + .55];
  const windows = (bays, look = 'lib_window') => [[.5, slabs], [4.2, { ...stone, style: 'lib_lobby', bay: 2.2, floors: 1 }], [FOOT, slabs], [LOW - .4, { ...stone, style: look, bays, floors: 4 }], [LOW, slabs]];
  // The two blocks.
  s.front(W(10), lowTop, slabs, [[.4], [-.4, windows(4)], [0]]);
  s.front(W(4), lowTop, slabs, [[.4], [-.4, windows(4)], [0]]);
  s.front(W(11), lowTop, slabs, [[.5], [-.5, windows(10)], [0]]);
  s.front(W(3), lowTop, slabs, [[.5], [12.9, windows(6)], [13.6], [18.4, [[3, slabs], [5.6, { ...stone, style: 'lib_terrace', bays: 1, floors: 1 }], [7.4, slabs], [12.6, { ...stone, style: 'lib_terrace', bays: 1, floors: 2 }], [LOW, slabs]], .16], [18.9], [-.6, [[FOOT, slabs], [LOW - .4, { ...stone, style: 'lib_small', bays: 1, floors: 4 }], [LOW, slabs]]], [0]]);
  for (const i of [12, 2]) s.front(W(i), lowTop, slabs, [[.5], [-.5, [[FOOT, slabs], [LOW - .4, { ...stone, style: 'lib_window', bay: 2.1, floors: 4 }], [LOW, slabs]]], [0]]);
  for (const i of [9, 5]) s.front(W(i), lowTop, slabs, [[.3], [-.3, windows(1)], [0]]);
  // Terraces between the blocks and the glass.
  const terrace = [[.4, slabs], [4.2, { ...stone, style: 'lib_lobby', bay: 1.9, floors: 1 }], [LOW, { ...stone, style: 'lib_terrace', bays: 1, floors: 4 }], [HIGH, { ...stone, style: 'lib_lobby', bay: 2, floors: 1 }]];
  s.front(front, highTop, slabs, [[2.7, terrace], [-2.7, [[FLOOR, slabs], [FOOT, { ...stone, style: 'lib_lobby', bay: 2, floors: 1 }], [HIGH, { color: '#50625e' }]]], [0, terrace]]);
  for (const i of [7, 8]) s.front(W(i), highTop, slabs, [[0, terrace]]);
  // The tall slab along the stadium road: stone with narrow slits.
  const slit = [[2.2, slabs], [HIGH - 1.4, { ...stone, style: 'hall_strip', bays: 1, floors: 5 }], [HIGH, slabs]], small = [[2.4, slabs], [HIGH - .6, { ...stone, style: 'lib_small', bays: 1, floors: 6 }], [HIGH, slabs]];
  s.front(W(0), highTop, slabs, [[1.6], [3, small], [6.6], [7.05, slit, -.2], [9.2, small], [12.4], [12.85, slit, -.2], [16.2], [17.4, small], [19.4], [19.85, slit, -.2], [25.2], [25.65, slit, -.2], [29.2], [30.6, small], [0]]);
  for (const i of [1, 13]) s.front(W(i), highTop, slabs, [[1.4], [2.8, small], [0]]);
  // Above the roofs of the blocks the middle goes on for another floor.
  const left = -6.6, right = 25.7, upper = [[HIGH - .4, { ...stone, style: 'lib_lobby', bay: 2.6, floors: 1 }], [HIGH, slabs]];
  for (const [a, b] of [[at(left, -18.5), at(left, -1.7)], [at(left, -1.7), at(-3, -1.65)], [at(19.4, 0), at(right, 0)], [at(right, 0), at(right, -18.6)]]) s.front(wallFrom(a, b), [HIGH, HIGH + .55, LOW], slabs, [[.6], [-.6, upper], [0]]);
  s.roof([[ring[10], ring[11], ring[12], at(left, -18.5), at(left, -1.7), ring[9]]], LOW, { ...flat, rim: .6 });
  s.roof([[ring[5], at(right, 0), at(right, -18.6), ring[3], ring[4]].reverse()], LOW, { ...flat, color: '#e2e1db', rim: .6 });
  s.roof([[ring[7], ring[8], ring[9], at(left, -1.7), at(left, -18.5), ring[0], ring[1], ring[2], at(right, 0), ring[6]]], HIGH, { ...flat, rim: .55 });
  s.box(W(11), [6, 9.4], [-4, -1.4], [LOW, LOW + .9], stone); s.box(W(11), [12, 16], [-3.6, -1.6], [LOW, LOW + .5], stone);
  s.box(W(3), [4, 7.4], [-2.9, -1.2], [LOW, LOW + .9], stone); s.coolers(W(3), [9, 16], [-2.4, -.8], LOW);

  // The bowed glass, its lighter upper floors, and the bright band that crowns it.
  const half = mid - 2.6, bow = 1.75, radius = (half * half + bow * bow) / (2 * bow), turn = Math.asin(half / radius), hub = .28 + bow - radius, sides = 12;
  const curve = (y0, y1, grow, look) => s.post(front, mid, hub, [y0, y1], radius + grow, { sides, from: -turn, to: turn, lid: false, bays: 12, color: '#e9f1ec', ...look });
  const edge = grow => Array.from({ length: sides + 1 }, (_, k) => { const a = -turn + 2 * turn * k / sides; return [mid + Math.sin(a) * (radius + grow), hub + Math.cos(a) * (radius + grow)]; });
  const disc = (grow, y, look) => s.level([[...edge(grow).map(([u, v]) => at(u, v)), at(mid + half, -.1), at(mid - half, -.1)]], y, look);
  curve(FOOT, 12.4, 0, { style: 'lib_glass', floors: 5 });
  curve(12.4, 15.4, 0, { style: 'lib_light', floors: 2 });
  disc(0, FOOT, { up: false, color: '#d9d2c3', open: .6 });
  curve(15.4, HIGH + .1, .3, { style: 'lib_cap', floors: 1 });
  curve(HIGH + .1, HIGH + .4, .42, { color: '#eef1ec' });
  disc(.42, HIGH + .4, { color: '#e6e4dc' });
  disc(.3, 15.4, { up: false, color: '#d7e4dd', open: .7 });
  for (const [u, sign] of [[mid - half, -1], [mid + half, 1]]) s.wall(sign < 0 ? inward(front, u, -.05, .3) : inward(front, u, .3, -.05), FOOT, HIGH + .4, { color: '#d9ded8' });

  // Under the great roof: glass between stone piers.
  const pav = [mid - 8.2, mid + 8.2], pavilion = partOf(front, 0, front.length, -.7);
  s.box(front, pav, [-21.4, -.9], [HIGH, PAV + .4], { ...slabs, lid: false });
  s.front(wallFrom(pavilion.at(pav[0]), pavilion.at(pav[1])), [PAV + .4, PAV + .4, HIGH], stone, [[.9], [4.1, { ...stone, style: 'lib_glass', bays: 2, floors: 1 }, -.12], [5.2], [11.2, { ...stone, style: 'lib_glass', bays: 3, floors: 1 }, -.12], [12.3], [15.5, { ...stone, style: 'lib_glass', bays: 2, floors: 1 }, -.12], [0]]);
  for (const u of [.45, 4.65, 11.75, 15.95]) s.box(front, [pav[0] + u - .45, pav[0] + u + .45], [-1, -.1], [HIGH, PAV + 1.4], { ...stone, lid: false });
  // The roof in two plates, the front one curved up over the glass.
  const side = inward(front, mid + 10.6, 4, -23), long = 4, w = v => long - v, y0 = PAV + .55, wide = [-21.2, 0];
  const rise = Array.from({ length: 9 }, (_, k) => { const v = 3.6 - k * 1.45, t = Math.max(0, (v + 8) / 11.6); return [w(v), y0 + 2.15 * t * t]; });
  const rear = Array.from({ length: 6 }, (_, k) => { const v = -8.5 - k * 2.75; return [w(v), y0 + .08 + .035 * (k - 1.4) * (k - 1.4)]; });
  const looks = { top: { color: '#e9eae8', style: 'roof' }, under: { color: '#e3e0d8', open: .85 }, rim: { color: '#f1f2ef' } };
  for (const line of [rise, rear]) s.plate(side, [...line].reverse().map(p => p), .17, wide, looks);
  const well = rear[3];
  s.box(front, [mid - 3, mid + 1.6], [long - well[0] - 1.6, long - well[0] + 1.6], [well[1], well[1] + .42], { color: '#d5d8d6', lid: { color: '#5d6463' } });

  // Before it: the canopy of the doors on two masts, and green vaults over the covered way.
  const [canopy] = LIBRARY_ROOF_PARTS.filter(({ id }) => id === 'library_entry_canopy');
  keep(s, batch => { for (const tier of ['BASE', 'NEAR', 'DETAIL']) fillJeongseokEntry(batch, tier); fillPhotoLibraryRoof(batch, canopy, 'BASE'); });
  s.level([block(front, [mid - 3.75, mid + 3.75], [.1, 2.15])], 4.56, { color: '#4a565c', style: 'solar' });
  for (const u of [mid - 1.9, mid + 1.9]) {
    s.box(front, [u - .09, u + .09], [.95, 1.13], [4.5, 6.1], { color: '#f0f1ee' });
    s.box(front, [u - .05, u + .05], [.1, 2.3], [4.62, 4.74], { color: '#f0f1ee' });
  }
  const glazed = { color: '#86aca0', end: '#dfe5e0', segments: 6 };
  for (const [u0, u1] of [[mid - 9.5, mid - 3.6], [mid + 3.6, mid + 9.5]]) s.vault(front, [u0, u1], [-.05, 1.6], 3.66, .42, glazed);
  for (const wall of [W(10), W(4)]) {
    s.box(wall, [0, wall.length], [.04, 1.5], [3.3, 3.62], { color: '#eeeae0', under: true });
    s.vault(wall, [.05, wall.length - .05], [.08, 1.46], 3.62, .42, glazed);
  }
}
