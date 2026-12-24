import { SITE_FEATURES } from '../basic-campus.js';
import { CAMPUS_PATH_WIDTHS, CAMPUS_ROADS } from '../campus-road-layout.js';
import { AGORA, POND_RING } from '../roadview-layout.js';
import { CAMPUS_FRAME } from './campus-map.js';
import { GATE_LANE, HALLS_ROAD, HALLS_ROAD_WIDTH, LAW_AISLE, LAW_ROAD, PLANE_WALK, PLANE_WALK_WIDTH } from './campus-ways.js';
import { HALL_BANK, HALL_PORCH, hallStrip } from './hall-front.js';
import { fountainGarden, fountainRoads } from './fountain-plan.js';
import { BED, bedLevel, FLIGHT, FLIGHTS, flightSides, frontAt, frontOf, frontRing, LAWN_BEDS, LOOKOUT, pavingLevel, PODIUM, PODIUM_END, podiumEdge, RAMP, rampLevel, stripEdge, TERRACE, terraceEdge, WAY, wayFrom } from './library-front.js';
import { BLOCK_PATH, COURT, FANS, FIELD, FOOTWAY, FRAME, ISLAND, MAT, RINGS, SLAB_PATHS, SMALL_LOT, STONES, turn, YARD, YARD_BAYS } from './library-garden.js';
import { REAL_ZONES } from './real-ground.js';
import { LEVEL, PAINT, Sheets, along, beside, curve, rounded } from './road-tools.js';
import { sports } from './sports-plan.js';
import { finish } from './steps.js';
import { GATE_ISLAND } from './street-things.js';

// Where asphalt, parking bays, crossings and road lettering lie on the real
// campus, read by eye from aerial photographs and brought onto the roads of the
// game. Only lettering that could be read is written. Where the game's roads or
// houses stand differently, the pattern follows the game. Sheets are paint: they
// change nothing about where one can walk.

const WEST = [[3.4, -74.38], [18.07, -45.13], [36.76, -12.2]], EAST = [[14.08, -80.18], [30.48, -50.05], [48.1, -17.66]];
const LIBRARY = [[19.57, 42.27], [5, 14.95], [4.41, 13.79], [-16.99, -25.3], [-25.64, -39.68], [-27.22, -45.04]];

/** Lawn between the edge of today's terrain and the land beyond the campus. */
function borders(s, terrain = [-181, -180, 308, 229.53]) {
  const { minX, minZ, width, depth } = CAMPUS_FRAME, maxX = minX + width, maxZ = minZ + depth, [x0, z0, x1, z1] = terrain;
  for (const [a, b, c, d] of [[minX, minZ, x0, maxZ], [x1, minZ, maxX, maxZ], [x0, minZ, x1, z0], [x0, z1, x1, maxZ]]) s.area(PAINT.wild, [[a, b], [c, b], [c, d], [a, d]], 0);
}

/** The bed of 인경호: nothing grows under its water. */
function pondBed(s) { s.area(PAINT.mud, POND_RING.map(({ x, z }) => [x, z]), 0); }

/** Straight pieces of a lane leave a wedge open where it turns; a round sheet below them fills it. */
function bends(s) {
  const lanes = [...SITE_FEATURES.filter(({ kind }) => kind === 'path').map(({ id, vertices }) => ({ width: CAMPUS_PATH_WIDTHS[id], vertices })), ...CAMPUS_ROADS];
  for (const { width = 3.5, vertices } of lanes) for (const { x, z } of vertices.slice(1, -1)) s.area(PAINT.road, curve([x, z], width / 2, 0, 337.5, 15), .017);
}

/** Both roads along the canal: a lane, slanting bays on the outside, rounded islands at the cross lanes. */
function canalRoads(s) {
  const CAR = { deep: 2.8, pitch: 1.615 }, LEAN = 1.68;
  for (const [road, side] of [[WEST, -1], [EAST, 1]]) {
    s.strip(PAINT.lane, road, -1.75 * side, 2.6 * side);
    s.strip(PAINT.lot, road, 2.6 * side, 5.35 * side);
  }
  const [w1, w2, e1, e2] = [along(WEST[0], WEST[1]), along(WEST[1], WEST[2]), along(EAST[0], EAST[1]), along(EAST[1], EAST[2])];
  // The kerb lies behind the cars, on their left as they are listed.
  s.bays(w1.at(1.6, -5.35), w1.at(30.8, -5.35), { ...CAR, lean: -LEAN });
  s.bays(w2.at(9, -5.35), w2.at(36.2, -5.35), { ...CAR, lean: -LEAN });
  s.bays(e1.at(29.4, 5.35), e1.at(-1.2, 5.35), { ...CAR, lean: -LEAN });
  s.bays(e2.at(35.6, 5.35), e2.at(4.2, 5.35), { ...CAR, lean: -LEAN });
  const cap = (f, side, from, to) => s.area(PAINT.lattice, [f.at(from, 5.35 * side), ...Array.from({ length: 7 }, (_, k) => {
    const a = k * Math.PI / 12; return f.at(from + Math.sin(a) * (to - from), (5.35 - Math.cos(a) * 2.8) * side);
  })], LEVEL.paving);
  cap(w1, -1, 30.9, 33.6); cap(w2, -1, 7.2, 3.4); cap(e1, 1, 31.2, 33.4); cap(e2, 1, 3.8, 1.4);

  // Between the pool and the red half-moon of the main gate.
  s.area(PAINT.lane, [[-1.38, -71.98], [-2.3, -73.81], [17.58, -84.95], [18.78, -82.74], [12.54, -79.34], [13.38, -77.8], [5.74, -73.6], [4.96, -75.16]]);
  s.word('일방/통행', w1.at(14.6, -.5), w1.at(20, -.5)); s.arrow(w1.at(16.9, -.4), w1.at(19.5, -.4));
  s.word('일방/통행', e1.at(18.8, .5), e1.at(0, .5)); s.arrow(e1.at(16.4, .4), e1.at(13.8, .4));
  s.arrow(w1.at(27.4, -.4), w1.at(30.2, -.4), { bend: -1 }); s.arrow(e2.at(16.6, .4), e2.at(14, .4));
  s.arrow(w2.at(15, -.4), w2.at(17.6, -.4)); s.arrow(w2.at(29, -.4), w2.at(31.6, -.4)); s.arrow(e2.at(31, .4), e2.at(28.4, .4));
  const gate = along(EAST[0], WEST[0]);
  s.word('출구', gate.at(7.9), gate.at(12)); s.arrow(gate.at(9.4), gate.at(11.9));
  s.word('출구', e1.at(3.5, .5), e1.at(0, .5)); s.arrow(e1.at(2.2, .5), e1.at(-.4, .5));

  // Both end at the foot of the great stairs; a path leads from one to the other around the end of the canal.
  const { toe, flights: [west, east] } = HALL_BANK, foot = toe + .35;
  s.area(PAINT.lane, [w2.at(w2.length - .05, -4.2), w2.at(w2.length - .05, 1.75), ...hallStrip(west[0] - .5, west[1] + .4, toe - .2, foot).slice(0, 2).reverse()]);
  s.area(PAINT.lane, [e2.at(e2.length - .05, -1.75), ...hallStrip(east[0] - .4, east[1] + .5, toe - .2, foot).slice(0, 2), e2.at(e2.length - .05, 4)]);
  s.strip(PAINT.road, [[west[1] - .4, 17.3], [west[1] + 1.2, 16.55], [-2.6, 16.2], [.4, 16.2], [east[0] - 1.2, 16.5], [east[0] + .4, 17.1]].map(([u, out]) => hallStrip(u, u, out, out)[0]), -.55, .55);
}

/** The main gate: a red half-moon for people on foot, crossings on both sides of it. */
function gateSquare(s) {
  const f = along([-4.9, -72.36], [17.6, -84.97]), n = 16;
  const bow = Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return f.at(f.length * t, 2 + 2.75 * (1 - (2 * t - 1) ** 2)); });
  s.area(PAINT.red, [f.at(0), ...bow, f.at(f.length)], LEVEL.paving);
  s.line([f.at(.3), f.at(f.length - .3)], { width: .16 }); s.line(bow, { width: .16 });
  const lane = along(GATE_LANE[3], GATE_LANE[4]);
  s.zebra(lane.at(19.7, 2.4), lane.at(19.7, -2.4), 1.35);
  s.line([lane.at(21.1, .2), lane.at(21.1, 1.75)], { width: .24 });
  s.word('일단/정지', lane.at(23.4, .95), lane.at(0, .95), { size: .66, high: 1 });
  s.zebra([13.25, -89.7], [12.77, -85.9], 1.8);
  s.word('일방/통행', [8.4, -88.8], [12, -88.4]); s.arrow([10, -88.6], [12, -88.35]);
  s.arrow([1.4, -93.8], [2.5, -91.8], { bend: 1 }); s.arrow([3.3, -94.9], [4.4, -92.9], { bend: 1 });
}

/** The road between the library and the lawns, and the fork at its southern end. */
function libraryRoad(s) {
  s.strip(PAINT.red, LIBRARY, 1.75, 2.95, LEVEL.paving);
  s.line(beside(LIBRARY, 1.78), { width: .1 }); s.line(beside(LIBRARY, 2.92), { width: .1, paint: PAINT.kerb });
  const main = along(LIBRARY[2], LIBRARY[3]), down = along([-26.57, -46.49], [-22.17, -53.98]), short = along(LIBRARY[5], GATE_LANE[0]);
  s.limit(20, main.at(38.6, .1), main.at(50, .1)); s.word('천천히', main.at(36.4, .1), main.at(50, .1), { size: .7 });
  s.strip(PAINT.road, [main.at(10.4), main.at(45)], -2.9, -1.6);
  s.bays(main.at(11, -2.85), main.at(44.4, -2.85), { deep: 1.2, pitch: 3 });
  // The planted island in the fork, with a cobbled way through it that leads from one crossing to the other. Today's crossings lie elsewhere.
  for (const ring of [[[-14, 9.6], [-14, 13.6], [-18, 15.8], [-18.4, 14.2], [-15.8, 13.4], [-15.8, 9.6]], [[-19.3, 9.6], [-18.7, 12.2], [-20.8, 13.5], [-22.6, 12.2], [-21, 9.6]], [[-12, 13.2], [-12.2, 14.2], [-18.4, 15.6], [-18.2, 14.4]]]) s.clear(frontRing(ring), [PAINT.white, PAINT.yellow, PAINT.dashes]);
  s.clear(frontRing([[-15.2, 7.4], [-15.2, 15.4], [-19.6, 20], [-26, 30.6], [-31, 28], [-29.2, 19], [-29.2, 9.4], [-22, 7.2]]), [PAINT.white]);         // nor do the edges of its lanes
  s.bed(rounded(frontRing([[-20.65, 13.15], [-24.2, 10.95], [-24.95, 11.5], [-25.15, 19.3], [-24.5, 20.1]]), .5), PAINT.litter);
  s.area(PAINT.cobble, frontRing([[-21.9, 12.42], [-22.75, 11.9], [-25.06, 15.4], [-25.12, 17.35]]), LEVEL.fill);
  s.zebra(...frontRing([[-19.05, 11.55], [-21.15, 12.6]]), 1.5, { bar: .24, step: .42 });
  s.word('진입/금지', down.at(7.3), down.at(0), { size: .74, high: 1.05 }); s.arrow(down.at(5.4), down.at(2.9), { crossed: true });
  s.word('진입/금지', short.at(6.8), short.at(0), { size: .74, high: 1.05 }); s.arrow(short.at(4.9), short.at(2.6), { crossed: true });
  const lawns = along(LIBRARY[3], WEST[1]);
  s.arrow(lawns.at(4), lawns.at(6.6), { crossed: true }); s.arrow(lawns.at(21.8), lawns.at(19.2)); s.arrow(lawns.at(35.6), lawns.at(33));
}

/**
 * The terrace before the library, five metres above its road, with pale bands in
 * the paving; the promenade that leads on to the junction, the way with low steps
 * down to the lane at the other end, and the place between the two stairs.
 */
function libraryFront(s) {
  const lay = (paint, corners, y = LEVEL.paving) => s.area(paint, frontRing(corners), y), level = ([x, z]) => pavingLevel(frontOf(x, z)[0]);
  const inner = u => u < -PODIUM ? wayFrom(u) : u < 8.5 ? .02 : u < 11.4 ? -4.2 : u < 30.9 ? -2.7 : u < 41.4 ? -.05 : .28;
  const outer = u => Math.abs(u - LOOKOUT.middle) < LOOKOUT.half ? terraceEdge(u) - .02 : TERRACE.edge - .02;
  s.raised(level, () => {
    // Fields of beige slabs between pale bands, one every ten metres and one along the edge.
    const ends = [], curb = .42, band = .24;
    for (let u = -4; u < 80; u += 5) ends.push(u - band, u + band);
    const stops = [...new Set([TERRACE.south, ...ends.filter(u => u < TERRACE.north), -PODIUM, 0, 8.5, 11.4, 30.9, 41.4, 66, ...Array.from({ length: 9 }, (_, k) => LOOKOUT.middle - LOOKOUT.half + k), TERRACE.north])].sort((a, b) => a - b);
    stops.slice(1).forEach((b, k) => {
      const a = stops[k], m = (a + b) / 2, pale = ends.some((from, n) => n % 2 === 0 && m > from && m < ends[n + 1]), sides = [a + 1e-6, b - 1e-6];
      const [i, j] = sides.map(inner), [o, q] = sides.map(outer);
      lay(pale ? PAINT.kerb : PAINT.sandstone, [[a, i], [b, j], [b, q - curb], [a, o - curb]]);
      lay(PAINT.kerb, [[a, o - curb], [b, q - curb], [b, q], [a, o]]);
    });
    // The roof of the basement: the same slabs, framed and divided by grey bands.
    const near = v => podiumEdge(v) + PODIUM, far = v => podiumEdge(v) + .1, stops2 = [PODIUM_END + .02, -17.1, -13.1, -8.9, -5, -.9, .02];
    stops2.slice(1).forEach((b, k) => {
      const a = stops2[k], quad = (p, q, from, to) => [[p(from), from], [q(from), from], [q(to), to], [p(to), to]];
      lay(PAINT.sandstone, quad(far, near, a, b)); lay(PAINT.tiles, quad(v => far(v) + .3, v => far(v) + .62, a, b), LEVEL.bed); lay(PAINT.tiles, quad(v => near(v) - .7, v => near(v) - .4, a, b), LEVEL.bed);
      if (k) lay(PAINT.tiles, quad(far, near, a - .16, a + .16), LEVEL.bed);
    });
    // The way down: platforms the colour of sand with bands of grey stone steps between them.
    const drops = WAY.drops.map(([u]) => u);
    drops.slice(1).forEach((b, k) => {
      const a = drops[k], stairs = k === 2 || k === 4 || k === 6, across = (from, to) => [[from, wayFrom(from)], [to, wayFrom(to)], [to, WAY.to], [from, WAY.to]];
      lay(stairs ? PAINT.slab : PAINT.sandstone, across(a, b));
      if (stairs) for (let n = 0; n < 5; n++) { const u = a + (b - a) * (n + .5) / 5; lay(PAINT.edge, across(u - .035, u + .035), LEVEL.fill); }
      else for (const u of [a + .2, b - .2]) if (b - a > 1.5) lay(PAINT.tiles, across(u - .16, u + .16), LEVEL.bed);
    });
  });
  // The beds beside it: the upper one falls away from the terrace, the others are level.
  const bed = corners => lay(PAINT.litter, corners), slope = ([x, z]) => bedLevel(BED.step, Math.max(TERRACE.edge, frontOf(x, z)[1]));
  s.raised(slope, () => bed([[BED.step, TERRACE.edge], [BED.north, TERRACE.edge], [BED.north, BED.edge], [BED.step, BED.edge]]));
  s.raised(() => BED.high, () => bed([[BED.step, WAY.to], [TERRACE.south, WAY.to], [TERRACE.south, TERRACE.edge], [BED.step, TERRACE.edge]]));
  s.raised(() => BED.low, () => { bed([[BED.middle, WAY.to], [BED.step, WAY.to], [BED.step, BED.edge], [BED.middle, BED.edge]]); bed([[BED.south, BED.inner], [BED.middle, BED.inner], [BED.middle, BED.edge], [BED.south, BED.edge]]); });
  // On the hills themselves: slabs under the stairs and along their feet, the place between them, the ramp and the garden paths.
  const { from, to } = FLIGHT, [[a0, a1], [b0, b1]] = FLIGHTS.map(flight => flightSides(flight, to));
  for (const flight of FLIGHTS) { const [t0, t1] = flight.top, [f0, f1] = flight.foot; lay(PAINT.slab, [[t0, from - .6], [t1, from - .6], [f1, to], [f0, to]]); }
  lay(PAINT.slab, [[a0 - .3, to - .15], [b1 + .3, to - .15], [b1 + .3, stripEdge(b1) + .02], [a0 - .3, stripEdge(a0) + .02]]);
  lay(PAINT.sandstone, [[a1, to - .1], [b0, to - .1], ...Array.from({ length: 9 }, (_, k) => { const u = b0 - (b0 - a1) * k / 8; return [u, terraceEdge(u) - .3]; })]);
  const [r0, r1] = RAMP.sides;
  s.raised(([x, z]) => rampLevel(...frontOf(x, z)), () => { for (let v = RAMP.foot; v < .2; v += 1.15) { const end = Math.min(.2, v + 1.15); lay(PAINT.slab, [[r0, v], [r1, v], [r1, end], [r0, end]]); } });
  // At its northern end the promenade lies on the ground and meets the road.
  const { north, edge } = TERRACE, corner = [[78.75, .28], [79.3, 1.1], [79.5, edge], [79.85, 6.6], [80.45, stripEdge(80.45)]];
  lay(PAINT.sandstone, [[north, .28], corner[0], corner[1], corner[2], [north, edge]]); lay(PAINT.kerb, [[75.76, .28], [76.24, .28], [76.24, edge], [75.76, edge]], LEVEL.bed);
  lay(PAINT.sandstone, [[north, edge], ...corner.slice(2), [north + 3.4, stripEdge(77.4)], [north + .8, 6.4]]);
  s.line(frontRing(corner), { paint: PAINT.kerb, width: .2, y: LEVEL.bed });
  // A strip of gravel at the foot of the walls.
  for (const foot of [[[-15.56, 4.7], [-15.56, 6.76], [-4.74, 6.76], [-4.74, 4.32], [5.6, 4.32]], [[34.8, 4.32], [north, 4.32]]]) s.line(frontRing(foot), { paint: PAINT.edge, width: .32, y: LEVEL.paving });
}

/** On the lawn across the road: a paved half-moon with white bands, right opposite the doors, between two beds of clipped hedges. */
function libraryLawn(s) {
  const { middle } = LOOKOUT, edge = 14.75, turn = (radius, from, to, steps) => curve([middle, edge], radius, from, to, steps), moon = (paint, radius, y) => s.area(paint, frontRing(turn(radius, 0, 180, 14)), y);
  for (const { from, to } of LAWN_BEDS) {
    const before = to < middle, side = before ? to : from, sign = before ? -1 : 1;           // the corner towards the half-moon is cut off
    s.bed(frontRing([[before ? from : to, 15], [side - sign * .5, 15], [side + sign * 1.1, 17.9], [before ? from : to, 17.9]]), PAINT.soil);
  }
  s.bed(rounded(frontRing([[5.5, 15.5], [7.3, 15.5], [7.3, 17.3], [5.5, 17.3]]), .85), PAINT.soil, .14);
  moon(PAINT.kerb, 3.55, LEVEL.paving); moon(PAINT.sandstone, 3.3, LEVEL.bed); moon(PAINT.kerb, 2.2, LEVEL.fill); moon(PAINT.sandstone, 1.95, LEVEL.line);
  for (const angle of [36, 72, 108, 144]) { const a = angle * Math.PI / 180, at = r => { const { x, z } = frontAt(middle + Math.cos(a) * r, edge + Math.sin(a) * r); return [x, z]; }; s.line([at(2.15), at(3.4)], { paint: PAINT.kerb, width: .16, y: LEVEL.letter }); }
}

/** The garden south of the library: paths of slabs and flat stones, the court, the floor of the lower ring, the field beside the stepped way, and the yard behind. */
function libraryGarden(s) {
  const lay = (paint, corners, y = LEVEL.paving) => s.area(paint, frontRing(corners), y);
  s.clear(frontRing([[-24, -25], [-2, -25], [-2, .5], [-24, .5]]), [PAINT.plinth]);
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
  lay(PAINT.slab, BLOCK_PATH, LEVEL.bed); for (let k = 1; k < 9; k++) { const t = k / 9, at = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; s.line(frontRing([at(BLOCK_PATH[1], BLOCK_PATH[2]), at(BLOCK_PATH[0], BLOCK_PATH[5])]), { paint: PAINT.edge, width: .07 }); }
  // The yard at the end of the basement; the edge line of the road stops at its mouth.
  const { from, to, ...bays } = YARD_BAYS;
  s.clear(frontRing([[-12.3, -30.4], [-12.3, -32.6], [6.8, -32.6], [6.8, -30.4]]), [PAINT.white]);
  lay(PAINT.yard, YARD, LEVEL.lot); s.bed(rounded(frontRing(ISLAND), .5)); s.bays(...frontRing([from, to]), bays); s.hump(...frontRing([[-5.7, -29.6], [-10.9, -28.9]]), .8);
}

/**
 * Between the garden and 로스쿨관 the game has a thin lane; really it is a road with
 * two lanes, a pavement on the side of the garden, crossings, and cars parked under
 * the glass front.
 */
function lawRoad(s) {
  const f = along(...LAW_ROAD), ring = (...places) => places.map(([u, out]) => f.at(u, out));
  s.clear(ring([-13, .1], [-5.5, .1], [-.5, 1.6], [38.6, 1.6], [38.6, -5], [-13, -4]), [PAINT.white]);            // the edges of the thin lane
  s.area(PAINT.road, ring([0, 1.5], [.35, 1.48], [.8, 1.08], [1.5, .95], [37.4, .93], [38.7, 1.18], [39.65, 2.3], [39.65, -5.7], [38.8, -4.6], [37.4, -4.2], [27.2, -4.2], [27, -6.6], [18, -6.6], [17.8, -4.95], [10.4, -4.95], [9.4, -4.6], [8.7, -4.25], [1.7, -4.2], [1.2, -4.5],
    [-.8, -4.4], [-.8, -4.15], [-12, -3.85], [-20.4, -3.65], [-21.8, -2.9], [-22.6, -2.1], [-17.3, .42], [-10.6, -.19], [0, -.2]));
  s.area(PAINT.concrete, ring([.35, 1.95], [.35, 1.45], [.8, 1.05], [1.5, .92], [37.4, .9], [38.7, 1.15], [39.3, 1.95]), LEVEL.paving);
  const [down, up] = [-.3, -2.75], middle = -1.5;               // the lane that leads away from the fork, and the one towards it
  s.dashes(f.at(-8.4, middle), f.at(11.4, middle), { paint: PAINT.yellow, dash: 1.35, gap: 1.25 }); s.dashes(f.at(27.6, middle), f.at(37, middle), { paint: PAINT.yellow, dash: 1.35, gap: 1.25 });
  s.line([f.at(1.6, .7), f.at(37, .7)]);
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
  s.bays(f.at(18.2, -6.55), f.at(26.8, -6.55), { deep: 2.4, pitch: 1.2 });
  // The bed between the road and the ramp, and a bay at the corner of the house.
  s.bed(rounded(ring([1.6, -4.4], [8.6, -4.45], [9.6, -4.85], [10.1, -5.2], [5.6, -5.25], [5.6, -6.5], [3.25, -6.5], [3.25, -5.15], [1.6, -5.1]), .4), PAINT.litter);
  s.bays(f.at(1.35, -7.45), f.at(2.95, -7.45), { deep: 2.15, pitch: 1.6, blue: [0] });
}

/** On from the fork to the main gate: an island with the machines of the barrier parts its two lanes, a path of red brick runs along the wood, behind a low hedge. */
function gateRoad(s) {
  const f = along(GATE_LANE[3], GATE_LANE[4]), bend = along(GATE_LANE[2], GATE_LANE[3]), down = along([-26.57, -46.49], [-22.17, -53.98]), law = along(...LAW_ROAD);
  s.area(PAINT.road, [f.at(-.2, -1.7), f.at(5.6, -1.93), f.at(11.8, -2.16), f.at(18.4, -2.35), f.at(18.4, -1.5), f.at(-.2, -1.5)]);
  s.area(PAINT.red, [law.at(-15.3, -3.7), law.at(-18.9, -3.7), f.at(-.4, 2.8), f.at(16.5, 2.9), f.at(16.5, 4.05), f.at(-.5, 4.05), law.at(-17.9, -5.6), law.at(-15.3, -5.35)], LEVEL.paving);
  // The edge of the lane beside the lawns, all the way from the bend.
  s.clear([f.at(-.6, -1.1), f.at(18.6, -1.1), f.at(18.6, -2.4), f.at(-.6, -2.4)], [PAINT.white]);
  s.line([down.at(.4, -1.02), down.at(down.length, -1.02), bend.at(-.4, -1.02), bend.at(.7, -1.42), f.at(-.1, -1.42), f.at(5.6, -1.63), f.at(11.8, -1.86), f.at(18.4, -2.05)], { width: .1 });
  const { from, to, sides: [left, right] } = GATE_ISLAND;
  s.bed(rounded([f.at(from, left), f.at(to, left), f.at(to, right), f.at(from, right)], .3), PAINT.concrete, .1); s.area(PAINT.mat, [f.at(from + .3, left + .06), f.at(from + 1.2, left + .06), f.at(from + 1.2, right - .06), f.at(from + .3, right - .06)], LEVEL.fill);
  s.line([f.at(to + .1, .1), f.at(19, -.3)], { width: .14 });
  for (const side of [left - .06, right + .06]) s.line([f.at(1.5, .2), f.at(from, side)], { width: .14 });
  s.word('정지', f.at(.3, -.95), f.at(-12, -.95), { size: .46, high: .9 });
  for (const u of [1.72, 7.95]) s.bump(f.at(u, u < 5 ? -1.4 : -1.65), f.at(u, -.25)); s.bump(f.at(4.4, .95), f.at(4.4, 1.7));
}

/** The road in front of the main hall, the east road beside its lawn, and the stone plaza at the flying dragon tower. */
function hallFront(s) {
  const f = along([5, 14.95], [88, -31.61]);
  s.strip(PAINT.road, [f.at(1.4), f.at(f.length)], -3.25, 1.6);
  s.area(PAINT.road, rounded([f.at(19, -3), f.at(33.2, -3), f.at(33.2, -6.4), f.at(19, -6.4)], .6));
  s.bays(f.at(20, -6.35), f.at(33, -6.35), { blue: [-1, -2] });
  s.area(PAINT.road, rounded([f.at(63.9, -3), f.at(94, -3), f.at(94, -5.7), f.at(63.9, -5.7)], .6));
  s.bays(f.at(88.2, 1.6), f.at(66, 1.6));
  s.line([f.at(79, -5.4), f.at(92, -5.4)], { paint: PAINT.yellow, width: .14 });
  const ring = along([89.24, -29.38], [104.03, -1.22]), low = along([66.1, -69.9], [88, -31.61]);
  s.hump(low.at(39, -1.75), low.at(39, 1.75));
  s.limit(20, ring.at(20.4), ring.at(30)); s.arrow(ring.at(23.2), ring.at(25.8), { crossed: true });
  s.zebra(ring.at(29, -1.9), ring.at(29, 1.9), 1.5);
  // The great stairs and the porch are drawn as solid steps; beside the porch lies pale paving.
  const { crown, toe, flights } = HALL_BANK, { half, from: porch } = HALL_PORCH;
  for (const [u0, u1] of flights) s.hole(hallStrip(u0 - .2, u1 + .2, crown - .4, toe + .15));
  s.hole(hallStrip(-half, half, .05, porch + .9));
  s.area(PAINT.slab, hallStrip(half - .1, 21.6, .4, 6.65), LEVEL.paving); s.area(PAINT.slab, hallStrip(-21.6, .1 - half, .4, 3.7), LEVEL.paving); s.area(PAINT.slab, hallStrip(-half - .8, .1 - half, 3.6, 6.65), LEVEL.paving);
  s.area(PAINT.cobble, rounded([[102.7, -9.5], [113.3, -9.8], [109.8, -17], [107.5, -21.6], [104.9, -27.2], [102.7, -26.3], [103.6, -21.8], [100.3, -17.4]], .5), LEVEL.paving);
}

/** Behind the main hall: bays along the upper road, the lot below the bank, and the stone stairs between them. */
function hallBack(s) {
  const r = along([68.03, 18.15], [99.5, 1.71]), q = along([20.75, 41.74], [58.38, 23.47]);
  s.strip(PAINT.road, [[57.7, 23.8], [68.7, 17.8]], -1.9, 1.9);
  s.strip(PAINT.lot, [r.at(-1.2), r.at(21.2)], -4.7, -1.75, LEVEL.lot);
  s.bays(r.at(-.9, -4.65), r.at(20.9, -4.65), { deep: 2.6, pitch: 1.3, blue: [0] });
  s.strip(PAINT.red, [r.at(-10.6), r.at(33)], 1.9, 2.9, LEVEL.paving);
  s.fire([r.at(7.4, -1.45), r.at(13.6, -1.45), r.at(13.6, 1.45), r.at(7.4, 1.45)], r.at(30, 0));
  s.limit(20, r.at(18.6), r.at(30));
  s.area(PAINT.lot, rounded([q.at(15.4, -1.6), q.at(41.4, -1.6), q.at(41.4, -8.1), q.at(17, -8.1)], .8));
  s.bays(q.at(17.8, -8.05), q.at(40.6, -8.05), { deep: 2.6, pitch: 1.3, blue: [-1] });
  s.steps([68.4, 33.2], [63.3, 25.2], 5.6);
}

/** Before the café: a few bays, and a brick way past a planted bed where the game has bare asphalt. */
function cafeYard(s) {
  const way = along([20.8, 41.7], [41.1, 52.7]);
  s.strip(PAINT.brick, [way.at(7.4), way.at(21.4)], -1, 1, LEVEL.paving);
  s.bed(rounded([way.at(10.6, -1.16), way.at(20, -1.16), way.at(19.2, -4.8), way.at(14.4, -5.3), way.at(11.6, -3.5)], .7));
  s.bays([20.7, 44.4], [23.6, 50], { deep: 2.4 });
}

/** The road, yard and lots around the engineering buildings north of the main hall. */
function engineering(s) {
  const west = along([71.17, 36.9], [41.06, 52.69]), east = along([99.43, 20.89], [71.17, 36.9]), lane = along([43.5, 52.4], [76.9, 111]);
  s.strip(PAINT.road, [west.at(0), west.at(33)], -2.75, -1.6); s.strip(PAINT.road, [west.at(0), west.at(31)], 1.6, 3.2);
  s.bays(west.at(6.4, -2.7), west.at(30.6, -2.7), { deep: 1.1, pitch: 3 });
  s.strip(PAINT.road, [east.at(5), east.at(28)], -2.75, -1.6); s.bays(east.at(6, -2.7), east.at(27.2, -2.7), { deep: 1.1, pitch: 3 });
  s.strip(PAINT.road, [east.at(8.4), east.at(21)], 1.6, 3.85); s.bays(east.at(20.4, 3.8), east.at(9.2, 3.8), { deep: 2.1, blue: [0, 1] });
  s.strip(PAINT.concrete, [east.at(21.8), east.at(32.4)], 1.7, 3.9, LEVEL.lot);
  s.fire([west.at(16.8, -.55), west.at(10.4, -.55), west.at(10.4, 2.35), west.at(16.8, 2.35)], west.at(0, .9));
  s.zebra(lane.at(2.5, -1.5), lane.at(2.5, 1.5), 1.3); s.arrow(lane.at(6.4), lane.at(4), { crossed: true });

  // The yard: asphalt everywhere, with two gardens and a concrete lot in the middle.
  s.area(PAINT.yard, [lane.at(4, 1.2), [60, 50], [96, 33], [111, 57], [125.5, 85], [118, 87], [92, 101.5], [80, 104.5], lane.at(62, 1.2)]);
  s.bed(rounded([[57.9, 78.4], [59.2, 81], [72.4, 80.2], [80.6, 77.9], [82.2, 75.9], [75.2, 62.6], [73.2, 61.3], [58.2, 69.5], [61.9, 76.4]], .7));
  s.area(PAINT.concrete, rounded([[67.4, 78.3], [72.7, 78.8], [71.8, 76.5], [66.9, 68.4], [62.5, 70.5]], .4), LEVEL.fill);
  s.bays([63.2, 71.4], [67.3, 78.2], { deep: 2.3, pitch: 1.25 });
  s.fire([[52.5, 71.4], [55.1, 76.6], [57.7, 75.3], [55.1, 70.1]], [58.4, 82]);
  s.bays([61.9, 76.9], [58.3, 70.3], { deep: 2.5, pitch: 1.24 });
  s.bays([75.6, 62.9], [82.2, 75.4], { deep: 2.45, pitch: 1.25, blue: [4] });
  s.bays([81.4, 88.3], [92, 82.3], { deep: 2.5, pitch: 1.25, blue: [-1] });
  s.bays([87.9, 73.6], [80.2, 60], { deep: 1.25, pitch: 3, front: true });
  s.arrow([66.4, 82.7], [64, 83.7]); s.arrow([70.3, 81.7], [67.9, 82.4], { crossed: true });
  s.bays([94, 80.2], [99.2, 89.9], { deep: 2.5, pitch: 1.25, blue: [1] });
  s.bays([101.7, 76.7], [107, 86.6], { deep: 2.45, pitch: 1.25 }); s.bays([107, 86.6], [101.7, 76.7], { deep: 2.45, pitch: 1.25 });
  s.bed(rounded([[112.9, 71.3], [118.2, 81.2], [120.7, 80.4], [115.1, 70.1]], .5));
  s.bays([117.4, 81.3], [112.6, 72.4], { deep: 2.5, pitch: 1.25, blue: [-1] });
  s.fire([[96.4, 78.4], [101.6, 75.8], [100.3, 73.2], [95.1, 75.8]], [99.6, 84]);
}

/** The lot of the evening school, reached over a crossing from the ring road. */
function eveningLot(s) {
  s.area(PAINT.lot, [[45.5, -95.2], [50.1, -95.2], [50.1, -86.6], [53.5, -86.6], [53.5, -95.2], [57.3, -97.2], [66, -100.3], [60.6, -112.6], [56.5, -113], [46, -109], [40.2, -106.5], [41.6, -100.8]]);
  s.zebra([50.2, -92.4], [53.4, -92.4], 1.5);
  s.bed(rounded([[47.6, -99.2], [62.4, -105.8], [62.1, -106.5], [47.3, -99.9]], .3));
  s.bays([62.3, -105.6], [48.4, -99.4], { deep: 2.4 }); s.bays([48.2, -100.5], [62, -106.6], { deep: 2.4 });
  s.bays([57.6, -97.4], [65.6, -100.3], { deep: 2.4, blue: [0] });
  s.bays([41.8, -101.6], [44.9, -95.7], { deep: 2.4 });
}

/** West of the library: bays under its long side. Who drives towards 로스쿨관 is told twice to go slowly, here and beside the garden (fountain-plan.js). */
function libraryWest(s) {
  const k = along([-29.81, 42.28], [-70.42, -28.45]);
  for (const [from, to] of [[15, 22.6], [26, 33.6]]) {
    s.area(PAINT.lot, rounded([k.at(from - .5, -1.6), k.at(from - .1, -4.4), k.at(to + .1, -4.4), k.at(to + .5, -1.6)], .3));
    s.bays(k.at(from, -4.35), k.at(to, -4.35), { deep: 2.6 });
  }
  s.limit(20, k.at(4.7, .7), k.at(30, .7), { radius: .8 }); s.word('천천히', k.at(6.4, .7), k.at(30, .7), { size: .6 });
}

/** Where five roads meet south of 5호관. */
function junction(s) {
  s.area(PAINT.road, rounded([[10.4, 46.4], [16.4, 39.6], [21.8, 39.3], [41.6, 50.5], [40.8, 54.4], [31, 58.8], [23, 58], [14.4, 55.8]], 1), LEVEL.lot);
  s.zebra([11.12, 46.09], [12.7, 49.3], 1.5); s.zebra([16.71, 40.25], [19.4, 38.9], 1.5); s.zebra([25.9, 42.3], [24.3, 45.4], 1.5); s.zebra([12.4, 54], [15.6, 54.8], 1.5);
  s.zebra([24.3, 38], [26, 41.2], 1.5);
}

/** The square before the student hall and the lane that runs on behind it. */
function studentSquare(s) {
  const road = [[134.04, -14.43], [152, -22.5], [165, -28.2]], f = along(road[0], road[1]), old = along([119.68, -8.07], [134.04, -14.43]);
  s.area(PAINT.yard, [[124.7, -8.4], [133.7, 10.4], [137, 14], [142, 6], [143, -10.6], [140, -14.6], old.at(old.length, -1.7), old.at(5.6, -1.7)]);
  s.line([old.at(6, -2.1), old.at(old.length + 5.4, -2.1)], { paint: PAINT.yellow, width: .14 });
  s.strip(PAINT.road, [old.at(old.length - .6), ...road.slice(1)], -1.9, 1.9);
  s.area(PAINT.yard, rounded([f.at(3.4, 1.6), f.at(18, 1.6), [151.4, -32.6], [144.6, -41.4], [134.2, -38], [132.2, -32.6]], .8));
  for (const [x, z, r] of [[142, -31.4, 1.9], [146.6, -26.2, 1.1], [137.4, -35, 1.1]]) s.bed(curve([x, z], r, 0, 337.5, 15));
  s.fire([f.at(1.4, -1.5), f.at(7.4, -1.5), f.at(7.4, 1.5), f.at(1.4, 1.5)], f.at(20)); s.limit(20, f.at(10), f.at(20));
  s.arrow(f.at(15.4), f.at(12.8), { crossed: true });
  s.area(PAINT.red, [[121.3, -11.2], [133.7, -16.8], [136, -20.8], [128, -16.6], [123.4, -19]], LEVEL.paving);
  // Behind the house: a service lane with a long place for the fire brigade.
  const rear = [[151.2, -21.6], [155.2, -12], [161.9, 1.4], [168.9, 5.2], [172.4, 13]], r = along(rear[1], rear[2]);
  s.strip(PAINT.yard, rear, -1.55, 1.55); s.zebra([152.6, -20.6], [155.2, -21.8], 1.4);
  s.fire([r.at(.8, -1.15), r.at(9.6, -1.15), r.at(9.6, 1.15), r.at(.8, 1.15)], r.at(20), { size: .5, high: .74, band: .34 });
  s.strip(PAINT.red, [f.at(19.6), road[1], road[2]], -2.95, -1.95, LEVEL.paving);
}

/**
 * The wood between the east road and 6·9호관. A brick walk runs through it between
 * two rows of plane trees, cars drive right in front of the houses, and the lane
 * of the game goes on as a trodden path among the pines.
 */
function planeWalk(s) {
  const a = along(...PLANE_WALK.slice(0, 2)), p = along(...PLANE_WALK.slice(1, 3)), c = along([68, -104.8], [81.9, -76.71]), half = PLANE_WALK_WIDTH / 2, road = HALLS_ROAD_WIDTH / 2;
  // Fallen leaves in place of the lawn, on both sides of the cross lane.
  s.area(PAINT.litter, [[80.4, -78.7], a.at(1.5), a.at(1.5, 3), ...HALLS_ROAD.slice(4, 8), [83.3, -76.6]]);
  s.area(PAINT.litter, [[80.4, -78.7], a.at(1.5), [66.6, -100.4], [57.4, -96.5], [54.5, -94.6], [54.5, -88.1], [58.6, -87.2], [61.8, -84.7], [66.9, -73.2]]);
  s.area(PAINT.litter, [[68.2, -68.8], [82.4, -74.9], [84.2, -76.8], ...HALLS_ROAD.slice(7, 11), p.at(33.6, 1.2), p.at(33.6, -4.4), p.at(42.6, -5.4), [90.7, -31.9], [89.5, -33.1]]);
  s.area(PAINT.litter, [p.at(46.6, -5.6), p.at(46.6, half), p.at(p.length + 8.6, half), [119.6, -10.8], [116.7, -9.5], [115.2, -9.4], [100.4, -35.2]]);
  s.area(PAINT.road, [[79.4, -77.3], [80.8, -74.4], [83.2, -76.2], [81.8, -78.6]]);
  s.strip(PAINT.soil, [p.at(3, -1.6), [87.9, -65.5], [100.9, -41.3]], -.75, .75, LEVEL.lot);
  s.strip(PAINT.soil, [[104, -35.6], [118.4, -10.4]], -.75, .75, LEVEL.lot);
  // The road for cars: one lane and cars along the houses, a strip of concrete at their feet. It passes the stairs of the yard.
  const yard = (u, out) => { const { x, z } = AGORA.frame.at(u, out); return [x, z]; }, { stairStart, stairEnd, run } = AGORA;
  s.area(PAINT.concrete, [...HALLS_ROAD.slice(4), [107, -51.4], [108.6, -50.4], [108.9, -51.9], [103.2, -61.3], yard(stairEnd, 0), yard(stairEnd, run - .1), yard(stairStart, run - .1), yard(stairStart, 0), [90, -86], [83.8, -96.5], [83.2, -97.6]], .031);
  s.strip(PAINT.lot, HALLS_ROAD, -road, road, LEVEL.lot);
  const south = along(HALLS_ROAD[5], HALLS_ROAD[6]), north = along(HALLS_ROAD[8], HALLS_ROAD[9]), last = along(HALLS_ROAD[9], HALLS_ROAD[10]);
  for (const f of [south, north, last]) s.bays(f.at(.3, road - .06), f.at(Math.floor(f.length / 3) * 3 + .3, road - .06), { deep: -1.05, pitch: 3, front: true });
  s.bays(yard(1.5, 2.95), yard(stairStart - .4, 2.95), { deep: 2.6 });
  s.zebra(yard((stairStart + stairEnd) / 2, run + .1), yard((stairStart + stairEnd) / 2, run + 2.95), 6);
  s.arrow(north.at(6.4, -.4), north.at(3.6, -.4));
  // The lot of the gym, and the lane that comes to it across the walk.
  s.area(PAINT.lot, [p.at(33.4, half), [101.6, -54.3], [103.6, -56.3], [107.2, -52], [108.9, -50.4], [114.4, -47.2], [119.1, -38.3], [119.8, -33.4], p.at(53.6, half)]);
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
  // Stone terrace of 김현태관 beside it, with two low beds.
  s.area(PAINT.cobble, [p.at(54.4, half + .1), [119.6, -32.7], [120.1, -31.6], [128, -16.6], [126.9, -14.4], p.at(p.length + 8.6, half + .1)], LEVEL.paving);
  for (const [from, to] of [[57.4, 63.2], [65.2, 71.6]]) s.bed([p.at(from, half + .5), p.at(to, half + .5), p.at(to, half + 1.1), p.at(from, half + 1.1)], PAINT.soil, .1);
}

/** Beside 로스쿨관: two rows of bays back to back with a planted strip between them, a third along the wood. */
function lawLot(s) {
  const f = along(LAW_AISLE[0], LAW_AISLE[1]), law = along(...LAW_ROAD), deep = 2.5;   // the house lies on the right
  s.area(PAINT.lot, [f.at(1, -4.25), f.at(17.2, -4.25), f.at(17.2, 11.4), f.at(4.9, 11.4), f.at(4.55, 12.3), law.at(3.1, -7.6), law.at(3.1, -4.45), law.at(.9, -4.15)], LEVEL.lot);
  s.bed(rounded([f.at(2, 4.3), f.at(2, 5.5), f.at(16, 5.5), f.at(16, 4.3)], .5));
  s.bays(f.at(15.8, 4.1), f.at(2, 4.1), { deep, blue: [-1] });
  s.bays(f.at(2, 5.7), f.at(15.8, 5.7), { deep, blue: [0] });
  s.bays(f.at(3.05, -4.1), f.at(16, -4.1), { deep });
}

/** 비룡주차장: double rows from the stadium to the far side, where the coaches stand. */
function bigLot(s) {
  const edge = along([-126.96, 31.04], [-96.72, 83.19]), at = (u, v) => edge.at(u, -v), deep = 2.5;
  for (const [u, from, to] of [[53.2, 4, 43], [44.8, 4, 48], [36.4, 4, 48], [28, 4, 48], [19.6, 4, 44], [11.2, 4, 34]]) {
    s.bays(at(u, from), at(u, to), { deep }); s.bays(at(u, to), at(u, from), { deep });
  }
  s.bays(at(.4, 4), at(.4, 20.6), { deep }); s.bays(at(63.3, 28.8), at(63.3, 18.4), { deep });
  s.bays(at(21.4, 59.2), at(40, 59.2), { deep: 1.9, pitch: 6.2 });
}

/** Before the main building of 인하공전: a lane with cars along both kerbs, and a garden beyond it. */
function collegeFront(s) {
  const f = along([147, -63], [182.3, -82.3]), row = { deep: 1.05, pitch: 2.9 };
  s.strip(PAINT.lane, [f.at(-1.2, 3.7), f.at(43.5, 3.7)], -2, 2, LEVEL.lot);
  s.bed(rounded([f.at(4, 5.9), f.at(4, 9), f.at(40.6, 9), f.at(40.6, 5.9)], 1));
  s.bays(f.at(24.6, 1.7), f.at(39.4, 1.7), row); s.bays(f.at(2, 1.7), f.at(13.9, 1.7), row); s.bays(f.at(40, 5.7), f.at(4.6, 5.7), row);
}

export const ROAD_ZONES = Object.freeze({ borders, pondBed, bends, canalRoads, gateSquare, libraryRoad, libraryFront, libraryLawn, libraryGarden, fountainGarden, fountainRoads, lawRoad, gateRoad, hallFront, hallBack, cafeYard, engineering, eveningLot, libraryWest, lawLot, bigLot, collegeFront, sports, junction, studentSquare, planeWalk });

/** Lays all of it over the ground that collectGround() found; `real: false` leaves the streets around the campus out, `hills: false` the terrace that needs them and the gardens beside it. */
export function* roadSteps(scene, { real = true, hills = true } = {}) {
  const sheets = new Sheets(scene);
  for (const zone of Object.values(ROAD_ZONES)) if (hills || ![libraryFront, libraryGarden, fountainGarden].includes(zone)) { zone(sheets); yield; }
  if (real) for (const zone of Object.values(REAL_ZONES)) { yield* zone(sheets); yield; }
  return yield* sheets.overSteps(scene);
}
export const layRoads = (scene, options) => finish(roadSteps(scene, options));
