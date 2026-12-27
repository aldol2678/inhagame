import { SITE_FEATURES } from '../basic-campus.js';
import { CAMPUS_PATH_WIDTHS, CAMPUS_ROADS } from '../campus-road-layout.js';
import { AGORA } from '../roadview-layout.js';
import { CAMPUS_FRAME } from './campus-map.js';
import { GATE_LANE, HALLS_ROAD, HALLS_ROAD_WIDTH, LAW_AISLE, LAW_ROAD, PLANE_WALK, PLANE_WALK_WIDTH } from './campus-ways.js';
import { BANK_BOW, BOW_WAY, CANAL_ENDS, CANAL_SIDES, canalAt, CAR_ROWS, CROSS_LANES, KEPT_CLEAR, LAWN_KERB, LAWN_NOSE } from './canal-roads.js';
import { backRing } from './hall-back.js';
import { HALL_BANK, HALL_PORCH, hallStrip } from './hall-front.js';
import { hallBack, junction, upperRoad } from './hall-plan.js';
import { DECK } from './fountain-garden.js';
import { fountainGarden, fountainRoads } from './fountain-plan.js';
import { EAST_KERB, HALF_MOON, LAWN_TIP } from './gate-front.js';
import { eastLane, gatePavement, gateSquare, gateYards } from './gate-plan.js';
import { between } from './library-frame.js';
import { BASE, BED, bend, EAST, FLIGHT, FLIGHTS, frontAt, frontOf, frontRing, LAWN_BEDS, LOOKOUT, pavingLevel, PODIUM, PODIUM_END, podiumEdge, ROW, stripEdge, TERRACE, terraceEdge, WAY, wayFrom, WEST } from './library-front.js';
import { BLOCK_PATH, COURT, FANS, FIELD, FOOTWAY, FRAME, MAT, RINGS, SLAB_PATHS, SMALL_LOT, STONES, turn, YARD } from './library-garden.js';
import { pondBank, pondBed, pondWood, shoreWalk } from './pond-plan.js';
import { REAL_ZONES } from './real-ground.js';
import { LEVEL, PAINT, Sheets, along, beside, curve, rounded } from './road-tools.js';
import { cageYard, sports } from './sports-plan.js';
import { stadiumRoad } from './stadium-road-plan.js';
import { bigLot, stadiumWest } from './stadium-west-plan.js';
import { northStand } from './stand-plan.js';
import { planeAvenue } from './avenue-plan.js';
import { loadLiftField } from './lift.js';
import { finish } from './steps.js';
import { fiveEast } from './five-east-plan.js';
import { fiveCourt, fiveLane } from './five-plan.js';
import { studentFront } from './student-front-plan.js';
import { studentSquare } from './student-plan.js';
import { GATE_ISLAND } from './street-things.js';
import { COLLEGE_LINE } from './side-lane.js';
import { northGate } from './north-gate-plan.js';
import { collegeYard, farLot, sideLane } from './side-plan.js';
import { techLane, techSquare } from './tech-plan.js';
import { brickWalk, planeLane, ringLane, towerPlaza, towerSquare } from './tower-plan.js';
import { DREAM_FRONT, DREAM_TERRACE, dreamAt, HALLS_YARD } from './house-annexes.js';
import { dormCourt, eveningLot, nabiCourt, twoLane, westLot } from './house-yards.js';

// Where asphalt, parking bays, crossings and road lettering lie on the real campus, read by eye from aerial photographs and
// brought onto the roads of the game. Only lettering that could be read is written. Where the game's roads or houses stand
// differently, the pattern follows the game. Sheets are paint: they change nothing about where one can walk.

const LIBRARY = [[19.57, 42.27], [5, 14.95], [4.41, 13.79], [-16.99, -25.3], [-25.64, -39.68], [-27.22, -45.04]];

/** Lawn between the edge of today's terrain and the land beyond the campus. */
function borders(s, terrain = [-181, -180, 308, 229.53]) {
  const { minX, minZ, width, depth } = CAMPUS_FRAME, maxX = minX + width, maxZ = minZ + depth, [x0, z0, x1, z1] = terrain;
  for (const [a, b, c, d] of [[minX, minZ, x0, maxZ], [x1, minZ, maxX, maxZ], [x0, minZ, x1, z0], [x0, z1, x1, maxZ]]) s.area(PAINT.wild, [[a, b], [c, b], [c, d], [a, d]], 0);
}

/** Straight pieces of a lane leave a wedge open where it turns; a round sheet below them fills it. Where the lawns get a kerb of their own (lawnEdge, canalRoads) it is only the wedge. */
function bends(s) {
  const lanes = [...SITE_FEATURES.filter(({ kind }) => kind === 'path').map(({ id, vertices }) => ({ width: CAMPUS_PATH_WIDTHS[id], vertices })), ...CAMPUS_ROADS], degrees = (dx, dz) => Math.atan2(dz, dx) * 180 / Math.PI;
  const KERBED = [...LIBRARY.slice(3, 5), CROSS_LANES.west.line[1], CROSS_LANES.east.line[0]];
  for (const { width = 3.5, vertices } of lanes) for (let k = 1; k < vertices.length - 1; k++) {
    const [a, { x, z }, b] = vertices.slice(k - 1, k + 2), round = (from, to, steps) => curve([x, z], width / 2, from, to, steps);
    if (!KERBED.some(([u, v]) => Math.hypot(u - x, v - z) < .1)) { s.area(PAINT.road, round(0, 337.5, 15), .017); continue; }
    const before = degrees(x - a.x, z - a.z), turn = ((degrees(b.x - x, b.z - z) - before + 540) % 360) - 180, more = Math.sign(turn), side = more * -90;
    if (Math.abs(turn) > 3) s.area(PAINT.road, [[x, z], ...round(before + side - more * 5, before + turn + side + more * 5, 3)], .017);
  }
}

/** Grass where the game has asphalt: the asphalt goes, or its old edge would show beside the new kerb. */
function grassOver(s, paint, ring) { s.clear(ring, [PAINT.road]); s.area(paint, ring); }

/** Both roads along the canal, as wide as they really are: a lane beside the grass, slanting bays on the outside, corners barred in yellow where the cross lanes come in, and the narrow way around the end of the pool. */
function canalRoads(s) {
  const { gate, bank, hall } = CANAL_ENDS, places = ring => ring.map(([a, b]) => canalAt(a, b)), lay = (paint, ring, y) => s.area(paint, places(ring), y), quad = (paint, a0, a1, b0, b1, y) => lay(paint, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], y);
  const { west, east } = CANAL_SIDES;
  // The game's asphalt comes closer to the water.
  for (const ring of [[[bank, -2.9], [bank, west.bank], ...BANK_BOW.slice(0, 3), [33.75, -2.9]], [[33.8, 2.9], ...BANK_BOW.slice(10), [bank, east.bank], [bank, 2.9]]]) grassOver(s, PAINT.wild, places(ring));
  for (const { bank: kerb, cars, lawn } of [west, east]) { quad(PAINT.lane, gate, hall, kerb, cars + Math.sign(kerb) * .08); quad(PAINT.lot, gate, hall, cars, lawn, LEVEL.lot); }
  quad(PAINT.patch, -.42, 9.07, 5.9, 7.45, LEVEL.lot);
  for (const { side, many, from, to, lean } of CAR_ROWS) {
    const { cars, lawn } = CANAL_SIDES[side], look = { deep: Math.abs(lawn - cars), pitch: (to - from) / many, share: 1 };
    if (side === 'west') s.bays(canalAt(from, lawn), canalAt(to, lawn), { ...look, lean }); else s.bays(canalAt(to, lawn), canalAt(from, lawn), { ...look, lean: -lean });
  }
  for (const ring of KEPT_CLEAR.map(places)) { s.outline(ring, { paint: PAINT.yellow, width: .1 }); s.hatch(ring, canalAt(0, 0), canalAt(0, 1), { paint: PAINT.yellow, width: .085, step: .34 }); }

  // Between the pool and the red half-moon of the main gate.
  s.area(PAINT.lane, [canalAt(gate, west.lawn), ...HALF_MOON.line, canalAt(gate, east.lawn), canalAt(gate, east.bank), canalAt(bank, east.bank), canalAt(bank, west.bank), canalAt(gate, west.bank)]);
  // Every half is a way of its own: beside the gate the western one leads away from it and the eastern one towards it, before 본관 it is the other way round.
  const [w, e] = [-6.5, 6.1], say = (word, a, b, ahead, high = 1.25) => s.word(word, canalAt(a, b), canalAt(a + ahead, b), { size: .4, high, gap: .1, width: .075 }), arrow = (from, to, b, bend = 0) => s.arrow(canalAt(from, b), canalAt(to, b), { bend });
  say('일방', -20.8, w, 1); say('통행', -22.5, w, 1); arrow(-19.6, -17.1, w); say('출구', -8.4, w, 1, 1.5); arrow(-7.3, -4.7, w, -1);
  say('일방', 21.75, w, -1); say('통행', 23.6, w, -1); arrow(20.65, 18.25, w); say('출구', 14.85, w, -1); arrow(13.7, 11.2, w, 1); arrow(3.3, .85, w, 1);
  say('일방', -19.1, e, -1); say('통행', -17.35, e, -1); arrow(-20.2, -22.7, e); say('출구', -31.9, e, -1); arrow(-33.05, -35.2, e, 1);
  say('일방', 10.7, e, 1); say('통행', 9, e, 1); arrow(11.9, 14.4, e); say('출구', 28.2, e, 1); arrow(29.05, 31.6, e, -1);

  // Both end at the foot of the great stairs.
  const { toe, flights: [left, right] } = HALL_BANK, end = hall - .05, foot = ([u0, u1]) => hallStrip(u0, u1, toe - .2, toe).slice(0, 2);
  s.area(PAINT.lane, [canalAt(end, west.lawn), canalAt(end, west.bank), ...foot([left[0] - .5, left[1] + .4]).reverse()]);
  s.area(PAINT.lane, [canalAt(end, east.bank), ...foot([right[0] - .4, right[1] + .5]), canalAt(end, east.lawn)]);
  lay(PAINT.lane, [...BANK_BOW, [34.6, east.bank + .08], ...BOW_WAY, [34.6, west.bank - .08]]);
  lay(PAINT.sand, [[32.15, -.75], [33.3, -.95], [34.3, -.7], [34.5, .1], [34.2, .8], [33.1, .95], [32.1, .7]]);           // where people step up to the water
}

/** The lanes across the lawns, one way to the west, between kerbs of their own: the game has them wider and a little farther south. */
function lawnLanes(s) {
  const { west, east } = CROSS_LANES, SIGN = { size: .42, high: 1.3, gap: .1, width: .08 };
  const w = along(...west.line), e = along(...east.line), on = f => ([u, v]) => f.at(u, -v), [atWest, atEast] = [on(w), on(e)];
  // The western one opens into the road before 정석 around the nose of the northern lawn.
  s.area(PAINT.road, [...west.south.map(atWest), ...[...west.north].reverse().map(atWest), ...LAWN_NOSE.slice(1, 7), [-15.1, -21.1], west.line[0]]);
  s.area(PAINT.lane, [...east.south, ...[...east.north].reverse()].map(atEast));
  for (const [at, { south, north }, end] of [[atWest, west, 36.9], [atEast, east, 38.4]]) for (const [kerb, v] of [[south, -2.1], [north, 2.7]]) {
    const inside = kerb.filter(([u]) => u < end), [u0, u1] = [inside[0][0], end], last = kerb.at(-1)[1];
    grassOver(s, PAINT.lawn, [...inside, [u1, last], [u1, v], [u0, v]].map(at));
  }
  s.bump(atWest([3.9, .3]), atWest([3.9, 2.35])); s.arrow(atWest([3.35, 1.2]), atWest([1.45, 1.2]), { bend: -1 }); s.word('출구', atWest([5, 1.35]), atWest([0, 1.35]), SIGN);
  s.arrow(atWest([9.2, 1.4]), atWest([6.5, 1.4]), { crossed: true }); s.arrow(atWest([22.8, 1.5]), atWest([20.05, 1.5]));
  s.bump(atEast([4.6, -1.05]), atEast([4.6, .9])); s.word('출구', atEast([8.55, .3]), atEast([0, .3]), SIGN); s.arrow(atEast([7.6, .3]), atEast([5.3, .3])); s.arrow(atEast([20.9, .7]), atEast([18.4, .7])); s.arrow(atEast([38, .6]), atEast([35.6, .6]));
}

/** West of the lawns the road is narrower than the game's where it passes 정석, and wider from the fork to the gate; there a white line runs along the kerb. */
function lawnEdge(s) {
  grassOver(s, PAINT.lawn, [...LAWN_KERB.slice(0, 8), [-24.75, -44.4], [-23.35, -40.6], [-14.9, -26.5]]); grassOver(s, PAINT.lawn, LAWN_NOSE);
  s.area(PAINT.road, [...LAWN_KERB.slice(7), along(GATE_LANE[3], GATE_LANE[4]).at(9.35), ...[...GATE_LANE.slice(2, 4)].reverse(), [-22.17, -53.98], [-26.57, -46.49], [-26.9, -45.7]]);
  s.line(beside([...LAWN_KERB.slice(7), ...LAWN_TIP.slice(1, 3)], .24), { width: .1 });
}

/** The road between the library and the lawns, and the fork at its southern end. */
function libraryRoad(s) {
  s.strip(PAINT.cycle, LIBRARY, 1.75, 2.95, LEVEL.paving);
  s.line(beside(LIBRARY, 1.78), { width: .1 }); s.line(beside(LIBRARY, 2.92), { width: .1, paint: PAINT.kerb });
  const main = along(LIBRARY[2], LIBRARY[3]), on = along(LIBRARY[3], LIBRARY[4]), down = along([-26.57, -46.49], [-22.17, -53.98]), short = along(LIBRARY[5], GATE_LANE[0]);
  // Before the library it is laid in pale concrete, with joints across and one along its middle and room for a row of cars; a hump leads down to it.
  const [from, to, many] = [6.6, 38.4, 6], joint = (p, q) => s.line([p, q], { paint: PAINT.edge, width: .06 });
  s.strip(PAINT.road, [main.at(10.4), main.at(to)], -2.9, -1.6);
  s.strip(PAINT.cement, [main.at(from), main.at(10.4)], -1.75, 1.75, LEVEL.lot); s.strip(PAINT.cement, [main.at(10.4), main.at(to)], -2.9, 1.75, LEVEL.lot);
  for (let k = 1; k <= many; k++) { const u = from + (to - 1.1 - from) * k / many; joint(main.at(u, u > 10.4 ? -2.9 : -1.75), main.at(u, 1.7)); }
  joint(main.at(from + .1), main.at(to - 1.1)); s.hump(main.at(from - .8, -1.75), main.at(from - .8, 1.75), 1.6);
  s.limit(20, on.at(9.4, .25), on.at(20, .25), { radius: .66 }); s.word('천천히', on.at(11.4, .2), on.at(20, .2), { size: .44, high: 1.1, gap: .1, width: .085 });
  for (const u of [11.9, 14.9, 17.9, 22.6, 28.4, 31.5, 35.7]) s.park([[-1.25, -2.85], [1.25, -2.85], [1.25, -1.65], [-1.25, -1.65]].map(([ahead, out]) => main.at(u + ahead, out)), .9);
  // The planted island in the fork, with a cobbled way through it that leads from one crossing to the other. Today's crossings lie elsewhere.
  for (const ring of [[[-14, 9.6], [-14, 13.6], [-18, 15.8], [-18.4, 14.2], [-15.8, 13.4], [-15.8, 9.6]], [[-19.3, 9.6], [-18.7, 12.2], [-20.8, 13.5], [-22.6, 12.2], [-21, 9.6]], [[-12, 13.2], [-12.2, 14.2], [-18.4, 15.6], [-18.2, 14.4]]]) s.clear(frontRing(ring), [PAINT.white, PAINT.yellow, PAINT.dashes]);
  s.clear(frontRing([[-15.2, 7.4], [-15.2, 15.4], [-19.6, 20], [-26, 30.6], [-31, 28], [-29.2, 19], [-29.2, 9.4], [-22, 7.2]]), [PAINT.white]);         // nor do the edges of its lanes
  s.bed(rounded(frontRing([[-20.65, 13.15], [-24.2, 10.95], [-24.95, 11.5], [-25.15, 19.3], [-24.5, 20.1]]), .5), PAINT.litter);
  s.area(PAINT.cobble, frontRing([[-21.9, 12.42], [-22.75, 11.9], [-25.06, 15.4], [-25.12, 17.35]]), LEVEL.fill);
  s.zebra(...frontRing([[-19.05, 11.55], [-21.15, 12.6]]), 1.5, { bar: .24, step: .42 });
  s.word('진입/금지', down.at(10.75, -.92), down.at(0, -.92), { size: .7, high: .5, gap: .12, width: .085 }); s.arrow(down.at(9.6, -.82), down.at(7.4, -.82), { crossed: true });
  s.word('진입/금지', short.at(6.8), short.at(0), { size: .74, high: 1.05 }); s.arrow(short.at(4.9), short.at(2.6), { crossed: true });
}

/**
 * The terrace before the library, five metres above its road, with pale bands in the paving; the promenade that leads on to the
 * junction, the way with low steps down to the lane at the other end, and the place between the two stairs.
 */
function libraryFront(s) {
  const lay = (paint, corners, y = LEVEL.paving) => s.area(paint, frontRing(corners), y), level = ([x, z]) => pavingLevel(frontOf(x, z)[0]);
  const inner = u => u < BASE ? wayFrom(u) : u < 4.6 ? .02 : u < 13.2 ? -1.33 : u < 16.05 ? -5.5 : u < 35.5 ? -4.05 : u < DECK.side ? -1.4 : .28;
  const outer = u => u < BED.north ? WAY.to : terraceEdge(u) - .02, { south, north, edge, side } = TERRACE, across = (paint, [u0, u1], v0, v1, y) => lay(paint, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y);
  s.raised(level, () => {
    // Fields of beige slabs under a net of pale bands: one along the edge, one in line with the top of the stairs, one at every post and between two of them.
    const stops = [south, BASE, BED.north, 4.6, WEST, 13.2, 16.05, 35.5, EAST, 44.7, DECK.side, 66, ...Array.from({ length: 9 }, (_, k) => LOOKOUT.middle + LOOKOUT.half * (k / 4 - 1)), north].sort((a, b) => a - b), curb = .4, half = .11;
    stops.slice(1).forEach((b, k) => {
      const a = stops[k], [[i, o], [j, q]] = [a + 1e-6, b - 1e-6].map(u => [inner(u), outer(u)]);
      lay(PAINT.sandstone, [[a, i], [b, j], [b, q - curb], [a, o - curb]]); lay(PAINT.kerb, [[a, o - curb], [b, q - curb], [b, q], [a, o]]);
      if (a >= BED.north) for (const v of [2.45, edge + .05]) if (q > v + 1 || v < 4) across(PAINT.kerb, [a, b], v - half, v + half, LEVEL.bed);
    });
    for (let k = -1; k < 37; k++) { const u = k < 0 ? BED.north + half : between([[0, .63], [10, 20.91], [14, 28.94], [24, 48.87], [36, 72.5]], k); across(PAINT.kerb, [u - half, u + half], inner(u), outer(u) - curb, LEVEL.bed); }
    for (const u of ROW.us) { across(PAINT.kerb, [u - .52, u + .52], ROW.v - .52, ROW.v + .52, LEVEL.fill); across(PAINT.soil, [u - .4, u + .4], ROW.v - .4, ROW.v + .4, LEVEL.line); }
    // The roof of the basement: the same slabs, framed and divided by grey bands.
    const near = v => podiumEdge(v) + PODIUM, far = v => podiumEdge(v) + .1, stops2 = [PODIUM_END + .02, -18.4, -14.4, -10.2, -6.3, -2.2, .02];
    stops2.slice(1).forEach((b, k) => {
      const a = stops2[k], quad = (p, q, from, to) => [[p(from), from], [q(from), from], [q(to), to], [p(to), to]];
      lay(PAINT.sandstone, quad(far, near, a, b)); lay(PAINT.tiles, quad(v => far(v) + .3, v => far(v) + .62, a, b), LEVEL.bed); lay(PAINT.tiles, quad(v => near(v) - .7, v => near(v) - .4, a, b), LEVEL.bed);
      if (k) lay(PAINT.tiles, quad(far, near, a - .16, a + .16), LEVEL.bed);
    });
    // The way down: platforms the colour of sand with bands of grey stone steps between them.
    const drops = WAY.drops.map(([u]) => u);
    drops.slice(1).forEach((b, k) => {
      const a = drops[k], stairs = k % 2, across = (from, to) => [...[from, bend, to].filter(u => u >= from && u <= to).map(u => [u, wayFrom(u)]), [to, WAY.to], [from, WAY.to]];
      lay(stairs ? PAINT.slab : PAINT.sandstone, across(a, b));
      if (stairs) for (let n = 0; k > 6 && n < 5; n++) { const u = a + (b - a) * (n + .5) / 5; lay(PAINT.edge, across(u - .035, u + .035), LEVEL.fill); }
      else for (const u of [a + .2, b - .2]) if (b - a > 1.5) lay(PAINT.tiles, across(u - .16, u + .16), LEVEL.bed);
    });
    // Along the northern wall: dark slabs, divided by pale strips.
    const wide = [44.6, DECK.side - .1];
    for (let k = 0; k < 10; k++) { const v = DECK.end + 2.1 * k; across(PAINT.umber, wide, v, v + 2.1); across(PAINT.edge, wide, v + (k ? -.13 : .02), v + .13, LEVEL.bed); }
    across(PAINT.edge, [46.6, 46.9], DECK.end, -1.4, LEVEL.bed);
  });
  // The beds beside it, all level.
  s.raised(() => BED.high, () => across(PAINT.litter, [BED.step, BED.north], WAY.to, side));
  s.raised(() => BED.low, () => { across(PAINT.litter, [BED.middle, BED.step], WAY.to, BED.edge); across(PAINT.litter, [BED.south, BED.middle], BED.inner, BED.edge); });
  // On the hills themselves: slabs under the stairs, along their feet and beside them as far as the kerb around the grass, and the place between them.
  const { from, to } = FLIGHT, [[a0, a1], [b0, b1]] = FLIGHTS.map(({ foot }) => foot), ends = [9.5, 39.85];
  for (const { top: [t0, t1], foot: [f0, f1] } of FLIGHTS) lay(PAINT.slab, [[t0, from - .6], [t1, from - .6], [t1, side], [f1, to], [f0, to], [t0, side]]);
  lay(PAINT.slab, [[ends[0], side], [WEST, side], [a0, to - .15], [b1, to - .15], [EAST, side], [ends[1], side], [ends[1], to], [ends[1] + .9, stripEdge(ends[1]) + .02], [ends[0] - .9, stripEdge(ends[0]) + .02], [ends[0], to]]);
  for (const [u, out] of [[ends[0], -1], [ends[1], 1]]) s.line(frontRing([[u, side], [u, to - .5], [u + out * .3, to - .1], [u + out * .9, stripEdge(u) - .05]]), { paint: PAINT.kerb, width: .16, y: LEVEL.bed });
  lay(PAINT.sandstone, [[a1, to - .1], [b0, to - .1], ...Array.from({ length: 9 }, (_, k) => { const u = b0 - (b0 - a1) * k / 8; return [u, terraceEdge(u) - .3]; })]);
  // At its northern end the promenade lies on the ground and meets the road.
  const corner = [[78.75, .28], [79.3, 1.1], [79.5, edge], [79.85, 6.6], [80.45, stripEdge(80.45)]];
  lay(PAINT.sandstone, [[north - 1.5, .28], ...corner, [north, stripEdge(north) - .05], [north, side - .3], [north - 1.5, side - .3]]); across(PAINT.kerb, [74.39, 74.61], .28, stripEdge(74.5) - .1, LEVEL.bed);
  for (const v of [2.45, edge + .05]) across(PAINT.kerb, [north, v < 4 ? 79.4 : 74.8], v - .11, v + .11, LEVEL.bed);
  s.line(frontRing(corner), { paint: PAINT.kerb, width: .2, y: LEVEL.bed });
}

/** On the lawn across the road: a paved half-moon with white bands, right opposite the doors, between two beds of clipped hedges. */
function libraryLawn(s) {
  const { middle } = LOOKOUT, edge = 14.75, turn = (radius, from, to, steps) => curve([middle, edge], radius, from, to, steps), moon = (paint, radius, y) => s.area(paint, frontRing(turn(radius, 0, 180, 14)), y);
  for (const { from, to } of LAWN_BEDS) {
    const before = to < middle, side = before ? to : from, sign = before ? -1 : 1;           // the corner towards the half-moon is cut off
    s.bed(frontRing([[before ? from : to, 15], [side - sign * .5, 15], [side + sign * 1.1, 17.9], [before ? from : to, 17.9]]), PAINT.soil);
  }
  moon(PAINT.kerb, 3.55, LEVEL.paving); moon(PAINT.sandstone, 3.3, LEVEL.bed); moon(PAINT.kerb, 2.2, LEVEL.fill); moon(PAINT.sandstone, 1.95, LEVEL.line);
  for (const angle of [36, 72, 108, 144]) { const a = angle * Math.PI / 180, at = r => { const { x, z } = frontAt(middle + Math.cos(a) * r, edge + Math.sin(a) * r); return [x, z]; }; s.line([at(2.15), at(3.4)], { paint: PAINT.kerb, width: .16, y: LEVEL.letter }); }
}

/** The garden south of the library: paths of slabs and flat stones, the court, the floor of the lower ring, the field beside the stepped way, and the yard behind. */
function libraryGarden(s) {
  const lay = (paint, corners, y = LEVEL.paving) => s.area(paint, frontRing(corners), y);
  s.clear(frontRing([[-24, -27], [10, -27], [10, -22.3], [.6, -22.3], [.6, .5], [-24, .5]]), [PAINT.plinth]);
  lay(PAINT.cobble, FOOTWAY); lay(PAINT.yard, MAT, LEVEL.bed); lay(PAINT.cobble, COURT);
  for (const path of SLAB_PATHS) lay(PAINT.cobble, path);
  lay(PAINT.lawn, FRAME.inner, LEVEL.bed);
  const { middle, radius, half } = RINGS[1], pie = (paint, [from, to], r0, r1, y) => lay(paint, [...turn(middle, r1, from, to, Math.ceil((to - from) / 18)), ...turn(middle, r0, to, from, Math.ceil((to - from) / 18))], y);
  lay(PAINT.slab, turn(middle, radius - half + .02, 0, 340, 17));
  for (const arc of FANS.pebbles) pie(PAINT.pebbles, arc, .5, radius - half, LEVEL.bed);
  for (const arc of FANS.slabs) for (const r of [.75, 1.25, 1.75]) pie(PAINT.edge, arc, r - .02, r + .02, LEVEL.fill);
  // Flat stones in pairs, none quite like the next.
  STONES.forEach((line, n) => {
    const legs = line.slice(1).map((q, i) => ({ p: line[i], q, long: Math.hypot(q[0] - line[i][0], q[1] - line[i][1]) }));
    let k = 0;
    for (const { p, q, long } of legs) for (let t = (k * .13) % .3; t < long - .2; t += .52, k++) for (const side of [-1, 1]) {
      const d = [(q[0] - p[0]) / long, (q[1] - p[1]) / long], any = i => { const v = Math.sin((k * 2 + (side > 0) + n * 50) * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
      const u = t + (any(1) - .5) * .16 + (side > 0 ? .2 : 0), out = side * .27 + (any(2) - .5) * .1, size = .19 + any(3) * .06;
      lay(any(4) > .3 ? PAINT.edge : PAINT.tiles, Array.from({ length: 6 }, (_, i) => { const a = (i + any(5 + i) * .4) * Math.PI / 3, r = size * (.88 + any(12 + i) * .24), x = u + Math.cos(a) * r * 1.15, y = out + Math.sin(a) * r; return [p[0] + d[0] * x - d[1] * y, p[1] + d[1] * x + d[0] * y]; }));
    }
  });
  // Beside the stepped way.
  lay(PAINT.concrete, FIELD); for (const [u, end] of [[-21.2, 4.26], [-18.9, 4.5], [-16.2, 4.5]]) lay(PAINT.edge, [[u - .12, WAY.to], [u + .12, WAY.to], [u + .12, end], [u - .12, end]], LEVEL.bed);
  lay(PAINT.lot, SMALL_LOT, LEVEL.lot);
  // Two platforms with steps between them lead down to the red strip where the wall ends.
  const end = BED.south - .06, brink = stripEdge(-13) + .02, stair = (paint, [u0, u1], v0, v1, y) => lay(paint, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y);
  lay(PAINT.kerb, [[-14.35, 6.95], [end, 6.95], [end, stripEdge(end) + .02], [-13, brink], [-14.35, stripEdge(-14.35) + .02]]); stair(PAINT.sandstone, [-14.1, end - .25], 7.15, brink - .22, LEVEL.bed);
  stair(PAINT.sandstone, [-13.1, end - .25], WAY.to + .2, 4.8, LEVEL.bed); for (let v = 5.05; v < 6.9; v += .36) stair(PAINT.edge, [-13.2, end - .1], v, v + .07, LEVEL.bed);
  lay(PAINT.slab, BLOCK_PATH, LEVEL.bed); for (let k = 1; k < 9; k++) { const t = k / 9, at = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; s.line(frontRing([at(BLOCK_PATH[1], BLOCK_PATH[2]), at(BLOCK_PATH[0], BLOCK_PATH[5])]), { paint: PAINT.edge, width: .07 }); }
  // The yard at the end of the basement; what lies in its mouth belongs to the road (stadium-road-plan.js).
  lay(PAINT.yard, YARD, LEVEL.lot);
}

/**
 * Between the garden and 로스쿨관 the game has a thin lane; really it is a road with two lanes, a pavement on the side of the garden,
 * crossings, and cars parked under the glass front.
 */
function lawRoad(s) {
  const f = along(...LAW_ROAD), ring = (...places) => places.map(([u, out]) => f.at(u, out));
  s.clear(ring([-13, .1], [-5.5, .1], [-.5, 1.6], [38.6, 1.6], [38.6, -5], [-13, -4]), [PAINT.white]);            // the edges of the thin lane
  s.area(PAINT.road, ring([0, 1.5], [.35, 1.48], [.8, 1.08], [1.5, .95], [35.3, .93], [36.4, 1.2], [36.95, 2.25], [39.65, 2.3], [39.65, -5.7], [38.8, -4.6], [37.4, -4.2], [27.2, -4.2], [27, -6.6], [18, -6.6], [17.8, -4.95], [10.4, -4.95], [9.4, -4.6], [8.7, -4.25], [1.7, -4.2], [1.2, -4.5],
    [-.8, -4.4], [-.8, -4.15], [-12, -3.85], [-20.4, -3.65], [-21.8, -2.9], [-22.6, -2.1], [-17.3, .42], [-10.6, -.19], [0, -.2]));
  s.area(PAINT.concrete, ring([.35, 1.95], [.35, 1.45], [.8, 1.05], [1.5, .92], [35.3, .9], [36.4, 1.17], [36.7, 1.95]), LEVEL.paving);
  const [down, up] = [-.3, -2.75], middle = -1.5;               // the lane that leads away from the fork, and the one towards it
  s.dashes(f.at(-8.4, middle), f.at(11.4, middle), { paint: PAINT.yellow, dash: 1.35, gap: 1.25 }); s.dashes(f.at(27.6, middle), f.at(37, middle), { paint: PAINT.yellow, dash: 1.35, gap: 1.25 });
  s.line([f.at(1.6, .7), f.at(35.2, .7)]);
  s.hump(f.at(1.35, .55), f.at(1.35, -3.6)); s.hump(f.at(17.9, .55), f.at(17.9, -4.1));
  s.zebra(f.at(13.55, .6), f.at(13.55, -4.3), 1.45); s.zebra(f.at(15.1, .32), f.at(15.1, -4.58), 1.45);
  s.line([f.at(12, .6), f.at(12, -1.35)], { width: .24 }); s.line([f.at(-8.9, middle), f.at(-8.9, -3.75)], { width: .24 });
  s.limit(20, f.at(-5.7, down), f.at(9, down), { radius: .8 }); s.word('교내서행', f.at(-3.7, down), f.at(9, down), { size: .4, high: 1.2, gap: .1 });
  s.limit(20, f.at(-6, up), f.at(-20, up), { radius: .8 }); s.word('교내서행', f.at(-7.8, up), f.at(-20, up), { size: .4, high: 1.2, gap: .1 });
  s.word('비룡주차장', f.at(-17.7, -.8), f.at(0, -.8), { size: .44, high: 1.1, gap: .1 }); s.arrow(f.at(-16.8, -.7), f.at(-14.8, -.7));
  s.word('비룡주차장', f.at(23.6, down), f.at(36, down), { size: .34, high: 1.1, gap: .08 }); s.arrow(f.at(24.8, down), f.at(27.4, down), { bend: 1 });
  // The crossing from the island to the wood lies askew.
  for (let k = 0; k < 8; k++) { const u = -25.5 - .55 * k, v = 17.95 + .66 * k; s.area(PAINT.white, frontRing([[u, v], [u - .29, v + .35], [u - .29, v + 1.95], [u, v + 1.6]]), LEVEL.fill); }
  s.fire(ring([19.3, -4.15], [26, -4.15], [26, -1.75], [19.3, -1.75]), f.at(60, -2.95), { size: .42, high: .7, band: .34 });
  s.bays(f.at(18.2, -6.55), f.at(26.8, -6.55), { deep: 2.4, pitch: 1.2, share: 1 });
  // The bed between the road and the ramp, and a bay at the corner of the house.
  s.bed(rounded(ring([1.6, -4.4], [8.6, -4.45], [9.6, -4.85], [10.1, -5.2], [5.6, -5.25], [5.6, -6.5], [3.25, -6.5], [3.25, -5.15], [1.6, -5.1]), .4), PAINT.litter);
  s.bays(f.at(1.35, -7.45), f.at(2.95, -7.45), { deep: 2.15, pitch: 1.6, blue: [0] });
}

/** On from the fork to the main gate: an island with the machines of the barrier parts its two lanes, a path of red brick runs along the wood, behind a low hedge. */
function gateRoad(s) {
  const f = along(GATE_LANE[3], GATE_LANE[4]), bend = along(GATE_LANE[2], GATE_LANE[3]), down = along([-26.57, -46.49], [-22.17, -53.98]), law = along(...LAW_ROAD);
  s.area(PAINT.road, [f.at(-.2, -1.7), f.at(5.6, -1.93), f.at(11.8, -2.4), f.at(16.4, -2.4), f.at(16.4, -1.5), f.at(-.2, -1.5)]);
  s.area(PAINT.red, [law.at(-15.3, -3.7), law.at(-18.9, -3.7), f.at(-.4, 2.8), f.at(16.5, 2.9), f.at(19.4, 2.35), f.at(21.2, 2.35), f.at(21.2, 4.05), f.at(-.5, 4.05), law.at(-17.9, -5.6), law.at(-15.3, -5.35)], LEVEL.paving);
  s.clear([f.at(-.6, -1.1), f.at(18.6, -1.1), f.at(18.6, -2.4), f.at(-.6, -2.4)], [PAINT.white]);          // the line beside the lawns runs along their real kerb (lawnEdge)
  const { from, to, sides: [left, right] } = GATE_ISLAND;
  s.bed(rounded([f.at(from, left), f.at(to, left), f.at(to, right), f.at(from, right)], .3), PAINT.concrete, .1); s.area(PAINT.mat, [f.at(from + .3, left + .06), f.at(from + 1.2, left + .06), f.at(from + 1.2, right - .06), f.at(from + .3, right - .06)], LEVEL.fill);
  s.line([f.at(to + .1, .1), f.at(19, -.3)], { width: .14 });
  for (const side of [left - .06, right + .06]) s.line([f.at(1.5, .2), f.at(from, side)], { width: .14 });
  s.word('정지', f.at(.3, -.95), f.at(-12, -.95), { size: .46, high: .9 });
  for (const u of [1.72, 7.95]) s.bump(f.at(u, -2.05), f.at(u, -.25)); s.bump(f.at(4.4, .95), f.at(4.4, 1.7));
}

/** The road in front of the main hall, the east road beside its lawn, and the stone plaza at the flying dragon tower. */
function hallFront(s) {
  const f = along([5, 14.95], [88, -31.61]);
  s.strip(PAINT.road, [f.at(1.4), f.at(f.length)], -3.25, 1.6);
  s.area(PAINT.road, rounded([f.at(19, -3), f.at(33.2, -3), f.at(33.2, -6.4), f.at(19, -6.4)], .6));
  s.bays(f.at(20, -6.35), f.at(33, -6.35), { blue: [-1, -2] });
  s.area(PAINT.road, rounded([f.at(63.9, -3), f.at(94, -3), f.at(94, -4.6), f.at(63.9, -4.6)], .3));
  // East of the porch seven cars stand one behind the other above the lawns; the kerb across says that nobody may stop there.
  s.bays(f.at(89.3, 1.57), f.at(71.1, 1.57), { deep: 1.12, pitch: 2.6, front: true });
  s.line([f.at(74.4, -4.25), f.at(92.6, -4.25)], { paint: PAINT.yellow, width: .12 }); s.word('주/정/차/금/지', f.at(83.35, -3.75), f.at(0, -3.75), { size: .5, high: 1.15, gap: .52, paint: PAINT.yellow });
  s.limit(20, f.at(76.3, -2.7), f.at(0, -2.7), { radius: .8 }); s.word('천천히', f.at(74.55, -2.7), f.at(0, -2.7), { size: .45, high: 1.15, gap: .13 });
  const low = along([66.1, -69.9], [88, -31.61]);
  s.hump(low.at(39, -1.75), low.at(39, 1.75));
  const [near, words, tail, tip] = backRing([[46.75, -20], [46.75, -10], [46.8, -11.1], [46.8, -13.6]]);
  s.word('진입/금지', words, near, { size: .7, high: .7, gap: .14 }); s.arrow(tail, tip, { crossed: true });
  // The great stairs and the porch are drawn as solid steps; beside the porch lies pale paving.
  const { crown, toe, flights } = HALL_BANK, { half, from: porch } = HALL_PORCH;
  for (const [u0, u1] of flights) s.hole(hallStrip(u0 - .2, u1 + .2, crown - .4, toe));
  s.hole(hallStrip(-half, half, .05, porch + .9));
  s.area(PAINT.slab, hallStrip(half - .1, 21.6, .4, 6.65), LEVEL.paving); s.area(PAINT.slab, hallStrip(-21.6, .1 - half, .4, 3.7), LEVEL.paving); s.area(PAINT.slab, hallStrip(-half - .8, .1 - half, 3.6, 6.65), LEVEL.paving);
}

/** The yard and lots around the engineering buildings north of the main hall. */
function engineering(s) {
  const lane = along([43.5, 52.4], [76.9, 111]);
  s.zebra(lane.at(2.5, -1.5), lane.at(2.5, 1.5), 1.3); s.arrow(lane.at(6.4), lane.at(4), { crossed: true });

  // The yard: asphalt everywhere, with two gardens and a concrete lot in the middle.
  s.area(PAINT.yard, [lane.at(4, 1.2), [60, 50], [96, 33], [111, 57], [125.5, 85], [118, 87], [92, 101.5], [80, 104.5], lane.at(62, 1.2)]);
  s.bed(rounded([[57.9, 78.4], [59.2, 81], [72.4, 80.2], [80.6, 77.9], [82.2, 75.9], [75.2, 62.6], [73.2, 61.3], [58.2, 69.5], [61.9, 76.4]], .7));
  s.area(PAINT.concrete, rounded([[67.4, 78.3], [72.7, 78.8], [71.8, 76.5], [66.9, 68.4], [62.5, 70.5]], .4), LEVEL.fill);
  s.bed(rounded([[78.8, 80.3], [81, 79.9], [81.3, 82], [79.1, 82.3]], .6));
  s.bays([63.2, 71.4], [67.3, 78.2], { deep: 2.3, pitch: 1.25 });
  s.fire([[52.5, 71.4], [55.1, 76.6], [57.7, 75.3], [55.1, 70.1]], [58.4, 82]);
  s.bays([61.9, 76.9], [58.3, 70.3], { deep: 2.5, pitch: 1.24 });
  s.bays([75.6, 62.9], [82.2, 75.4], { deep: 2.45, pitch: 1.25, blue: [4] });
  s.bays([79.6, 88.1], [90.9, 81.65], { deep: 2.5, pitch: 1.25, blue: [-1] });
  s.bays([87.9, 73.6], [80.2, 60], { deep: 1.25, pitch: 3, front: true });
  s.arrow([66.4, 82.7], [64, 83.7]); s.arrow([70.3, 81.7], [67.9, 82.4], { crossed: true });
  s.bays([94.32, 80.02], [99.52, 89.72], { deep: 2.5, pitch: 1.25, blue: [1] });        // behind the hedge before 북관
  s.bays([101.7, 76.7], [107, 86.6], { deep: 2.45, pitch: 1.25 }); s.bays([107, 86.6], [101.7, 76.7], { deep: 2.45, pitch: 1.25 });
  s.bed(rounded([[112.9, 71.3], [118.2, 81.2], [120.7, 80.4], [115.1, 70.1]], .5));
  s.bays([117.4, 81.3], [112.6, 72.4], { deep: 2.5, pitch: 1.25, blue: [-1] });
  s.fire([[96.4, 78.4], [101.6, 75.8], [100.3, 73.2], [95.1, 75.8]], [99.6, 84]);
  s.area(PAINT.road, [[73.6, 111.5], [75.1, 110.4], [75.8, 111], [75.4, 111.9], [74.6, 112.9]]);      // where the lane ends the game leaves a wedge of lawn between two roads
}

/**
 * The wood between the east road and 6·9호관. A brick walk runs through it between two rows of plane trees, cars drive right in front
 * of the houses, and the lane of the game goes on as a trodden path among the pines.
 */
function planeWalk(s) {
  const a = along(...PLANE_WALK.slice(0, 2)), p = along(...PLANE_WALK.slice(1, 3)), c = along([68, -104.8], [81.9, -76.71]), half = PLANE_WALK_WIDTH / 2, road = HALLS_ROAD_WIDTH / 2;
  // Fallen leaves in place of the lawn, on both sides of the cross lane.
  s.area(PAINT.litter, [[80.4, -78.7], a.at(1.5), a.at(1.5, 3), ...HALLS_ROAD.slice(4, 8), [83.3, -76.6]]);
  s.area(PAINT.litter, [[80.4, -78.7], a.at(1.5), [66.6, -100.4], [57.4, -96.5], [52.8, -95.1], [49.6, -93.6], ...EAST_KERB.slice(0, 8).reverse(), [67.2, -73.2]]);
  s.area(PAINT.litter, [[68.2, -68.8], [82.4, -74.9], [84.2, -76.8], ...HALLS_ROAD.slice(7, 11), p.at(33.6, 1.2), p.at(33.6, -4.4), p.at(42.6, -5.4), [90.7, -31.9], [89.5, -33.1]]);
  s.area(PAINT.litter, [p.at(46.6, -5.6), p.at(46.6, half), p.at(p.length + 8.6, half), [119.6, -10.8], [116.7, -9.5], [115, -9.3], [100.1, -35.05]]);
  s.area(PAINT.road, [[79.4, -77.3], [80.8, -74.4], [83.2, -76.2], [81.8, -78.6]]);
  s.strip(PAINT.soil, [p.at(3, -1.6), [87.9, -65.5], [100.9, -41.3]], -.75, .75, LEVEL.lot);
  // The road for cars: one lane and cars along the houses, a strip of concrete at their feet. It passes the stairs of the yard.
  const yard = (u, out) => { const { x, z } = AGORA.frame.at(u, out); return [x, z]; }, { stairStart, stairEnd, run } = AGORA;
  s.area(PAINT.concrete, [...HALLS_ROAD.slice(4), [107, -51.4], [108.6, -50.4], [108.9, -51.9], [103.2, -61.3], yard(stairEnd, 0), yard(stairEnd, run - .1), yard(stairStart, run - .1), yard(stairStart, 0), [90, -86], [83.8, -96.5], [83.2, -97.6]], .031);
  s.strip(PAINT.lot, HALLS_ROAD, -road, road, LEVEL.lot);
  const south = along(HALLS_ROAD[5], HALLS_ROAD[6]), north = along(HALLS_ROAD[8], HALLS_ROAD[9]), last = along(HALLS_ROAD[9], HALLS_ROAD[10]);
  for (const f of [south, north, last]) s.bays(f.at(.3, road - .06), f.at(Math.floor(f.length / 3) * 3 + .3, road - .06), { deep: -1.05, pitch: 3, front: true });
  s.bays(yard(1.5, 2.95), yard(stairStart - .4, 2.95), { deep: 2.6 });
  const middle = (HALLS_YARD.stairs[0] + HALLS_YARD.stairs[1]) / 2;
  s.zebra(yard(middle, run + .1), yard(middle, run + 2.95), 6.6);
  s.arrow(north.at(6.4, -.4), north.at(3.6, -.4));
  // The lot of the gym, and the lane that comes to it across the walk.
  s.area(PAINT.lot, [p.at(33.4, half), [101.6, -54.3], [103.6, -56.3], [107.2, -52], [108.9, -50.4], [114.4, -47.2], [119.1, -38.3], [119.8, -33.4], [119.6, -32.7], p.at(54.4, half + .1), p.at(54.4, half)]);
  const gap = along([108.4, -50.2], [132.4, -62.6]);
  s.strip(PAINT.lot, [gap.at(0), gap.at(gap.length)], -1.9, 1.35, .033);
  s.fire([gap.at(5, -1.2), gap.at(12.4, -1.2), gap.at(12.4, 1.1), gap.at(5, 1.1)], gap.at(-4), { size: .5, high: .74, band: .34 });
  s.area(PAINT.lot, [p.at(33.9, -half - .1), p.at(46.3, -half - .1), p.at(46.6, -5.6), p.at(42.4, -5.6), p.at(37.8, -4.7), p.at(33.9, -4.4)]);
  s.bays([118.7, -38.4], [114, -47.1], { blue: [0] });
  s.bays(p.at(38.9, half + .2), p.at(51.2, half + .2), { deep: 1.15, pitch: 3, front: true });
  s.bays(p.at(45.6, -half - .2), p.at(39.2, -half - .2), { deep: 1.15, pitch: 3, front: true });
  // The walk itself, with pale stones along both edges; it stops where cars cross it.
  const brick = (...points) => { s.strip(PAINT.red, points, -half, half, LEVEL.paving); for (const side of [-1, 1]) s.strip(PAINT.lattice, points, side * half - .09, side * half + .09, LEVEL.bed); };
  brick(...PLANE_WALK.slice(0, 2), p.at(33.9)); brick(p.at(38.1), ...PLANE_WALK.slice(2));
  s.area(PAINT.lot, [p.at(33.8, -half - .1), p.at(38.2, -half - .1), p.at(38.2, half + .1), p.at(33.8, half + .1)]);
  s.zebra(p.at(34.1), p.at(37.9), PLANE_WALK_WIDTH);
  s.zebra(c.at(-3.4, -.2), c.at(1.4, .3), 1.7);
  // The bricks go on to 드림센터, with pale joints across; along its front lie grey slabs with planters on their edge.
  const { us: [from, to], out, set, beds, vs, end } = DREAM_TERRACE, [zero, across] = [p.at(0, 0), p.at(0, 1)], edge = half + .1;
  const aside = (u, v) => { const [x, z] = dreamAt(u, v); return (x - zero[0]) * (across[0] - zero[0]) + (z - zero[1]) * (across[1] - zero[1]); };
  s.area(PAINT.brick, [p.at(54.4, edge), [119.6, -32.7], dreamAt(DREAM_FRONT.length, 0), dreamAt(to, 0), dreamAt(to, out), dreamAt(from, out), dreamAt(from, end[1][1]), [127.2, -14.5], p.at(p.length + 8.6, edge)], LEVEL.paving);
  s.area(PAINT.flags, [dreamAt(from, out), dreamAt(to, out), dreamAt(to, 0), dreamAt(13.8, 0), dreamAt(13.8, set), dreamAt(from, set)], LEVEL.paving);
  for (let u = 16.4; u > -1; u -= 1.9) for (const n of [0, .3]) {
    const near = u + n > from ? out : end[1][1] + .1, far = (aside(u + n, 0) - edge) / (aside(u + n, 0) - aside(u + n, 1));
    if (far > near + .1) s.line([dreamAt(u + n, near), dreamAt(u + n, far)], { paint: PAINT.lattice, width: .07 });
  }
  for (const [[u0, u1], [v0, v1]] of [...beds.map(us => [us, vs]), end]) s.bed([dreamAt(u0, v0), dreamAt(u1, v0), dreamAt(u1, v1), dreamAt(u0, v1)], PAINT.soil, .1);
}

/** Beside 로스쿨관: two rows of bays back to back with a planted strip between them, a third along the wood. */
function lawLot(s) {
  const f = along(LAW_AISLE[0], LAW_AISLE[1]), law = along(...LAW_ROAD), deep = 2.5;   // the house lies on the right
  s.area(PAINT.lot, [f.at(1, -4.25), f.at(17.2, -4.25), f.at(17.2, 11.4), f.at(4.9, 11.4), f.at(4.55, 12.3), law.at(3.1, -7.6), law.at(3.1, -4.45), law.at(.9, -4.15)], LEVEL.lot);
  s.bed(rounded([f.at(2, 4.3), f.at(2, 5.5), f.at(16, 5.5), f.at(16, 4.3)], .5));
  s.bays(f.at(15.8, 4.1), f.at(2, 4.1), { deep, blue: [-1], share: 1 });
  s.bays(f.at(2, 5.7), f.at(15.8, 5.7), { deep, blue: [0], share: 1 });
  s.bays(f.at(3.05, -4.1), f.at(16, -4.1), { deep, share: 1 });
}

/** Before the main building of 인하공전: a lane with cars along both kerbs, and a garden beyond it. */
function collegeFront(s) {
  const f = along(...COLLEGE_LINE), row = { deep: 1.05, pitch: 2.9 };
  s.strip(PAINT.lane, [f.at(-1.2, 3.7), f.at(43.5, 3.7)], -2, 2, LEVEL.lot);
  s.bed(rounded([f.at(4, 5.9), f.at(4, 9), f.at(40.6, 9), f.at(40.6, 5.9)], 1));
  s.bays(f.at(24.6, 1.7), f.at(39.4, 1.7), row); s.bays(f.at(2, 1.7), f.at(13.9, 1.7), row); s.bays(f.at(40, 5.7), f.at(4.6, 5.7), row);
}

export const ROAD_ZONES = Object.freeze({ borders, pondBed, pondBank, pondWood, shoreWalk, bends, canalRoads, lawnLanes, lawnEdge, gateSquare, gatePavement, eastLane, gateYards, libraryRoad, libraryFront, libraryLawn, libraryGarden, fountainGarden, fountainRoads, lawRoad, gateRoad, hallFront, hallBack, upperRoad, engineering, eveningLot, stadiumRoad, lawLot, bigLot, collegeFront, sports, cageYard, northStand, stadiumWest, junction, studentSquare, studentFront, planeWalk, ringLane, brickWalk, planeLane, towerSquare, towerPlaza, techLane, techSquare, fiveLane, fiveEast, planeAvenue, fiveCourt, westLot, nabiCourt, dormCourt, twoLane, northGate, sideLane, collegeYard, farLot });

const ON_HILLS = new Set([pondBank, shoreWalk, libraryFront, libraryGarden, fountainGarden, hallBack, techSquare, towerSquare, northStand, stadiumWest, studentFront]), ON_FLAT = new Set([towerPlaza, cageYard]), AT_GATE = new Set([gateSquare, gatePavement, eastLane, gateYards]);
/** Lays all of it over the ground that collectGround() found, which the look draws at `groundAt(x, z)`; `real: false` leaves the streets around the campus out, `hills: false` the terraces that need them and the gardens beside them; 비룡탑 has its old plaza then; `gate: false` the main gate. */
export function* roadSteps(scene, { real = true, hills = true, gate = true, westSosung = true, stationPaving = null, groundAt = hills ? loadLiftField().heightAt : null } = {}) {
  const sheets = new Sheets(scene);
  for (const zone of Object.values(ROAD_ZONES)) if (!(hills ? ON_FLAT : ON_HILLS).has(zone) && (gate || !AT_GATE.has(zone))) { zone(sheets); yield; }
  if (real) for (const zone of Object.values(REAL_ZONES)) { yield* zone(sheets, {westSosung, hills}); yield; }
  if (stationPaving) sheets.area(PAINT.cobble, stationPaving, .026);
  return yield* sheets.overSteps(scene, groundAt);
}
export const layRoads = (scene, options) => finish(roadSteps(scene, options));
