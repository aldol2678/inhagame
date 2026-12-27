import { HALL_FRONT } from '../basic-campus.js';
import { HALL_FOUNDATION_HEIGHT, hallPoint } from '../main-hall-approach.js';
import { block, inward, partOf, wallFrom } from './building-shapes.js';
import { BRIDGE, PILLARS, REAR } from './hall-back.js';
import { bankHeight, flightHeight, HALL_BANK, HALL_PORCH, porchHeight } from './hall-front.js';
import { RIM, wallsBy } from './house-kit.js';
import { LIFT_HOUSES } from './lift-data.js';

// 본관 and the bank before it.

/**
 * 본관. The nine columns of the front stand where people walk into them today;
 * the wall behind them steps back into the house. Its floor lies on the stone
 * foundation, which is drawn with the stairs before it.
 */
export function mainHall(s, { rings: [ring] }) {
  const stone = { color: '#dedad1' }, slabs = { ...stone, style: 'slabs', bay: 1.25, tall: .62 }, pale = '#eceae4', white = '#f0f1ef';
  const W = wallsBy(ring), front = W(5), L = front.length, WING = 9.9, MAIN = 10.45, TOWER = 11.9, deep = 1.15;
  const CORE = { color: '#8a8a84', in: 1.7 }; s.core(ring.filter((_, i) => i < 14 || i > 17), 7, CORE);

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
  s.front(W(13), mainTop, stone, [[.3], [-.3, ribbon], [0]]);
  s.roof([[at(0, -.6), at(L, -.6), ring[13], at(21.4, -9.7), at(9.5, -9.6), ring[18]]], MAIN, { color: white, cap: pale });
  s.box(front, [.5, L - .5], [-3.1, -2.9], [MAIN, MAIN + .3], { color: pale });
  s.box(front, [10, 20.9], [-9.5, -6.8], [MAIN, MAIN + 1.7], { ...slabs, walls: ({ index }) => index === 3 ? { style: 'two_slot', bay: 2.6 } : {}, lid: { color: white } });
  s.coolers(front, [10.4, 20.6], [-6.6, -4], MAIN); s.coolers(front, [10.4, 20.6], [-9.2, -7.4], MAIN + 1.7);

  // The great hall behind it, on lower ground, wider and deeper than in the open map: a band of dark green glass along both
  // sides, and before its doors a wide roof on four pillars. The bridge of hall-back.js leads there; below it people walk through.
  const rear = (u, b) => front.at(u + L / 2, -b), above = y => y - LIFT_HOUSES.bldg_01 - HALL_FOUNDATION_HEIGHT, [west, east] = REAR.sides, end = REAR.front, root = 9.56, foot = above(1.9);
  const BACK = above(REAR.ledge), HIGH = above(REAR.roof), band = [[above(5.05), slabs], [above(6.6), { ...stone, style: 'hall_strip', bay: 1.5, floors: 1 }], [BACK, slabs]], hallTop = [BACK, BACK + RIM, foot], [low, high2] = REAR.porch.map(above);
  s.front(partOf(W(17), W(17).length - (15.25 + west)), mainTop, stone, [[-.3, ribbon], [0]]);
  s.wall(wallFrom(rear(east, root), rear(west, root)), BACK, MAIN + RIM, slabs);
  s.front(wallFrom(rear(east, root), rear(east, end)), hallTop, slabs, [[1.6], [-1.5, band, -.18], [0]]); s.front(wallFrom(rear(west, end), rear(west, root)), hallTop, slabs, [[1.5], [-1.6, band, -.18], [0]]);
  s.front(wallFrom(rear(east, end), rear(west, end)), hallTop, slabs, [[1.3], [-1.3, [[above(2.3), slabs], [above(4.4), { color: '#a39c8f', style: 'hall_door', bay: 1.5, floors: 1, open: .5 }], [above(BRIDGE.deck), slabs], [above(7.4), { ...stone, style: 'hall_strip', bay: 1.5, floors: 1, open: .75 }], [BACK, slabs]]], [0]]);
  for (const u of PILLARS.at) s.body([[u - PILLARS.half, PILLARS.b - PILLARS.half], [u + PILLARS.half, PILLARS.b - PILLARS.half], [u + PILLARS.half, PILLARS.b + PILLARS.half], [u - PILLARS.half, PILLARS.b + PILLARS.half]].map(p => rear(...p)), foot, low, { ...slabs, bay: .72, lid: false });
  const hall = [rear(west, root), rear(east, root), rear(east, end), rear(west, end)]; s.core(hall, BACK - .1, CORE); s.roof([hall], BACK, { color: white, cap: pale });
  const [m0, m1] = REAR.raised, middle = [rear(m0, root), rear(m1, root), rear(m1, end + .2), rear(m0, end + .2)]; s.around(middle, BACK, HIGH + RIM, { color: white }); s.roof([middle], HIGH, { color: white, cap: pale });
  const [p0, p1] = REAR.cover, wide = [[p0, end - .02], [p1, end - .02], [p1, REAR.edge], [p0, REAR.edge]].map(p => rear(...p));
  s.around(wide, low, high2, slabs); s.level([wide], low, { up: false, color: '#c9c3b6', open: .6 }); s.roof([wide], high2 - .4, { color: '#d9d5ca', rim: .4, wide: .5, cap: pale, shade: 0 });
  s.coolers(front, [p1 + L / 2 - 3, p1 + L / 2 - .8], [-REAR.edge + .75, -end - .25], high2 - .4, { high: .62 }); s.coolers(front, [p0 + L / 2 + .8, p0 + L / 2 + 3], [-REAR.edge + .75, -end - .25], high2 - .4, { high: .62 });
  s.box(front, REAR.box.us.map(u => u + L / 2), REAR.box.bs.map(b => -b).reverse(), [BACK, above(REAR.box.top)], { color: white });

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
      const a = start + (end - start) * k / count, b = start + (end - start) * (k + 1) / count, y = Math.max(.59 + k * .02, heightAt((a + b) / 2));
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
    s.box(front, [u0 - .24, u1 + .24], [crown - .45, crown], [road - .4, road + .04], { color: rise, open: .82, lid: { color: pale } });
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
    s.rock(front.at(u, out), bankHeight(u, out) + .04, size, BOULDERS[Math.round(out * 10 + 40 + u) % 4], out * 7);

  // The porch, its steps, and pale slabs before them.
  climb(-half, half, from, to, HALL_PORCH.steps, porchHeight, road - .2);
  along(-half, half, [[to, floor - .2], [to, floor + .012]], [front.out.x, 0, front.out.z], { color: rise, open: .82 });
  s.level([block(front, [-half, half], [from, from + .95])], road + .05, { color: '#d6d2c7' });
  along(-half, half, [[from + .95, road - .3], [from + .95, road + .05]], [front.out.x, 0, front.out.z], { color: rise, open: .82 });
  s.level([block(front, [-half, half], [.02, to])], floor + .012, { color: '#d6d1c6' });
  for (const u of [-half, half]) for (const side of [-1, 1]) s.face([place(u, road - .2, 0), place(u, road - .2, from + .95), place(u, road + .1, from + .95), place(u, road + .11, from), place(u, floor + .02, to), place(u, floor + .012, 0)], [front.along.x * side, 0, front.along.z * side], { color: pale });
  for (let k = 0; k < 8; k++) { const u = (k - 3.5) * 3.45; s.level([block(front, [u - .75, u + .75], [1.7, 2.75])], floor + .02, { color: '#efece3' }); }

  // The foundation goes down to wherever the ground lies.
  const top = LIFT_HOUSES.bldg_01 + HALL_FOUNDATION_HEIGHT;
  s.around(ring, top - 2.6, top + .02, { color: stone, open: .85 });
}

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
