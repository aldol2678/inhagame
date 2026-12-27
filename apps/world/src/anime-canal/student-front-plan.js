import { KIND } from './ground-kinds.js';
import { between, mix } from './library-frame.js';
import { along, beside, LEVEL, PAINT } from './road-tools.js';
import { BAND, COURT_STEPS, courtLine, CURVE, EDGE, FLOORS, SIDE_STAIR, STAIR } from './student-front.js';
import { CORNER, hallAt, hallOf, PIERS, spiralAt } from './student-hall.js';
import { FIELD, LINE_OF_CARS } from './student-yard.js';

// The ground before 학생회관, whose shape is planned in student-front.js: the curved band with
// its yellow strips, the walk before the shops half a storey down, the ramp beside it, the
// court at the foot of the stairs, the floor of the terrace with its boards and tiles, and the
// asphalt all round the wing (student-yard.js). What lies below the square is dug out of today's
// ground. All steps and walls stand in house-student-front.js and house-student-yard.js. Places
// are metres in the frame of the building.

const court = paint => Object.freeze({ kind: KIND.court, paint });
/** Pale stone of the band, the walk in the sun and under the terrace, the boards of the terrace in two tones, and what crosses its tiles. */
const BANDED = court('#ded9cc'), WALK = court('#bdb5a4'), SHADED = court('#aaa290'), BOARD = court('#978b7f'), PALE_BOARD = court('#a4988b'), ROSE = court('#d3a79d'), GLAZED = court('#a9c6bd');
const YELLOW = { paint: PAINT.yellow, width: .18 };

const at = place => { const { x, z } = hallAt(...place); return [x, z]; }, field = ring => ring.map(at);
/** Lays what `work` lays on one of the floors, so that people stand on it and not in it. */
const on = (s, name, work, { fold = true, sink = LEVEL.road } = {}) => s.shaped((x, z) => FLOORS[name].at(...hallOf(x, z)) - sink, work, { fold, layers: true });

/** What needs the hills of student-front.js. */
export function studentFront(s) { walk(s); terrace(s); stairs(s); yard(s); wingYard(s); }

/** How far the ground is dug out behind the glass of the shops: up to where the floors of the rooms hide it. */
const BEHIND = [[-11.7, 23.3], [-11.7, 20.2], [-11.7, 16.7], [-11.9, 11.6], [-17.6, 6.1], [-24.6, 2.9], [-30.2, 1.6], [-35.35, 1.1]];
/** The edge of the terrace above the walk: outside it the sun reaches the floor. */
const DRIP = [[-14.65, 25.75], [-14.65, 25.4], [-14.4, 18.5], [-19, 9.85], [-28.05, 5.6], [-35.35, 4.8]];

function walk(s) {
  const { high, low } = CURVE, back = high.map((_, i) => { const a = BEHIND[Math.floor(i / 2)], b = BEHIND[Math.ceil(i / 2)]; return [mix(a[0], b[0], .5), mix(a[1], b[1], .5)]; });
  for (let i = 1; i < high.length; i++) s.hole(field([high[i - 1], high[i], back[i], back[i - 1]]));
  for (const ring of [
    [[-15.6, 23.3], [-11.7, 23.3], [-11.7, 25.75], [-15.6, 25.75]], [[-15.6, 23.45], [-15.6, 25.75], [-18.3, 25.75], [-18.3, 27.4], [-19.5, 26.8], [-20.1, 25.4], [-19.6, 24], [-18.3, 23.45]],
    [[-18.3, 25.75], [-18.3, 29.2], [-9.4, 29.1], [-9.4, 25.75]], [[-9.4, 25.75], [-9.4, 29.1], [-5.5, 25.8]],
    // The way before the rooms: beyond its wall the hills already rise to the square.
    [[-13.2, 12.3], [-13.2, 6.6], [27.9, 6.6], [27.9, 12.3]]
  ]) s.hole(field(ring));
  // The band at the edge of the square, with yellow strips near the ramp.
  s.area(BANDED, field([...BAND, ...[...high].reverse()]), LEVEL.paving);
  for (const line of [beside(high.slice(0, 5), .55), beside(high.slice(0, 5), 1.45), beside(BAND.slice(0, 4), .6)]) s.line(field(line), YELLOW);
  on(s, 'sunk', () => {
    s.area(SHADED, field([[-15.6, 25.75], [-15.6, 23.3], ...low, ...[...back].reverse(), [-11.7, 25.75]]));
    s.area(WALK, field([[-15.6, 25.75], [-15.6, 23.3], ...low, ...[...DRIP].reverse()]), LEVEL.lot);
    // It lies a finger higher than the floors of the rooms and reaches over their edges, so that nobody looks through under it.
    s.area(SHADED, field([[-12.3, 13.9], [-13.3, 11.8], [-17.7, 6.1], [-17.7, 5.4], [-15.2, 6], [9, 6], [9, 4], [28.6, 4], [28.6, 11.6], [-12.3, 11.6]]));
    s.line(field(beside(low.slice(2, 9), -.55)), YELLOW);
  }, { sink: LEVEL.road - .005 });
  for (const name of ['outer', 'turn', 'inner', 'bend']) on(s, name, () => s.area(PAINT.slab, field(FLOORS[name].ring)), { fold: false });
}

/** Where the boards along the parapet end and the tiles before the house begin, and the parapet beyond them; both from the stair in the south-west. */
const SEAM = [[-35.35, 2.4], [-27.2, 3.3], [-16.9, 7.9], [-10.3, 16.7], [-7.3, 21.8], [-.86, 22]], RAIL = [...EDGE.slice(3, 7).reverse(), [EDGE[2][0] + .3, EDGE[2][1]], ...EDGE.slice(0, 2).reverse()];
const BOARDS = .31;

function terrace(s) {
  const { head } = STAIR, back = SIDE_STAIR.back;
  on(s, 'terrace', () => {
    s.area(PAINT.tiles, field([spiralAt(head, .4), spiralAt(head, 8.25), ...[...SEAM].reverse(), [-35.35, back], [-29.6, back], [-29.6, -1.5], [-14.5, -1.5], [-14.5, 1], [31, 1], [31, 12.35], [16.05, 12.35], spiralAt(-12.6, .4)]));
    s.area(BOARD, field([...SEAM, ...[...RAIL].reverse()]));
    for (let u = SEAM[0][0] + BOARDS / 2; u < -1.6; u += BOARDS * 2) {
      const ends = [u, u + BOARDS], low = ends.map(x => between(SEAM, x)), high = ends.map(x => between(RAIL, x));
      if (Math.min(high[0] - low[0], high[1] - low[1]) > .2) s.area(PALE_BOARD, field([[ends[0], low[0]], [ends[0], high[0]], [ends[1], high[1]], [ends[1], low[1]]]), LEVEL.lot);
    }
    // Bands cross the tiles from the piers of the house to the boards.
    const [, [cx]] = [null, CORNER[0]], out = [-.69, .724];
    const ways = [[[cx - 1.1, 13.2], [cx - 1.1, 21.85]], ...PIERS.map(([x, z], i) => [[x, z], [x + out[0] * (5.2 - i * .5), z + out[1] * (5.2 - i * .5)]])];
    for (const way of ways) { s.strip(ROSE, field(way), -.36, .36, LEVEL.lot); s.strip(GLAZED, field(way), -.18, .18, LEVEL.paving); }
    s.line(field([spiralAt(head - .5, 7.6), spiralAt(head - .5, .9)]), YELLOW);
  });
  on(s, 'platform', () => s.area(PAINT.tiles, field(FLOORS.platform.ring))); for (const name of ['gate', 'sill']) on(s, name, () => s.area(PAINT.tiles, field(FLOORS[name].ring)), { fold: false });
}

/** The court at the foot of the stairs, and the way under the wing that falls to the doors of the rooms. */
function stairs(s) {
  const across = (from, [t0, t1]) => field([spiralAt(from, t0), spiralAt(from, t1)]), { low, rest } = STAIR;
  on(s, 'court', () => { s.area(PAINT.cobble, field(FLOORS.court.ring)); for (const from of [rest + .25, low - .25]) s.line(across(from, [.7, 6.4]), YELLOW); }, { fold: false });
  // The passage lies as high as the hills do: today's paving must not come through.
  s.clear(field(FLOORS.passage.ring), [PAINT.quarter, PAINT.wild]); on(s, 'passage', () => s.area(PAINT.concrete, field(FLOORS.passage.ring)));
  s.line(field(courtLine(COURT_STEPS.many * COURT_STEPS.run + .55)), YELLOW);
}

/**
 * Behind the house. The floor of that way goes on to the yard and along the wall to the back door; the yard is asphalt up
 * to the high wall of C호관 and climbs beside its corner to the lane. Two of the three cars of the photograph stand there.
 * Along the lane the bank behind the rooms lies under leaves.
 */
function yard(s) {
  s.area(PAINT.concrete, field([[28, 15.6], [38.4, 15.6], [38.4, 1.4], [41.7, 1.4], [41.7, -4.9], [30.7, -4.9], [30.7, -23.4], [29.3, -25.1], [.6, -25.1], [.6, -22.4], [28, -22.4]]), LEVEL.paving);
  s.area(PAINT.lot, field(BEHIND_WING), LEVEL.lot); s.area(PAINT.lane, field([[29.6, -25], [30.6, -33.6], [23.3, -33.2], [23.3, -25]]), LEVEL.lot);
  s.area(PAINT.leaves, field([[-28.3, -28.4], [-28.3, -29.9], [23.3, -33.3], [23.3, -28.9], [-19.8, -28.9], [-20.6, -28.4]]), LEVEL.paving);
  const wall = along(at([29.3, -24.2]), at([44.4, -6.5]));
  for (const out of [.35, 1.75]) s.park([wall.at(6.2, -out), wall.at(6.2, -out - 1.1), wall.at(8.6, -out - 1.1), wall.at(8.6, -out)], 1);
}

/** Asphalt round the wing: before the turquoise wall up to the lane and the court of 하이테크센터, in the corner between the court, the stair and the gallery, and behind it, with the way that leads there past its north-eastern end. */
const BEFORE_WING = [[37.4, 32.6], [37.4, 39.3], [41, 41.1], [45.9, 42.6], [51, 44.2], [55.3, 45.25], [57.9, 46.8], [64, 48.6], [71.8, 48], [75.4, 47.9], [75.4, 43.4], [80.1, 43.5], [80.1, 38.6], [75.6, 38.4], [75.6, 38], [72.7, 37.7], [48.4, 37.7], [48.4, 36.6], [45.5, 36.6], [45.5, 32.6]];
const CORNER_YARD = [[37.4, 32.6], [45.5, 32.6], [44.9, 29.8], [48.5, 24.3], [38.3, 12.3], [38.3, 28.9], [37.4, 29.6]];
const BEHIND_WING = [[30.5, -4.7], [41.5, -4.7], [41.5, -1.6], [66.1, -1.8], [66.1, 19.4], [72.5, 19.4], [72.8, 26], [66.8, 26], [67, 37.7], [72.7, 37.7], [75.6, 38], [76.9, -.6], [76.2, -4], [75.9, -6.9], [65.8, -7.4], [44.6, -6.9], [30.5, -23.4]];
/** Where the open map has lawns that the asphalt replaces. */
export const wingGround = () => [BEFORE_WING, CORNER_YARD, BEHIND_WING].map(field);
/** The grating of a drain; and the walk of the game along the pond, which crosses the yard: slabs with borders and joints. */
const DRAIN = { kind: KIND.marking, paint: '#6f7072' }, SLAB_WALK = [{ kind: KIND.plaza, paint: '#cac3b7' }, { kind: KIND.marking, paint: '#b59c87' }, { kind: KIND.marking, paint: '#b0aba2' }];

function wingYard(s) {
  s.clear(field(BEFORE_WING), SLAB_WALK); s.area(PAINT.road, field(BEFORE_WING), LEVEL.lot); s.area(PAINT.lot, field(CORNER_YARD), LEVEL.lot);
  // Pale concrete behind the turquoise wall and beside the foot of the gallery; a drain runs along the stair to the corner of the court.
  for (const ring of [[[48.5, 36.95], [48.5, 37.8], [67, 37.8], [67, 36], [48.9, 36], [48.9, 36.95]], [[41.5, 30.7], [41.5, 32.6], [45.4, 32.6], [44.8, 29.9]]]) s.area(PAINT.concrete, field(ring), LEVEL.paving);
  s.line(field([[37.45, 36.9], [37.45, 32.5], [35.8, 31.9]]), { paint: DRAIN, width: .1 });
  s.line(field(FIELD), { width: .09 });
  const { from, long, zs: [near, far] } = LINE_OF_CARS;
  for (const x of from) { s.line(field([[x, near + .5], [x, near - .1], [x + long, near - .1], [x + long, near + .5]]), { width: .09 }); s.park(field([[x, near], [x, far], [x + long, far], [x + long, near]]), 1); }
}
