import { KIND } from './ground-kinds.js';
import { engravedStrokes } from './lettering.js';
import { LEVEL, PAINT, along } from './road-tools.js';
import { BED, BRICK_TO, COURT_BED, COURT_RING, DARK_TO, DECK, DRIVE, FLOOR, LOWER_PATH, ROUND_BED, TECH_LANE, TECH_LANE_WIDTH, techAt, techRing, wingFront } from './tech-square.js';

// The ground before 하이테크센터: the square of large slabs, its drive, the bank below it and
// the court with the signs of a runway, read from an aerial photograph (tech-square.js). The
// emblem on the court, a banner and some lettering on the drive that cannot be read are left out.

const at = (u, v) => { const { x, z } = techAt(u, v); return [x, z]; }, box = ([u0, u1], [v0, v1]) => techRing([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
/** The paving, the borders and the joints of the walk that the game leads across the bank. */
const WALK = [{ kind: KIND.plaza, paint: '#d7cebd' }, { kind: KIND.marking, paint: '#b59c87' }, { kind: KIND.marking, paint: '#b0aba2' }];

/** The lane from the drive down to the walk along 인경호, with a white line on either side. */
export function techLane(s) {
  const half = TECH_LANE_WIDTH / 2, line = along(...TECH_LANE.slice(0, 2)), end = [[146.65, 46.5], [147, 49], [146.64, 53]], east = line.at(line.length + 2.9, -half);
  const ring = [line.at(0, half), line.at(0, -half), east, ...end];
  s.clear(ring, WALK); s.area(PAINT.road, ring);
  s.line([line.at(2.2, half - .16), line.at(22.8, half - .16)], { width: .1 }); s.line([line.at(2.2, .16 - half), line.at(line.length + 2.6, .16 - half)], { width: .1 });
}

/** The floor of the square above the hills. */
function slabs(s) {
  const lay = (paint, points, y = LEVEL.paving) => s.area(paint, techRing(points), y), joint = (a, b) => s.line([a, b], { paint: PAINT.seam, width: .09, y: LEVEL.bed });
  const strip = -12.9, wall = .4, west = [[strip, -15.3], [-6.3, -15.3], [-1.4, -12.4], [wall, -11.64]];
  /** The western edge at a depth, and how far the slabs reach at a place along it. */
  const edge = v => { const k = Math.max(1, west.findIndex(([b]) => b >= v)), [[a, u0], [b, u1]] = [west[k - 1], west[k]]; return u0 + (u1 - u0) * (v - a) / (b - a); };
  const reach = u => { const k = west.findIndex(([, end]) => end > u); if (k < 0) return wall; const [[a, u0], [b, u1]] = [west[k - 1], west[k]]; return a + (b - a) * (u - u0) / (u1 - u0); };
  lay(PAINT.flagstone, [...west.map(([v, u]) => [u, v]), [0, wall], [0, strip]]);
  for (const v of [-10.75, -8.6, -6.45, -4.3, -2.15, 0]) joint(at(edge(v), v), at(0, v));
  for (const u of [-.6, -2.7, -4.77, -6.84, -8.9, -10.97, -13.04]) joint(at(u, strip), at(u, reach(u)));
  // Tan strips along the wall and the wing, and a lawn before the rest of the wing.
  lay(PAINT.ochre, [[-11.64, wall], [-10.5, 3], [3.4, 3], [4.4, 2.2], [4.4, .475], [0, 0], [0, wall]]);
  lay(PAINT.ochre, [[-10.4, strip], [0, strip], [0, wingFront(0)], [-10.4, wingFront(-10.4)]]);
  lay(PAINT.lawn, [[-15.3, strip], [-10.4, strip], [-10.4, wingFront(-10.4)], [-15.3, wingFront(-15.3)]]);
  s.line([at(-15.3, strip), at(0, strip)], { paint: PAINT.kerb, width: .14, y: LEVEL.fill }); s.line([at(-10.4, strip), at(-10.4, wingFront(-10.4))], { paint: PAINT.kerb, width: .14, y: LEVEL.fill });
  // The landing before the door, two flat steps, with a strip one can feel with a stick.
  for (const [u, end] of [[-2.1, .3], [-2.6, 0]]) s.line([at(0, -4.8 - end), at(u, -4.8 - end), at(u, -10.1 + end), at(0, -10.1 + end)], { paint: PAINT.kerb, width: .12, y: LEVEL.line });
  s.line([at(-1.7, -9.7), at(-1.7, -8.4), at(-1.25, -8.4)], { paint: PAINT.yellow, width: .17, y: LEVEL.fill });
}

/** The square with its drive, the bank, and the court at the foot of the wall. */
export function techSquare(s) {
  const brown = { paint: PAINT.amber, strokes: engravedStrokes, size: .5, high: 1.1, gap: .13, width: .13 };
  s.clear(techRing(DECK), [PAINT.quarter, PAINT.wild]);
  s.raised(() => FLOOR, () => slabs(s));

  // The drive ends at the entrance of the wing; the lawn before the glass has a kerb.
  const drive = techRing([...DRIVE, [-29.4, -12.2], [-29.4, wingFront(-29.4)], [-23.6, wingFront(-23.6)], [-23.6, -12.45]]);
  s.clear(drive, WALK); s.area(PAINT.road, drive);
  s.area(PAINT.lawn, techRing([[-23.4, -12.45], [-15.3, -12.9], [-15.3, wingFront(-15.3)], [-23.4, wingFront(-23.4)]]), LEVEL.paving);
  s.line([at(-23.4, wingFront(-23.4)), at(-23.4, -12.45), at(-15.3, -12.9)], { paint: PAINT.kerb, width: .16, y: LEVEL.bed });
  for (const u of [-16.2, -17.45]) s.outline(box([u - .47, u + .47], [-8.95, -8]), { paint: PAINT.yellow, width: .1 });
  for (let k = 0; k < 5; k++) s.line([at(-24.75, -9.15 - k * .52), at(-24.05, -9.4 - k * .52)], { paint: PAINT.yellow, width: .2 });
  s.bed(techRing(BED), PAINT.leaves, .18);

  // Grass on the bank, leaves under the trees at its foot, and a narrow way across the walk of the game down to the lane.
  const [[west, north], [east], [, south], [far]] = COURT_RING, { left, right } = LOWER_PATH, foot = [[-26.3, 2.4], [-22.6, 1.6], [-20.4, 3.1], [-15.2, 2.2], [-12.6, 2.7], [-10.5, 3]];
  s.area(PAINT.wild, techRing([[-26.9, -8.7], [-24.2, -8.6], [-21, -7.2], [-18.7, -6.05], [-18.1, -2.9], [-12.6, -1.5], ...[...foot].reverse()]), .028);
  s.area(PAINT.litter, techRing([...foot, ...left.slice(0, 3), [east, 7.1], [east, north], [west, north], [far, BRICK_TO], [far, south], [-26, south]]), .028);
  for (const way of [[[-18.3, -3.4], [-20.25, -3]], [[-22.7, -2.2], [-23.8, -1.7], [-26.3, -2.4]]]) s.strip(PAINT.cobble, techRing(way), -.55, .55, LEVEL.paving);

  // Two strips of brick with the dark runway between them, which is wider at its western end.
  s.clear(techRing(COURT_RING), [...WALK, PAINT.wild]);
  s.area(PAINT.brick, techRing([[west, north], [east, north], [east, BRICK_TO], [far, BRICK_TO]]), LEVEL.lot);
  s.area(PAINT.maroon, techRing([[far, BRICK_TO], [east, BRICK_TO], [east, DARK_TO], [-20.75, DARK_TO], [-20.75, 12], [far, 12]]), LEVEL.lot);
  s.area(PAINT.brick, techRing([[-20.8, DARK_TO - .1], [east, DARK_TO - .1], [east, south + .1], [far, south + .1], [far, 11.9], [-20.8, 11.9]]), .033);
  s.line([at(far, BRICK_TO), at(east, BRICK_TO)], { width: .09 }); s.dashes(at(far + .5, BRICK_TO + .4), at(east - .2, BRICK_TO + .4), { dash: .55, gap: .6, width: .08 });
  s.word('16R', at(-20.9, 8.75), at(0, 8.75), brown); s.word('ICN', at(-14.3, 8.8), at(0, 8.8), brown); s.word('34L', at(-5.6, 8.8), at(-20, 8.8), brown);
  for (const [u, v] of [[-9.6, 8.8], [-22.2, 10.9]]) plane(s, u, v);
  s.bed(techRing(COURT_BED), PAINT.soil, .2);
  s.area(PAINT.kerb, Array.from({ length: 16 }, (_, k) => at(ROUND_BED.u + Math.cos(k * Math.PI / 8) * (ROUND_BED.radius + .16), ROUND_BED.v + Math.sin(k * Math.PI / 8) * (ROUND_BED.radius + .16))), LEVEL.bed);

  // The path from the lower doors, with steps to the end of the court.
  s.area(PAINT.ochre, techRing([...left, ...[...right].reverse()]), LEVEL.paving);
  s.line(techRing(right), { paint: PAINT.kerb, width: .16, y: LEVEL.bed }); s.line(techRing(left), { paint: PAINT.kerb, width: .12, y: LEVEL.bed });
  s.steps(at(-.5, 7.3), at(east, 7.9), 1.5, { step: .5 });
  s.area(PAINT.litter, techRing([...right, [2.4, 13.6], [5, 10.4], [6.6, 7.2], [7.4, 3.4], [6.4, .9], [4.6, .7]]), .028);
}

/** The outline of an aeroplane that heads east. */
function plane(s, u, v) {
  const half = [[1.15, 0], [.85, .12], [.3, .13], [-.35, .95], [-.6, .95], [-.25, .13], [-.8, .1], [-1.05, .4], [-1.22, .4], [-1.05, 0]];
  s.area(PAINT.amber, techRing([...half, ...half.slice(1, -1).reverse().map(([a, b]) => [a, -b])].map(([a, b]) => [u + a, v + b])), LEVEL.line);
}
