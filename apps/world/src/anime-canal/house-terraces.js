import { wallFrom } from './building-shapes.js';
import {
  BACK_LINE, backAt, BENCHES, BLOCK, BRIDGE, bridgeLevel, CLIMB, CORNER_BED, COVERS, DOORS, EAST, FLOOR, gardenStairs, LANE_BED, PATH, PERGOLAS, PIT, PITS, REAR, SKYLIGHT, SQUARE, stairLevel, STAIRS, TABLES, TROUGHS, UNIT, WALLS
} from './hall-back.js';
import { hillWalls, spread } from './hill-walls.js';

// What stands behind 본관: the walls of its two terraces, the pits along its
// basement, stairs, pergolas and seats, and the bridge from the upper road into the
// great hall. Heights count from the lawns of the canal, places are in the frame of
// hall-back.js: `u` along the house, `b` away from it.

const PALE = '#e9e2d2', WALL = '#d8d0c0', SHADE = '#b9b2a4', WHITE = '#f4f1e9', TREAD = '#e8e3d7', RISE = '#c8c1b1', DARK = '#5a544c', EARTH = '#7a6348', SEAT = '#a9573d', GLASS = '#dfe9e5', UNITS = '#e4e6e4';
const slabs = { style: 'slabs', size: [1.3, .62], open: .94 };

export function hallTerraces(s) {
  const L = BACK_LINE, { along, out } = L, { put, slab, rail, ground } = hillWalls(s, L), box = (us, bs, ys, look) => s.box(L, us, bs, ys, look);
  const facing = (a, b, up = 0) => { const long = Math.hypot(a, b, up); return [(along.x * a + out.x * b) / long, up / long, (along.z * a + out.z * b) / long]; };
  const buried = (u, b) => ground(u, b) - .3;
  /** Steps from their foot up; every tread lies where the slope people walk on lies in its middle. */
  const climb = ([u0, u1], from, to, count, level, low) => {
    const deep = (to - from) / count, middle = (u0 + u1) / 2, front = facing(0, -Math.sign(deep)), riser = (b, y0, y1) => s.face([put(u0, b, y0), put(u1, b, y0), put(u1, b, y1), put(u0, b, y1)], front, { color: RISE, open: .86 });
    let below = low;
    for (let k = 0; k < count; k++) {
      const a = from + deep * k, b = a + deep, y = level(middle, (a + b) / 2) + (k ? 0 : .03);
      riser(a, below, y); s.face([put(u0, a, y), put(u1, a, y), put(u1, b, y), put(u0, b, y)], [0, 1, 0], { color: TREAD }); below = y;
    }
    riser(to, below, level(middle, to));
  };

  // The walls of the terraces under a white coping; those along the pits go down to their floor.
  for (const { id, line } of WALLS.filter(({ id }) => /^(west|east)_/.test(id))) {
    const pit = id.endsWith('_pit'), points = spread(line, 1.6);
    slab(points, .1, pit ? (u, b) => Math.min(PIT, ground(u, b)) - .15 : buried, () => FLOOR + .27, { color: id.endsWith('_front') ? SHADE : WALL, ...slabs });
    slab(points, .17, () => FLOOR + .27, () => FLOOR + .4, { color: WHITE });
  }
  // Broad white walls slope down beside the three stairs.
  for (const [n, sides] of STAIRS.entries()) {
    climb(sides, CLIMB.foot, CLIMB.top, CLIMB.steps, stairLevel, ground(sides[0], CLIMB.foot) - .2);
    for (const u of sides) slab(spread([[u, CLIMB.top - .1], [u, CLIMB.foot + .1]], .45), .17, buried, (_, b) => stairLevel(u, b) + .4, { color: n ? PALE : WHITE });
  }

  // The pits: a dark floor, windows of the basement, and what cools the house.
  for (const ring of PITS) s.level([ring.map(([u, b]) => backAt(u, b))], PIT, { color: '#8f8b82', open: .5 });
  const basement = (from, to, b) => s.wall(wallFrom(backAt(from, b), backAt(to, b)), PIT + .15, FLOOR + .3, { color: '#8d887d', style: 'hall_strip', bay: 1.9, open: .6 });
  basement(-15.5, -27.1, 11.46); basement(25.4, 14.95, 11.73); basement(14.6, 6.7, 9.75);
  s.coolers(L, [7, 14.4], [9.95, 10.9], PIT, { step: 1.35, size: .84, high: 1.18, color: UNITS });
  for (const u of [21.3, 24.6]) s.coolers(L, [u, u + .9], [11.8, 12.6], PIT, { size: .8, high: 1.2, color: UNITS });
  for (let u = -26.4; u < -16.5; u += .75) box([u - .04, u + .04], [11.5, 12.6], [PIT, FLOOR + .2], { color: '#4d5350' });
  box(UNIT.us, UNIT.bs, [ground(-28, 12) - .1, UNIT.top], { color: UNITS, lid: { color: '#c3c9ca' } });

  // A slope of glass between the great hall and the eastern terrace, and a small hollow block at its end.
  const e = REAR.sides[1], [b0, b1] = [EAST.recess, 19.45], [high, low, edge] = [5, 3.86, EAST.end - .05], bays = 11, long = Math.hypot(edge - e, high - low);
  s.face([put(e, b0, high), put(e, b1, high), put(edge, b1, low), put(edge, b0, low)], facing(high - low, 0, edge - e), { color: GLASS, style: 'skylight', cells: [[0, 2], [bays, 2], [bays, 0], [0, 0]], size: [(b1 - b0) / bays, long / 2], many: [bays, 2] });
  s.face([put(edge, b0, FLOOR), put(edge, b1, FLOOR), put(edge, b1, low), put(edge, b0, low)], facing(1, 0), { color: WHITE });
  for (const [b, side] of [[b0, -1], [b1, 1]]) s.face([put(e, b, FLOOR - .3), put(edge, b, FLOOR - .3), put(edge, b, low), put(e, b, high)], facing(0, side), { color: WALL });
  const hollow = [[e - .05, b1], [EAST.end + .1, b1], [EAST.end + .1, REAR.front + .1], [e - .05, REAR.front + .1]].map(([u, b]) => backAt(u, b));
  s.around(hollow, 1.9, 4.2, { color: PALE }); s.roof([hollow], 3.85, { color: '#8d877b', rim: .35, wide: .2, cap: WHITE, shade: 0 });

  // The bridge: a floor of small bricks, further out of concrete, between two low walls.
  const [d0, d1] = BRIDGE.sides, { deck, under, top, pier, end, head, out: far } = BRIDGE, [r0, r1] = BRIDGE.ramp, change = 27.5;
  const sheet = (us, from, to, y, look, up = 1) => s.face([put(us[0], from, y), put(us[1], from, y), put(us[1], to, y), put(us[0], to, y)], [0, up, 0], look);
  sheet([d0, d1], REAR.front, change, deck, { color: '#cdc0ac', style: 'slabs', size: [.62, .31] }); sheet([d0, d1], change, end, deck, { color: '#ddd6c8' });
  sheet([d0, d1], REAR.front, pier + .1, under, { color: '#c4bdb0', open: .8 }, -1);
  for (const u of [d0 + .08, d1 - .08]) {
    slab([[u, REAR.front], [u, 25], [u, pier + .1]], .08, () => under, () => top, { color: PALE }); slab(spread([[u, pier + .1], [u, end]], 1), .08, buried, () => top, { color: PALE });
    slab([[u, end], [u, head + .1]], .08, buried, (_, b) => bridgeLevel(d0, b) + .37, { color: PALE });
  }
  box([d0, d1], [pier, pier + .5], [ground(0, pier) - .3, under], { color: SHADE, ...slabs, lid: false });
  // Low steps to both sides of a sunken ramp lead up to the square.
  for (const sides of [[d0 + .16, r0 - .1], [r1 + .1, d1 - .16]]) climb(sides, end, head, BRIDGE.steps, bridgeLevel, deck - .05);
  s.face([put(r0, end, deck), put(r1, end, deck), put(r1, far, SQUARE), put(r0, far, SQUARE)], [0, 1, 0], { color: '#ded7c9' });
  for (const u of [r0, r1]) slab([[u, end], [u, far]], .1, () => deck - .3, () => SQUARE + .3, { color: PALE });
  s.post(L, (r0 + r1) / 2, far + .4, [SQUARE - .1, SQUARE + .34], .27, { sides: 9, color: '#75604f', lid: EARTH }); s.bush(backAt((r0 + r1) / 2, far + .4), SQUARE + .52, .34, '#6c8a3c');

  // The glass porch at its end, with the white mark of the university on the doors.
  const [w0, w1] = DOORS.sides, porch = [deck, deck + DOORS.high], mark = wallFrom(backAt(w1, DOORS.b), backAt(w0, DOORS.b));
  box(DOORS.sides, [REAR.front, DOORS.b], porch, { color: '#aab3ae', walls: ({ index }) => ({ style: 'hall_door', bays: index ? 1 : 4 }), lid: { color: PALE } });
  s.shape(mark, Array.from({ length: 14 }, (_, k) => [mark.length / 2 + Math.cos(k * Math.PI / 7) * .27, deck + 1.35 + Math.sin(k * Math.PI / 7) * .27]), { color: WHITE, out: .03 });

  // The stair at the end of the path beside the house.
  climb(PATH.sides, PATH.foot, PATH.head, PATH.steps, (u, b) => gardenStairs(u, b) + (b < PATH.head ? 0 : .12), PATH.low - .2);
  for (const u of PATH.sides) { const line = spread([[u, PATH.foot - .1], [u, PATH.head + .05]], .6), rim = (_, b) => gardenStairs(u, b) + .13; slab(line, .11, buried, rim, { color: PALE }); rail(line, rim, .42); }

  // On the terraces: pergolas with seats, round white tables, benches, a pyramid of glass and a block of stone.
  for (const { us: [u0, u1], bs: [a, b], red } of PERGOLAS) {
    const color = red ? '#8d4a3d' : '#3f8068', y = FLOOR + 1.3, n = Math.round((u1 - u0) / .28), wood = red ? '#6d3a30' : '#345f50';
    for (const [level, up] of [[y + .07, 1], [y, -1]]) s.face([put(u0, a, level), put(u1, a, level), put(u1, b, level), put(u0, b, level)], [0, up, 0], { color, style: 'seam', cells: [[0, 0], [n, 0], [n, 1], [0, 1]], size: [(u1 - u0) / n, b - a], open: up > 0 ? 1 : .6 });
    box([u0, u1], [a, b], [y, y + .07], { color, lid: false });
    for (const u of [u0 + .12, u1 - .12]) for (const v of [a + .12, b - .12]) box([u - .045, u + .045], [v - .045, v + .045], [FLOOR, y], { color: wood, lid: false });
    for (const v of [a + .3, b - .55]) { box([u0 + .4, u1 - .4], [v, v + .27], [FLOOR + .17, FLOOR + .22], { color: DARK, under: true }); for (const u of [u0 + .6, u1 - .6]) box([u - .04, u + .04], [v + .05, v + .22], [FLOOR, FLOOR + .17], { color: DARK, lid: false }); }
  }
  for (const [u, b] of TABLES.at) { s.post(L, u, b, [FLOOR, FLOOR + .05], .2, { sides: 8, color: '#d8d7d1' }); s.post(L, u, b, [FLOOR, FLOOR + .34], .055, { sides: 5, color: '#d8d7d1', lid: false }); s.post(L, u, b, [FLOOR + .33, FLOOR + TABLES.high], TABLES.radius, { sides: 12, color: WHITE }); }
  for (const [us, [a, b]] of BENCHES) { box(us, [a, b], [FLOOR + .16, FLOOR + .22], { color: SEAT, under: true }); for (const u of [us[0] + .25, us[1] - .25]) box([u - .05, u + .05], [a + .05, b - .05], [FLOOR, FLOOR + .16], { color: DARK, lid: false }); }
  { const { us: [u0, u1], bs: [a, b], kerb, high: rise } = SKYLIGHT, y = FLOOR + kerb, tip = put((u0 + u1) / 2, (a + b) / 2, FLOOR + rise), rim = [[u0 + .22, a + .22], [u1 - .22, a + .22], [u1 - .22, b - .22], [u0 + .22, b - .22]];
    box([u0, u1], [a, b], [FLOOR - .1, y], { color: WHITE });
    rim.forEach((p, k) => { const q = rim[(k + 1) % 4], d = [(p[0] + q[0] - u0 - u1) / 2, (p[1] + q[1] - a - b) / 2], away = Math.hypot(...d), wide = Math.hypot(q[0] - p[0], q[1] - p[1]), slope = Math.hypot(away, rise - kerb);
      s.face([put(...p, y), put(...q, y), tip], facing(d[0] / away * (rise - kerb), d[1] / away * (rise - kerb), away), { color: GLASS, style: 'skylight', cells: [[0, 0], [6, 0], [3, 2]], size: [wide / 6, slope / 2], many: [6, 2] }); }); }
  { const { us: [u0, u1], bs: [a, b], high: rise } = BLOCK, c = .55, ring = [[u0 + c, a], [u1 - c, a], [u1, a + c], [u1, b - c], [u1 - c, b], [u0 + c, b], [u0, b - c], [u0, a + c]].map(([u, v]) => backAt(u, v)); s.body(ring, FLOOR - .1, FLOOR + rise, { color: '#d9c8a8', lid: { color: '#e4d6ba' } }); }

  // Troughs for clipped shrubs, slanting slats behind two of them, and beds outside the walls.
  for (const [us, bs] of TROUGHS) box(us, bs, [FLOOR - .1, FLOOR + .3], { color: PALE, lid: { color: EARTH } });
  for (const [[u0, u1], [a, b]] of COVERS) {
    const n = Math.round((u1 - u0) / .3);
    s.face([put(u0, a, FLOOR + .05), put(u1, a, FLOOR + .05), put(u1, b, FLOOR + .45), put(u0, b, FLOOR + .45)], facing(0, -.4, b - a), { color: '#a39d90', style: 'seam', cells: [[0, 0], [n, 0], [n, 1], [0, 1]], size: [(u1 - u0) / n, Math.hypot(b - a, .4)] });
    for (const [u, side] of [[u0, -1], [u1, 1]]) s.face([put(u, a, FLOOR), put(u, b, FLOOR), put(u, b, FLOOR + .45), put(u, a, FLOOR + .05)], facing(side, 0), { color: '#8f897d' });
    s.face([put(u0, b, FLOOR), put(u1, b, FLOOR), put(u1, b, FLOOR + .45), put(u0, b, FLOOR + .45)], facing(0, 1), { color: '#8f897d' });
  }
  for (const { us, bs, top: y } of [CORNER_BED, LANE_BED]) box(us, bs, [Math.min(...us.flatMap(u => bs.map(b => ground(u, b)))) - .3, y], { color: PALE, lid: { color: EARTH } });
}
