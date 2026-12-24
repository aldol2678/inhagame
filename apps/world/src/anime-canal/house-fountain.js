import { GARDEN_BENCHES, GARDEN_COLLIDERS, GARDEN_FLOOR, GARDEN_SEAT } from '../library-garden-layout.js';
import { wallFrom } from './building-shapes.js';
import {
  FLOOR, FOUNTAIN, FOUNTAIN_WALLS, LAMPS, LONG_BENCHES, PLANTERS, RAMPS, seatPieces, STAGE, STAIR, stairLevel, TABLES, TABLET, WAY_DOWN, wayLevel
} from './fountain-garden.js';
import { COPING, hillWalls, spread } from './hill-walls.js';
import { frontAt, LIBRARY_LINE, promenadeHills } from './library-front.js';

// What stands in the garden north-east of 정석학술정보관: the walls that hold the
// banks, the great stair, the ramp that turns once, planters, the fountain, the
// seats around the stage, benches, tables and lamps. Heights count from the lawns
// of the canal, places are in the frame of the library's front.

const WALL = '#dbd3c1', BROAD = '#e7dfcd', DEEP = .1;               // all walls reach below the floor
const TREAD = '#e6e2d6', RISE = '#cbc5b6', COOL = '#c0c9cf', COOL_RISE = '#a4b0b9', STEEL = '#8b9fb0', WOOD = '#b98556', RUSSET = '#c0713b', DARK = '#57504a', IRON = '#5b6268';
const SEATS = ['#dfd4bd', '#d3c7ae', '#e6dcc7'], MARBLE = '#f1efe9', WATER = '#86c5d6', TURF = '#9c9a55';

export function fountainGarden(s) {
  const L = LIBRARY_LINE, { along, out } = L, { put, slab, rail, ground } = hillWalls(s), at = (u, v) => frontAt(u, v);
  const box = (us, vs, ys, look) => s.box(L, us, vs, ys, look), facing = (a, b) => { const long = Math.hypot(a, b); return [(along.x * a + out.x * b) / long, 0, (along.z * a + out.z * b) / long]; };

  // Walls: each stands a little above what it holds; the broad ones of the ramp and the parapet of the promenade reach higher.
  const above = { bank: .13, way: .1, yard: .16, landing: .1, stair_0: .16, stair_1: .16, parapet_0: .4, parapet_1: .4, side: .1, bed: .02, ramp_middle: .3, ramp_inner: .26, ramp_outer: .32 };
  const broad = /^ramp_(middle|outer)|^parapet/, bricks = { style: 'slabs', size: [1.1, .44], open: .94 };
  for (const { id, line, half, level } of FOUNTAIN_WALLS) if (id !== 'slant') slab(spread(line, id.startsWith('stair') ? .62 : 1.5), half, () => DEEP, (u, v) => level(u, v, promenadeHills(u)) + above[id], { color: broad.test(id) ? BROAD : WALL, ...bricks });
  const own = name => FOUNTAIN_WALLS.find(({ id }) => id === name), top = name => (u, v) => own(name).level(u, v, promenadeHills(u)) + above[name];
  for (const name of ['way', 'yard']) rail(spread(own(name).line, 1.2), top(name), .42, STEEL);
  for (const name of ['stair_0', 'stair_1']) rail(spread(own(name).line, 1.2), top(name), .4, STEEL);
  // The sloping box of plants beside the low steps.
  { const [[u, v0], [, v1]] = own('slant').line, half = .28, tops = [1.22, .78], rim = [[-half, v0], [half, v0], [half, v1], [-half, v1]].map(([d, v]) => put(u + d, v, v === v0 ? tops[0] : tops[1]));
    slab([[u, v0], [u, v1]], half, () => DEEP, (_, v) => v === v0 ? tops[0] : tops[1], { color: BROAD });
    s.face(rim.map(([x, y, z], k) => { const c = [0, 2].map(n => rim.reduce((sum, p) => sum + p[n], 0) / 4); return [x + (c[0] - x) * .14, y + .012, z + (c[1] - z) * .14]; }), [0, 1, 0], { color: TURF }); }

  // Stairs: from the promenade, and the low steps on the way from the lower road.
  const stairs = ([u0, u1], from, to, count, level, tread, rise) => {
    const way = Math.sign(to - from), deep = (to - from) / (count - 1);
    for (let k = 1; k <= count; k++) {
      const v = from + deep * (k - 1), high = level(v - way * .001), low = level(v + way * .001);
      s.face([put(u0, v, low), put(u1, v, low), put(u1, v, high), put(u0, v, high)], facing(0, way), { color: rise, open: .86 });
      if (k < count) s.face([put(u0, v, low), put(u1, v, low), put(u1, v + deep, low), put(u0, v + deep, low)], [0, 1, 0], { color: tread });
    }
  };
  stairs(STAIR.sides, STAIR.top, STAIR.foot, STAIR.steps, stairLevel, TREAD, RISE); s.face([put(STAIR.sides[0], .3, STAIR.high + .04), put(STAIR.sides[1], .3, STAIR.high + .04), put(STAIR.sides[1], STAIR.top, STAIR.high + .04), put(STAIR.sides[0], STAIR.top, STAIR.high + .04)], [0, 1, 0], { color: COPING });
  stairs(WAY_DOWN.stairs, WAY_DOWN.top, WAY_DOWN.foot, WAY_DOWN.steps, wayLevel, COOL, COOL_RISE);
  box([WAY_DOWN.stairs[1], WAY_DOWN.stairs[1] + .08], [WAY_DOWN.top, WAY_DOWN.foot], [DEEP, WAY_DOWN.high], { color: BROAD }); s.wall(wallFrom(at(WAY_DOWN.sides[0], WAY_DOWN.top), at(WAY_DOWN.sides[1], WAY_DOWN.top)), DEEP, WAY_DOWN.high, { color: COOL_RISE });

  // Square planters with a frame of pale stone and turf in it.
  for (const { outer, inner, high } of PLANTERS) {
    const [a, b] = [outer, inner].map(ring => ring.map(p => at(...p))), y = FLOOR + high;
    s.around(a, DEEP, y, { color: '#cfcabd' }); s.around(b, DEEP, y, { color: '#cfcabd' }, { hole: true }); s.strip(a, b, y, y, () => [0, 1, 0], { color: COPING }); s.level([b], y - .06, { color: TURF });
  }

  // The fountain: a round white basin, and three figures under a shell on a pillar.
  const { at: [fu, fv], radius, high: brim } = FOUNTAIN, disc = (r, n = 16) => Array.from({ length: n }, (_, k) => at(fu + Math.cos(k * 2 * Math.PI / n) * r, fv + Math.sin(k * 2 * Math.PI / n) * r));
  s.post(L, fu, fv, [DEEP, FLOOR + brim], radius, { sides: 16, color: MARBLE, lid: false }); s.strip(disc(radius), disc(radius - .13), FLOOR + brim, FLOOR + brim, () => [0, 1, 0], { color: MARBLE }); s.level([disc(radius - .12)], FLOOR + brim - .07, { color: WATER });
  s.post(L, fu, fv, [FLOOR, FLOOR + .62], .3, { sides: 8, color: MARBLE }); s.post(L, fu, fv, [FLOOR + .6, FLOOR + 1.5], .09, { sides: 6, color: '#e2dfd6' });
  for (let k = 0; k < 3; k++) {
    const a = k * 2 * Math.PI / 3 + .5, u = fu + Math.cos(a) * .17, v = fv + Math.sin(a) * .17;
    for (const [y0, y1, r] of [[.6, 1, .1], [1, 1.3, .085], [1.34, 1.52, .065]]) s.post(L, u, v, [FLOOR + y0, FLOOR + y1], r, { sides: 6, color: MARBLE });
  }
  s.post(L, fu, fv, [FLOOR + 1.52, FLOOR + 1.6], .3, { sides: 10, color: MARBLE }); s.post(L, fu, fv, [FLOOR + 1.6, FLOOR + 1.84], .08, { sides: 6, color: MARBLE });

  // Three rows of stone blocks around the stage, each higher than the one before.
  const [mu, mv] = STAGE.middle;
  for (let row = 0; row < STAGE.rows; row++) {
    const pieces = seatPieces(row), y = FLOOR + STAGE.step * (row + 1), before = y - STAGE.step - .02;
    pieces.forEach((piece, k) => {
      const [a, b, c, d] = piece, color = SEATS[(k * 2 + row) % 3], away = [(a[0] + b[0]) / 2 - mu, (a[1] + b[1]) / 2 - mv], ahead = [b[0] - a[0], b[1] - a[1]], side = (p, q, low, n, open = 1) => s.face([put(...p, low), put(...q, low), put(...q, y), put(...p, y)], facing(...n), { color, open });
      s.face(piece.map(p => put(...p, y)), [0, 1, 0], { color }); side(c, d, before, away.map(n => -n), .86);
      if (row === STAGE.rows - 1) side(a, b, DEEP, away);
      if (!k) side(d, a, DEEP, ahead.map(n => -n)); if (k === pieces.length - 1) side(b, c, DEEP, ahead);
    });
  }

  // Benches: those of the game, two long ones behind the seats, and wooden tables in the yard beside the library.
  const colliders = new Map(GARDEN_COLLIDERS.map(solid => [solid.id, solid]));
  for (const { id, frame } of GARDEN_BENCHES) {
    const wall = wallFrom(frame.at(-.6), frame.at(.6)), p = frame.at(0, .1), q = frame.at(0), side = Math.sign((p.x - q.x) * wall.out.x + (p.z - q.z) * wall.out.z), up = FLOOR - GARDEN_FLOOR, seat = up + GARDEN_FLOOR + GARDEN_SEAT.centerY, thick = GARDEN_SEAT.slatHeight / 2;
    for (const v of [-.15, .05, .2]) s.box(wall, [0, 1.2], [v - .075, v + .075].map(d => d * side).sort((m, n) => m - n), [seat - thick, seat + thick], { color: WOOD, under: true });
    s.box(wall, [0, 1.2], [-.26 * side, -.2 * side].sort((m, n) => m - n), [seat + thick + .06, up + colliders.get(id).maxY], { color: WOOD, under: true });
    for (const u of [.1, 1.04]) s.box(wall, [u, u + .06], [-.24, .24], [DEEP, seat - thick], { color: IRON, lid: false }), s.box(wall, [u, u + .06], [-.25 * side, -.19 * side].sort((m, n) => m - n), [seat, up + colliders.get(id).maxY - .02], { color: IRON });
  }
  for (const [from, to, v] of LONG_BENCHES) {
    for (const d of [-.1, 0, .1]) box([from, to], [v + d - .04, v + d + .04], [FLOOR + .2, FLOOR + .24], { color: RUSSET, under: true });
    for (const u of [from + .05, (from + to) / 2, to - .05]) box([u - .03, u + .03], [v - .15, v + .15], [DEEP, FLOOR + .34], { color: DARK });
  }
  for (const [u, v] of TABLES) {
    for (const d of [-.18, 0, .18]) box([u + d - .08, u + d + .08], [v - .95, v + .95], [FLOOR + .35, FLOOR + .39], { color: WOOD, under: true });
    for (const side of [-1, 1]) box([u + side * .46 - .1, u + side * .46 + .1], [v - .95, v + .95], [FLOOR + .2, FLOOR + .235], { color: WOOD, under: true });
    for (const end of [-.7, .7]) { box([u - .5, u + .5], [v + end - .035, v + end + .035], [FLOOR + .15, FLOOR + .2], { color: DARK }); for (const side of [-1, 1]) box([u + side * .3 - .035, u + side * .3 + .035], [v + end - .035, v + end + .035], [DEEP, FLOOR + .35], { color: DARK, lid: false }); }
  }
  box([TABLET[0] - .3, TABLET[0] + .3], [TABLET[1] - .07, TABLET[1] + .07], [DEEP, FLOOR + .5], { color: '#4c5357', lid: { color: '#6a7276' } });

  // Lamps for people on foot: a round white head on a thin pole.
  for (const [u, v] of LAMPS) {
    s.post(L, u, v, [DEEP, FLOOR + 1.6], .035, { sides: 5, color: IRON, lid: false });
    for (const [y0, y1, r] of [[1.58, 1.64, .1], [1.64, 1.78, .145], [1.78, 1.85, .1]]) s.post(L, u, v, [FLOOR + y0, FLOOR + y1], r, { sides: 7, color: '#fbf7ea' });
  }
  // Flat stones close the ends of the ramp's walls where the garden begins.
  for (const wall of [RAMPS.inner, RAMPS.middle]) { const v = RAMPS.foot, u = wall(v); box([u - .2, u + .2], [v - .05, v + .3], [DEEP, FLOOR + .52], { color: BROAD, lid: { color: COPING } }); }
}
