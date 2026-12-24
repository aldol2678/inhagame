import { SPORTS_CUT_RING } from '../stadium-stands-layout.js';
import { GRASS_CARE, KIND } from './ground-kinds.js';
import { along, curve, LEVEL, PAINT, rounded } from './road-tools.js';
import {
  BASKET_RING, BLUE, BLUE_ACROSS, BORDER, box, CAGES, COURTS, FLOOR, HARD_COURTS, inCourts, inStadium, LAWN_COURTS, LIME, oval, PASSAGE, PITCH, SHELTERS, SOUTH_RING, SPRINT, STADIUM_RING, TEAL, TENNIS_HALF, TENNIS_LEVEL, TENNIS_RING, TRACK, TRACK_WIDTH
} from './sports-ground.js';

// Paint of the sports grounds: running track, pitch and courts in the sunken
// stadium, the caged pitches with the pine wood beside them, and the tennis courts.
// The game's own courts are taken away first. Sizes of the markings are the usual ones.

const court = paint => Object.freeze({ kind: KIND.court, paint });
const SPORT = Object.freeze({
  runoff: court('#c79a90'), turf: court('#58a464'), mown: court('#63ad6c'), track: court('#df8a7d'), teal: court('#5fc5b8'), lime: court('#7dc96f'), border: court('#d9857a'), rim: court('#4fa583'),
  strip: court('#3f8fdc'), light: court('#8cc6f0'), hard: court('#3c74d2'), surround: court('#86b79b'), cage: court('#4b9a62'), crimson: court('#b9625f'),
  mauve: Object.freeze({ kind: KIND.brick, paint: '#c3a79c' }), lawn: Object.freeze({ kind: KIND.soil, paint: '#c9cf92' })
});
const TODAY = Object.freeze({ turf: Object.freeze({ kind: KIND.grass, paint: GRASS_CARE[2] }), track: court('#da8267'), court: court('#7cc49a'), tennis: court('#dea271') });
// On the sunken floor the lift does not spread thin sheets with the distance, so they lie further apart.
const on = step => FLOOR + .015 * step;
/** The middle of the road beside the stadium, from its bend southwards; the courts are on its right. */
const ROADSIDE = along([-29.81, 42.28], [-70.42, -28.45]);
const pairs = ring => ring.map(({ x, z }) => [x, z]), closed = ring => [...ring, ring[0]];
const arc = (at, [u, v], radius, from, to, steps = 12) => curve([0, 0], radius, from, to, steps).map(([a, b]) => at(u + a, v + b));

/** Track, pitch and courts on the floor of the stadium. */
function stadium(s) {
  s.clear(STADIUM_RING, [TODAY.turf, TODAY.track, PAINT.white]); s.clear(BASKET_RING, [TODAY.court, PAINT.white]);
  s.repaint(pairs(SPORTS_CUT_RING), PAINT.wild, SPORT.runoff);
  const { inner, lanes, lane, middle } = TRACK, line = (points, y = 2, width = .1) => s.line(points, { width, y: on(y) });
  s.area(SPORT.turf, oval(inner), on(1)); s.between(SPORT.track, oval(inner), oval(inner + TRACK_WIDTH), on(1));
  s.area(SPORT.track, SPRINT, on(2));
  for (let k = 1; k <= lanes; k++) line(closed(oval(inner + k * lane - (k === lanes ? .05 : 0))));
  s.line(closed(oval(inner + .06)), { paint: PAINT.slab, width: .16, y: on(2) });
  for (let k = 0; k <= lanes; k++) line([inStadium(TRACK.to, middle + inner + k * lane), inStadium(TRACK.sprint, middle + inner + k * lane)], 3);
  for (const u of [TRACK.from + 1.6, TRACK.to - 1.2, TRACK.sprint - 1.4]) line([inStadium(u, middle + inner), inStadium(u, middle + inner + TRACK_WIDTH)], 4, .14);

  // The football pitch, mown in bands.
  const { from, to, half } = PITCH, at = (u, v) => inStadium(u, PITCH.middle + v), long = to - from, wide = long / 12, mid = (from + to) / 2;
  for (let k = 0; k < 12; k += 2) s.area(SPORT.mown, box(at, [from + k * wide, from + (k + 1) * wide], [-half, half]), on(2));
  s.outline(box(at, [from, to], [-half, half]), { y: on(3), width: .13 }); line([at(mid, -half), at(mid, half)], 3, .13); line(arc(at, [mid, 0], 4.57, 0, 360, 24), 3, .13);
  for (const [end, way] of [[from, 1], [to, -1]]) {
    const area = (deep, side) => line([at(end, -side), at(end + way * deep, -side), at(end + way * deep, side), at(end, side)], 3, .13), bend = Math.acos(2.75 / 4.57) * 180 / Math.PI, turn = way > 0 ? 0 : 180;
    area(8.25, 10.08); area(2.75, 4.58); line(arc(at, [end + way * 5.5, 0], 4.57, turn - bend, turn + bend, 8), 3, .13);
    s.area(PAINT.white, arc(at, [end + way * 5.5, 0], .16, 0, 300, 5), on(3));
  }

  // Four basketball courts at the foot of the northern stand.
  s.area(SPORT.teal, TEAL, on(1)); s.area(SPORT.border, BORDER, on(1)); s.area(SPORT.lime, LIME, on(2)); s.area(SPORT.rim, [inCourts(38.3, .15), inCourts(39.55, .15), inCourts(39.3, 15.6), inCourts(38.3, 15.6)], on(1));
  COURTS.middles.forEach((a, n) => {
    const last = n === 3, across = last ? 3.5 : COURTS.half, b0 = COURTS.from + (last ? .3 : 0), b1 = COURTS.to - (last ? .3 : 0), centre = (b0 + b1) / 2;
    s.outline(box(inCourts, [a - across, a + across], [b0, b1]), { y: on(3), width: .1 }); line([inCourts(a - across, centre), inCourts(a + across, centre)], 3); line(arc(inCourts, [a, centre], .9, 0, 360, 16), 3);
    for (const [end, way] of [[b0, 1], [b1, -1]]) {
      const hoop = end + way * .8, turn = way * 90, reach = Math.min(3.3, across - .3), open = Math.acos(Math.min(1, reach / 3.375)) * 180 / Math.PI;
      line([inCourts(a - reach * way, end), ...arc(inCourts, [a, hoop], 3.375, turn + 90 - open, turn - 90 + open, 14), inCourts(a + reach * way, end)], 3);
      line([inCourts(a - 1.22, end), inCourts(a - 1.22, end + way * 2.9), inCourts(a + 1.22, end + way * 2.9), inCourts(a + 1.22, end)], 3); line(arc(inCourts, [a, end + way * 2.9], .9, turn - 90, turn + 90, 8), 3);
    }
    if (!n) return;                    // the others carry a smaller court across their middle as well
    for (const b of [centre - 2.4, centre + 2.4]) line([inCourts(a - 3.1, b), inCourts(a + 3.1, b)], 3, .08);
    line([inCourts(a, centre - 2.4), inCourts(a, centre + 2.4)], 3, .08);
  });

  // Blue strips for warming up, lighter in their middle.
  for (const [u0, u1] of BLUE) {
    const third = (u1 - u0) / 3;
    s.area(SPORT.strip, box(inStadium, [u0, u1], BLUE_ACROSS), on(1)); s.area(SPORT.light, box(inStadium, [u0 + third, u1 - third], BLUE_ACROSS), on(2));
    s.outline(box(inStadium, [u0 + .25, u1 - .25], [BLUE_ACROSS[0] + .3, BLUE_ACROSS[1] - .3]), { y: on(3), width: .09 });
  }
}

/** The caged pitches, the way between them and the wood with its covered ways. */
function cages(s) {
  const [long, short] = CAGES, [[p0, p1], [q0, q1]] = PASSAGE, path = [long.across[1] - .1, long.across[1] - 1.9];
  s.area(SPORT.mauve, [inStadium(36.4, -.1), inStadium(74.6, -.1), inStadium(78.2, -.15), inStadium(93, -.6), inStadium(93.3, -22.7), inStadium(p1, -22.7), inStadium(p1, q1), inStadium(p0, q1), inStadium(p0, path[1]), inStadium(36.4, path[1])], LEVEL.road);
  s.area(PAINT.litter, [inStadium(35.6, path[1]), ROADSIDE.at(42.6, 5.2), ROADSIDE.at(.8, 5.2), inStadium(p0, path[1])], LEVEL.road);
  s.area(PAINT.lawn, box(inStadium, [long.along[1] + .1, p0], [long.across[0], path[0]]), LEVEL.paving);
  for (const line of SHELTERS) { const f = along(...line); s.strip(SPORT.mauve, [f.at(-.45), f.at(f.length + .3)], -.95, .95, LEVEL.paving); }
  // A strip with clipped shrubs keeps the short pitch from the road.
  s.area(PAINT.litter, rounded(box(inStadium, [p1 + .1, 93.2], [short.across[1] - .15, -24.7]), .5), LEVEL.paving);
  s.line([inStadium(p1 + .4, -24.75), inStadium(93.2, -24.75)], { paint: PAINT.kerb, width: .18 });
  for (let u = p1 + 1; u < 93; u += 1.9) s.line([inStadium(u, -24.75), inStadium(u + .3, -24.75)], { paint: PAINT.yellow, width: .22, y: LEVEL.letter });
  for (let v = -4; v > -21; v -= 1.35) s.line([inStadium(90.3, v), inStadium(92.8, v - 1.2)], { width: .08 });
  for (const { along: [u0, u1], across: [v0, v1], halves } of CAGES) {
    s.area(SPORT.cage, box(inStadium, [u0, u1], [v0, v1]), LEVEL.paving);
    const lengthwise = halves === 2, [e0, e1, w0, w1] = lengthwise ? [u0, u1, v1, v0] : [v1, v0, u0, u1], at = lengthwise ? inStadium : (e, w) => inStadium(w, e), part = (e1 - e0) / halves, m = (w0 + w1) / 2;
    for (let k = 0; k < halves; k++) {
      const from = e0 + k * part + .75, to = e0 + (k + 1) * part - .75, half = (w1 - w0) / 2 - .6, line = points => s.line(points, { width: .09 });
      s.outline(box(at, [from, to], [m - half, m + half]), { width: .09 }); line([at((from + to) / 2, m - half), at((from + to) / 2, m + half)]); line(arc(at, [(from + to) / 2, m], 1.5, 0, 360, 16));
      for (const [end, way] of [[from, 1], [to, -1]]) line([...arc(at, [end, m - .75], 3, way > 0 ? -90 : 270, way > 0 ? 0 : 180, 7), ...arc(at, [end, m + .75], 3, way > 0 ? 0 : 180, 90, 7)]);
    }
  }
}

/** The bays along road 681 end before the crossing; a red foot strip runs behind them. */
function roadside(s) {
  const k = ROADSIDE;
  s.strip(PAINT.lot, [k.at(1.3), k.at(78.6)], 1.6, 4.4); s.bays(k.at(72.6, 4.35), k.at(7.2, 4.35), { deep: 2.6 });
  s.bed(rounded([k.at(73.4, 4.6), k.at(76.4, 4.6), k.at(76.4, 1.9), k.at(73.4, 1.9)], 1.2), PAINT.litter);
  s.strip(SPORT.crimson, [k.at(1.4), k.at(42.4)], 4.4, 5.25, LEVEL.paving);
  const yellow = { paint: PAINT.yellow, width: .1 };
  s.line([k.at(1.5, 1.85), k.at(1.5, 4.25), k.at(7, 4.25), k.at(7, 1.85), k.at(1.5, 1.85)], yellow);
  for (let u = 1.7; u < 6.6; u += .8) s.line([k.at(u, 1.9), k.at(Math.min(7, u + 1.1), 4.2)], yellow);
  s.hump(k.at(0, -2.95), k.at(0, 1.75), 1.5);
}

/** The tennis lawn beside the stadium, and the blue hard courts before the law school. */
function tennis(s) {
  const lines = (at, { middles, from, to }) => {
    const middle = (from + to) / 2, half = TENNIS_HALF, thin = { width: .09 };
    for (const m of middles) {
      s.outline(box(at, [m - half, m + half], [from, to]), thin);
      for (const side of [-1, 1]) { s.line([at(m + side * 2.06, from), at(m + side * 2.06, to)], thin); s.line([at(m - 2.06, middle + side * 3.2), at(m + 2.06, middle + side * 3.2)], thin); }
      s.line([at(m, middle - 3.2), at(m, middle + 3.2)], thin);
    }
  };
  s.clear(TENNIS_RING, [TODAY.tennis, PAINT.white]);
  s.area(PAINT.lawn, TENNIS_RING, LEVEL.road); s.area(SPORT.lawn, rounded(TENNIS_LEVEL, .6), LEVEL.lot);
  lines(inStadium, LAWN_COURTS);
  s.clear(SOUTH_RING, [TODAY.court, PAINT.white]); s.area(SPORT.surround, SOUTH_RING, LEVEL.road);
  const across = (m, u) => inStadium(u, m), { from, to } = HARD_COURTS;
  for (const m of HARD_COURTS.middles) s.area(SPORT.hard, box(across, [m - TENNIS_HALF - .05, m + TENNIS_HALF + .05], [from - .05, to + .05]), LEVEL.paving);
  lines(across, HARD_COURTS);
}

export function sports(s) { stadium(s); cages(s); roadside(s); tennis(s); }
