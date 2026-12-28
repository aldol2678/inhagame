import { SPORTS_CUT_RING } from '../stadium-stands-layout.js';
import { GRASS_CARE, KIND } from './ground-kinds.js';
import { along, curve, LEVEL, PAINT, rounded } from './road-tools.js';
import {
  ARCS, BASKET_RING, BLUE, BLUE_ACROSS, BORDER, box, CAGES, COURT_LANE, COURTS, FLOOR, HARD_COURTS, inCourts, inStadium, LAWN_COURTS, LIME, oval, PASSAGE, PITCH, SHELTERS, SMALL, SOUTH_RING, SPORT, SPRINT, STADIUM_RING, TEAL, TENNIS_HALF, TENNIS_LEVEL, TENNIS_RING, TRACK, TRACK_WIDTH
} from './sports-ground.js';
import { ACROSS, onRoad } from './stadium-road.js';

// Paint of the sports grounds: running track, pitch and courts in the sunken
// stadium, the caged pitches with the pine wood beside them, and the tennis courts.
// The caged pitch in the west is part of stadium-west-plan.js.
// The game's own courts are taken away first. Sizes of the markings are the usual ones.

const court = paint => Object.freeze({ kind: KIND.court, paint });
const TODAY = Object.freeze({ turf: Object.freeze({ kind: KIND.grass, paint: GRASS_CARE[2] }), track: court('#da8267'), court: court('#7cc49a'), tennis: court('#dea271') });
/** The pale blue kerb along the inner lane. */
const KERB = Object.freeze({ kind: KIND.marking, paint: '#9fb7d8' });
// On the sunken floor the lift does not spread thin sheets with the distance, so they lie further apart.
const on = step => FLOOR + .015 * step;
const pairs = ring => ring.map(({ x, z }) => [x, z]), closed = ring => [...ring, ring[0]];
const arc = (at, [u, v], radius, from, to, steps = 12) => curve([0, 0], radius, from, to, steps).map(([a, b]) => at(u + a, v + b));

/** The lines of a small pitch from goal to goal along the first direction of `at`, `deep` the reach of its goal areas. */
export function smallPitch(s, at, [e0, e1], [w0, w1], deep = 3, { more = {}, inset = [.75, .6] } = {}) {
  const from = e0 + inset[0], to = e1 - inset[0], m = (w0 + w1) / 2, half = Math.abs(w1 - w0) / 2 - inset[1], line = points => s.line(points, { width: .09, ...more });
  s.outline(box(at, [from, to], [m - half, m + half]), { width: .09, ...more }); line([at((from + to) / 2, m - half), at((from + to) / 2, m + half)]); line(arc(at, [(from + to) / 2, m], Math.min(1.5, half / 2.6), 0, 360, 16));
  for (const [end, way] of [[from, 1], [to, -1]]) line([...arc(at, [end, m - .75], deep, way > 0 ? -90 : 270, way > 0 ? 0 : 180, 7), ...arc(at, [end, m + .75], deep, way > 0 ? 0 : 180, 90, 7)]);
}

/** Track, pitch and courts on the floor of the stadium. */
function stadium(s) {
  s.clear(STADIUM_RING, [TODAY.turf, TODAY.track, PAINT.white]); s.clear(BASKET_RING, [TODAY.court, PAINT.white]);
  s.repaint(pairs(SPORTS_CUT_RING), PAINT.wild, SPORT.runoff);
  const { inner, lanes, lane, middle } = TRACK, line = (points, y = 2, width = .1) => s.line(points, { width, y: on(y) });
  s.area(SPORT.turf, oval(inner), on(1)); s.between(SPORT.track, oval(inner), oval(inner + TRACK_WIDTH), on(1));
  s.area(SPORT.track, SPRINT, on(2));
  for (let k = 1; k <= lanes; k++) line(closed(oval(inner + k * lane - (k === lanes ? .05 : 0))));
  s.line(closed(oval(inner + .06)), { paint: KERB, width: .16, y: on(2) });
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

  // A small pitch in either bend behind the goals.
  for (const { us, vs } of SMALL) smallPitch(s, (e, w) => inStadium(w, e), vs, us, 2, { more: { y: on(3) }, inset: [0, 0] });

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

  // Mats for warming up in three fields, the middle one lighter; and two arcs beside them.
  BLUE.forEach(([from, to], n) => {
    const pale = n === BLUE.length - 2, part = (a, b) => box(inStadium, [from + (to - from) * a + .04, from + (to - from) * b - .04], BLUE_ACROSS);
    for (const [a, b, paint] of [[0, .375, pale ? SPORT.light : SPORT.strip], [.375, .625, pale ? SPORT.cream : SPORT.light], [.625, 1, pale ? SPORT.light : SPORT.strip]]) s.area(paint, part(a, b), on(1));
  });
  for (const radius of ARCS.radii) line(arc(inStadium, ARCS.at, radius, 180, 360), 2, .12);
}

/** Where no hills are drawn: the ground round the caged pitches and the way between them. With hills it lies as north-stand.js has it. */
export function cageYard(s) {
  const [long, short] = CAGES, [[p0, p1], [, q1]] = PASSAGE, path = [long.across[1] - .1, long.across[1] - 1.9];
  s.area(SPORT.mauve, [inStadium(36.4, -.1), inStadium(74.6, -.1), inStadium(78.2, -.15), inStadium(93, -.6), inStadium(93.3, -22.7), inStadium(p1, -22.7), inStadium(p1, q1), inStadium(p0, q1), inStadium(p0, path[1]), inStadium(36.4, path[1])], LEVEL.road);
  s.area(PAINT.lawn, box(inStadium, [long.along[1] + .1, p0], [long.across[0], path[0]]), LEVEL.paving);
  // A strip with clipped shrubs keeps the short pitch from the road.
  s.area(PAINT.litter, rounded(box(inStadium, [p1 + .1, 93.2], [short.across[1] - .15, -24.7]), .5), LEVEL.paving);
  s.line([inStadium(p1 + .4, -24.75), inStadium(93.2, -24.75)], { paint: PAINT.kerb, width: .18 });
  for (let u = p1 + 1; u < 93; u += 1.9) s.line([inStadium(u, -24.75), inStadium(u + .3, -24.75)], { paint: PAINT.yellow, width: .22, y: LEVEL.letter });
  for (let v = -4; v > -21; v -= 1.35) s.line([inStadium(90.3, v), inStadium(92.8, v - 1.2)], { width: .08 });
}

/** The caged pitches, and the wood beside the road with its covered ways. */
function cages(s) {
  const [long] = CAGES, path = long.across[1] - 1.9;
  s.area(PAINT.litter, [inStadium(35.6, path), onRoad(43.6, ACROSS.strip), onRoad(.8, ACROSS.strip), inStadium(PASSAGE[0][0], path)], LEVEL.road);
  for (const line of SHELTERS) { const f = along(...line); s.strip(SPORT.mauve, [f.at(-.45), f.at(f.length + .3)], -.95, .95, LEVEL.paving); }
  for (const { along: [u0, u1], across: [v0, v1], halves } of CAGES) {
    s.area(SPORT.cage, box(inStadium, [u0, u1], [v0, v1]), LEVEL.paving);
    const lengthwise = halves === 2, [e0, e1, w0, w1] = lengthwise ? [u0, u1, v1, v0] : [v1, v0, u0, u1], at = lengthwise ? inStadium : (e, w) => inStadium(w, e), part = (e1 - e0) / halves;
    for (let k = 0; k < halves; k++) smallPitch(s, at, [e0 + k * part, e0 + (k + 1) * part], [w0, w1]);
  }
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

/** The lane between the lawn and the hard courts. */
function courtLane(s) {
  const { fence, kerb, south, bays: [from, to], deep, lean } = COURT_LANE, field = places => places.map(([u, v]) => inStadium(u, v));
  s.area(PAINT.road, field([[kerb, .5], [kerb, -18.6], [1.4, -20.7], [-.72, -21.4], [-.73, -23.6], [-4.5, -23.6], [south, -20], [south, .5]]));
  s.area(PAINT.litter, field([[fence, .3], [kerb, .3], [kerb, -18.6], [1.55, -20.2], [fence, -20.2]]));
  s.bays(inStadium(kerb, from), inStadium(kerb, to), { deep, lean, pitch: 1.65, share: .34 });
}

export function sports(s) { stadium(s); cages(s); tennis(s); courtLane(s); }
