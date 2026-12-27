import { besides, wallFrom, wallsOf } from './building-shapes.js';
import { studentRooms } from './house-student.js';
import { wingGallery, wingYard } from './house-student-yard.js';
import { mix } from './library-frame.js';
import { LEVEL } from './road-tools.js';
import { BOLLARDS, BOX, CLOSED, COURT, COURT_STEPS, courtLine, CURVE, curveLine, DECK as TERRACE, EDGE, END_WALL, FAN, FLOOR, GLASS, GLASS_DOOR, LAMPS, LOW_WALL, PAPERED, PILLAR, PLANTER, RAIL, RAILS, RAMP, seatOf, SHOP_PIERS, SIDE_STAIR, SQUARE, STAIR, SUNK, TABLES, YARD_WALL } from './student-front.js';
import { CORNER, PIERS, spiralAt, TIER, WALLS } from './student-hall.js';
import { CREAM, hallKit, INSIDE, SHADED, SOFFIT, STEP, WHITE, cream, stone, white } from './student-kit.js';

// What stands before 학생회관 on the hills of student-front.js: the parapet of the terrace with
// its rail and lamps, the glass of the shops half a storey down with the curved steps and the
// ramp before it, the broad stair, the court with its low steps, the fan of steps, the stair
// beside the tall end, and the walls behind the terrace. Its floors are ground:
// student-front-plan.js; the yard before the wing stands in house-student-yard.js. Places are metres in the frame of the building, heights campus units
// above the floor of its rooms.

const up = height => height - FLOOR, SQ = up(SQUARE), YARD = up(COURT), DECK = up(TERRACE), LOW = up(SUNK), DEEP = -.35;
/** Concrete with two grooves along it and upright joints, as the parapet is cast; the pale yellow of the walls at the ramp; tube rails. */
const CAST = { color: '#e6cdb4', style: 'slabs', bay: 1.9, floors: 2 }, YELLOWISH = { color: '#e6e2bd' }, TUBE = { color: '#f4f5f2' }, SILVER = '#f6f9f9', LEAVES = ['#86a37c', '#769a72', '#97ad7a'];

export function studentFrontHouse(s) {
  const kit = hallKit(s);
  parapet(s, kit); shops(s, kit); steps(s, kit); ramp(s, kit); behind(s, kit); tables(s, kit);
  wingGallery(s, kit); wingYard(s, kit);
}
/** On flat ground the front stays as the game builds it, and nothing stands in the yard before the wing. */
export function studentFlatFront(s) { const kit = hallKit(s); studentRooms(s, kit, true); wingGallery(s, kit); }

/** Steps between two lines of places with as many corners, from the higher one down: risers that look away from it, and treads. */
function stairsBetween(s, { ringOf }, lineAt, many, high, low, look) {
  const rise = (high - low) / many, lines = Array.from({ length: many }, (_, k) => ringOf(lineAt(k)));
  lines.forEach((line, k) => line.slice(1).forEach((q, i) => {
    const p = line[i], y = high - rise * k, next = lines[k + 1], face = wallFrom(p, q), away = lines[k ? k - 1 : 1][i], side = Math.sign((away.x - p.x) * face.out.x + (away.z - p.z) * face.out.z) * (k ? -1 : 1);
    s.face([[p.x, y - rise, p.z], [q.x, y - rise, q.z], [q.x, y, q.z], [p.x, y, p.z]], [face.out.x * side, 0, face.out.z * side], { ...look, open: .8 });
    if (next) s.face([[p.x, y - rise, p.z], [q.x, y - rise, q.z], [next[i + 1].x, y - rise, next[i + 1].z], [next[i].x, y - rise, next[i].z]], [0, 1, 0], look);
  }));
}
/** A low wall along some places, `half` metres thick on both sides, from `low` to `high`; heights may change from place to place. */
function lowWall(s, { ringOf }, points, half, low, high, look, cap = white) {
  const top = i => Array.isArray(high) ? high[i] : high, [left, right] = besides(points, half).map(ringOf), end = points.length - 1;
  const side = (a, b, i, j) => { const { out } = wallFrom(a, b); s.face([[a.x, low, a.z], [b.x, low, b.z], [b.x, top(j), b.z], [a.x, top(i), a.z]], [out.x, 0, out.z], look); };
  for (let i = 0; i < end; i++) {
    side(right[i], right[i + 1], i, i + 1); side(left[i + 1], left[i], i + 1, i);
    s.face([[left[i].x, top(i), left[i].z], [right[i].x, top(i), right[i].z], [right[i + 1].x, top(i + 1), right[i + 1].z], [left[i + 1].x, top(i + 1), left[i + 1].z]], [0, 1, 0], cap);
  }
  side(left[0], right[0], 0, 0); side(right[end], left[end], end, end);
}
/** A tube rail on posts along places, `foot(i)` tells what each of them stands on. */
function tubes(s, { line, ringOf }, points, foot, high = RAIL) {
  points.forEach((p, i) => {
    const q = points[i + 1], wall = line(p, q ?? [2 * p[0] - points[i - 1][0], 2 * p[1] - points[i - 1][1]]), y = foot(i);
    s.box(wall, [-.025, .025], [-.025, .025], [y - .05, y + high], { ...TUBE, lid: false });
    if (!q) return;
    const [a, b] = ringOf([p, q]), rise = foot(i + 1) - y;
    for (const [y0, y1] of [[high - .02, high + .04], [high * .5, high * .5 + .04]]) for (const side of [1, -1]) s.face([[a.x, y + y0, a.z], [b.x, y + rise + y0, b.z], [b.x, y + rise + y1, b.z], [a.x, y + y1, a.z]], [wall.out.x * side, 0, wall.out.z * side], TUBE);
    const w = [1, -1].map(side => [wall.at(0, .03 * side), wall.at(wall.length, .03 * side)]);
    s.face([[w[0][0].x, y + high + .04, w[0][0].z], [w[0][1].x, y + rise + high + .04, w[0][1].z], [w[1][1].x, y + rise + high + .04, w[1][1].z], [w[1][0].x, y + high + .04, w[1][0].z]], [0, 1, 0], TUBE);
  });
}

/** The parapet around the terrace, with the name of the square before it in silver letters, a rail, slim lamps, and the ceiling below. */
function parapet(s, { ringOf, line, linesOf, rail, F, U, V }) {
  const [low, , high] = TIER.terrace, inside = besides(EDGE, .3)[0], outer = linesOf(EDGE);
  outer.forEach((wall, i) => {
    const [a, b] = ringOf([inside[i], inside[i + 1]]), p = wall.at(0), q = wall.at(wall.length);
    s.wall(wall, low, high, CAST); s.wall(wallFrom(b, a), DECK, high, { color: SHADED, open: .85 });
    s.face([[p.x, high, p.z], [q.x, high, q.z], [b.x, high, b.z], [a.x, high, a.z]], [0, 1, 0], white); rail(wall, high);
  });
  const [start] = outer, last = outer.at(-1); s.wall(start, DEEP, low, CAST); s.wall(last, SQ - .1, low, cream);
  const [head, foot] = ringOf([inside[0], inside.at(-1)]); s.wall(wallFrom(head, start.at(0)), DECK, high, cream); s.wall(wallFrom(last.at(last.length), foot), DECK, high, cream);
  s.level([ringOf([...EDGE, [-29.6, -2.3], [-29.6, .5], [31, .5], [31, 11.6], [-4, 11.6]])], low, { up: false, ...SOFFIT });
  const name = outer[4], letters = '비룡플라자', size = .46, step = .98;
  s.word(name, (name.length - step * (letters.length - 1) - size) / 2, low + .74, size, letters, { step: [step, 0], color: SILVER, wide: .13, out: .05 });
  for (const [x, z] of LAMPS) { s.post(F, U(x), V(z), [DECK, DECK + .94], .05, { ...TUBE, sides: 6, lid: false }); s.post(F, U(x), V(z), [DECK + .94, DECK + 1.14], .055, { color: '#fff3d2', sides: 6 }); }
}

/** Under the terrace: the glass of the shops between beige piers, what is closed beside them, and the rooms' side of it all. */
function shops(s, { ringOf, line, linesOf, box }) {
  const [low] = TIER.terrace, lintel = low - .22, frame = { color: '#3b4240' }, front = { color: '#59574f', style: 'stu_lobby', bay: 1.15, floors: 1 };
  linesOf(GLASS).forEach((wall, i) => {
    const doorway = i === GLASS_DOOR, back = wallFrom(wall.at(wall.length, -.08), wall.at(0, -.08));
    s.wall(wall, lintel, low, { color: '#6f695d' }); s.wall(back, lintel, low, { color: INSIDE, open: .7 });
    if (doorway) { for (const u of [.02, wall.length - .1]) s.box(wall, [u, u + .08], [-.08, .02], [LOW - .05, lintel], { ...frame, lid: false }); return; }
    s.wall(wall, LOW - .05, lintel, { ...front, bay: Math.min(1.15, wall.length), least: .3 });
    // From inside one looks out between slim posts.
    for (let u = .1, n = Math.max(1, Math.round(wall.length / 1.15)), k = 0; k <= n; k++, u += (wall.length - .2) / n) s.box(back, [u - .03, u + .03], [-.02, .02], [LOW - .05, lintel], { ...frame, lid: false });
  });
  for (const [x, z] of SHOP_PIERS) box(x - .34, x + .34, z - .34, z + .34, LOW - .05, low, { color: '#d8c5ab', lid: false });
  // The closed block under the round part, beside the door and towards the rooms, with pilasters; the pocket beside the tall end; the wall along the ramp.
  for (const [a, b] of [[CLOSED[1], CLOSED[0]], [CLOSED[0], [28.6, 11.45]], [[-31.2, -3.9], [-31.2, 3.1]], [[-29.6, -3.9], [-31.2, -3.9]]]) s.wall(line(a, b), LOW - .05, low, { color: INSIDE, open: .75 });
  for (const x of [-8, -3, 3, 8, 15, 21, 27]) box(x - .36, x + .36, 11, 11.45, LOW - .05, low, { ...stone, lid: false, open: .8 });
  s.wall(line([-4.72, 26.05], [-14.8, 25.72]), DEEP, low, YELLOWISH);
  // Beyond the glass one sees that wall from behind as well, and its end.
  for (const [a, b] of [[[-14.8, 25.6], [-12.4, 25.6]], [[-14.8, 25.72], [-14.8, 25.6]]]) s.wall(line(a, b), LOW - .05, low, YELLOWISH);
}

/** Every flight of steps: the curved one down to the shops, the low ones before the court, the broad stair, the fan, the stair beside the tall end. */
function steps(s, kit) {
  const { line, flight, box } = kit, pale = { color: '#e0dccf' }, grey = { color: STEP }, { sides: [near, far], rest, head, flight: { many } } = STAIR, P = spiralAt;
  stairsBetween(s, kit, curveLine, CURVE.many, SQ + LEVEL.paving, LOW, pale);                      // from the top of the band before them
  stairsBetween(s, kit, k => courtLine(k * COURT_STEPS.run), COURT_STEPS.many, YARD, SQ, grey);
  stairsBetween(s, kit, k => FAN.high.map((p, i) => p.map((v, n) => v + (FAN.low[i][n] - v) * k / (FAN.many - 1))), FAN.many, DECK, YARD, grey);
  flight([P(rest, near), P(rest, far)], [P(head, near), P(head, far)], many, YARD, DECK, grey);
  const { xs: [west, east], foot, flight: { many: rows, run }, back } = SIDE_STAIR, top = foot - run * (rows - 1);
  flight([[east, foot], [west, foot]], [[east, top], [west, top]], rows, SQ, DECK, grey);
  s.level([kit.ringOf([[west, top], [EDGE.at(-1)[0], top], [EDGE.at(-1)[0], back], [west, back]])], DECK, grey);
  // Beige cheeks climb beside it and end at the tall end.
  const cheek = [[west - .1, foot + .3], [west - .1, foot], [west - .1, top], [west - .1, back]]; lowWall(s, kit, cheek, .1, SQ - .3, [SQ + .42, SQ + .46, DECK + .5, DECK + .5], cream);
  // The court ends in a low wall towards the yard, where the way under the wing begins to fall.
  lowWall(s, kit, YARD_WALL.map(({ at }) => at), .12, DEEP, YARD_WALL.map(({ high }) => up(high)), cream);
  // Tube rails: two down the curved steps, one up the fan, one in the middle of the broad stair, one beside the tall end.
  for (const rail of RAILS) tubes(s, kit, rail.map(([place]) => place), i => up(rail[i][1]));
  tubes(s, kit, [[east - .15, foot + .2], [east - .15, top]], i => i ? DECK : SQ);
}

/** The ramp between its low walls, the bed of a clipped shrub in the bend, and the wall that ends the walk in the south. */
function ramp(s, kit) {
  const { F, U, V, ringOf } = kit, high = SQ + LOW_WALL, wall = points => lowWall(s, kit, points, .13, DEEP, high, YELLOWISH);
  for (const points of [RAMP.outer, RAMP.middle, RAMP.tail, END_WALL]) wall(points);
  const bed = ringOf(RAMP.bed); s.body(bed, DEEP, SQ + .3, { ...YELLOWISH, lid: { color: '#8c7b5e' } });
  tubes(s, kit, [[-17.6, 28.95], [-13.6, 28.9], [-9.9, 28.85]], i => [.48, .36, .27][i]);
  for (const [x, z] of BOLLARDS) s.post(F, U(x), V(z), [SQ, SQ + .5], .15, { color: '#4b5355', sides: 8 }); const [x0, x1, z0, z1] = BOX; s.box(F, [U(x1), U(x0)], [V(z0), V(z1)], [SQ, SQ + .55], { color: '#5b8fc0' });
}

/** The walls behind the terrace: a room in the corner, two open bays with rolled shutters between piers, papered windows, a door, a lattice of blocks with machines, a passage to the stair in the south-west. */
function behind(s, { ringOf, line, linesOf, box, F, U, V }) {
  const top = TIER.third[0], shutter = 3.24, rolled = [3.9, { color: '#b8946f', style: 'slabs', bay: 4, floors: 6 }], light = { style: 'stu_ribbon', bay: .7, floors: 1 }, paper = { color: WHITE, style: 'slabs', bay: .62, floors: 1 }, under = { color: CREAM, open: .74 }, sill = [2.45, {}], above = [top, {}];
  for (const wall of wallsOf(ringOf(CORNER))) s.front(wall, [top, top, DECK], under, wall.index === 1 ? [[.4], [1.9, [sill, [4, { color: '#8f918b', style: 'booth', bays: 1 }], above]], [0]] : [[0]]);
  // Open bays: over them half a brown shutter and a grid of light, seen from both sides.
  const bays = [[PAPERED[1], PIERS[0]], PIERS, [PIERS[1], WALLS.terrace[0]]];
  for (const [a, b] of bays) { const wall = line(a, b), back = wallFrom(wall.at(wall.length, -.14), wall.at(0, -.14)); for (const face of [wall, back]) s.rows(face, shutter, [rolled, [top, { ...under, ...light }]]); s.level([[wall.at(0), wall.at(wall.length), back.at(0), back.at(back.length)]], shutter, { up: false, color: '#c9c8be', open: .6 }); }
  const papered = line(...PAPERED), rows = look => [sill, [4.15, look], above]; s.front(papered, [top, top, DECK], under, [[.1], [-.3, rows(paper)], [0]]); s.wall(wallFrom(papered.at(papered.length, -.14), papered.at(0, -.14)), DECK, top, { color: INSIDE, open: .7 }); s.wall(wallFrom(papered.at(papered.length), papered.at(papered.length, -.14)), DECK, top, under);
  for (const [x, z] of PIERS) box(x - .4, x + .4, z - .4, z + .4, DECK, top, { ...under, lid: false });
  const [first, second, third, side] = linesOf(WALLS.terrace), grid = { color: CREAM, ...light, bay: .75 }, door = { style: 'stu_lobby', bay: .6, floors: 1 }, lattice = { color: '#cdb596', style: 'slabs', bay: .3, floors: 7 };
  s.wall(line([WALLS.terrace[0][0], .8], WALLS.terrace[0]), DECK, top, { color: INSIDE, open: .7 });
  s.front(first, [top, top, DECK], under, [[.15], [3.2, rows(paper)], [0]]); s.front(second, [top, top, DECK], under, [[.12], [0, rows(grid)]]);
  s.front(third, [top, top, DECK], under, [[1.2, rows(grid)], [1.3], [2.8, [[3.75, door], [4.15, grid], above]], [2.85], [3.5, [[4.05, lattice], above]], [0]]);
  for (const [u, color] of [[2.9, '#6fae97'], [3.2, '#d58c56']]) s.box(third, [u, u + .26], [0, .2], [DECK, 3.2], { color, under: false });
  s.wall(side, DECK, top, under);
  s.post(F, U(PILLAR[0]), V(PILLAR[1]), [DECK, top], .22, { ...stone, sides: 9, lid: false });
  // The planter before the cafeteria with a row of shrubs.
  const { xs, zs } = PLANTER, middle = (zs[0] + zs[1]) / 2; box(...xs, ...zs, DECK, 2.66, { ...stone, lid: white }); box(xs[0] + .3, xs[1] - .3, zs[0] + .3, zs[1] - .3, 2.66, 2.7, { color: '#7d6a55' });
  for (let k = 0; k < 11; k++) s.bush(ringOf([[mix(xs[0] + .95, xs[1] - .95, k / 10), middle + (k % 2 ? .22 : -.22)]])[0], 2.66, .36 + k % 3 * .04, LEAVES[k % LEAVES.length]);
}

/** Tables with four orange chairs on the boards along the parapet. */
function tables(s, { ringOf, F, U, V, line }) {
  for (const table of TABLES) {
    const [x, z] = table;
    s.post(F, U(x), V(z), [DECK, DECK + .36], .05, { color: '#6b6f70', sides: 4, lid: false }); s.post(F, U(x), V(z), [DECK + .36, DECK + .4], .33, { color: '#e9e4d8', sides: 8 });
    for (let k = 0; k < 4; k++) {
      const seat = line(...seatOf(table, k));
      s.box(seat, [0, seat.length], [-.11, .11], [DECK + .2, DECK + .24], { color: '#c4713f' }); s.box(seat, [0, seat.length], [.09, .12], [DECK + .24, DECK + .5], { color: '#c4713f' }); s.box(seat, [.03, seat.length - .03], [-.08, .08], [DECK, DECK + .2], { color: '#5d5148', lid: false });
    }
  }
}
