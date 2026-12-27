import { KIND } from './ground-kinds.js';
import { RIM } from './north-stand.js';
import { LEVEL, PAINT } from './road-tools.js';
import { inStadium, SPORT } from './sports-ground.js';
import { smallPitch } from './sports-plan.js';
import { COVERED, FLIGHTS, lotEdge, RAMP, ROCKS, seatHeight, slopeFoot, STEPS_END, WEST_CAGE, WEST_STEPS } from './stadium-west.js';

// The ground west of the stadium: the caged pitch, the stone steps on both sides of the
// covered stand with the rows of its seats, the pavement behind them (places and
// heights: stadium-west.js), and 비룡주차장 with its ramp up to the avenue.

const stone = paint => Object.freeze({ kind: KIND.court, paint });
/** Warm stone of the steps, paler stone of the seats, and the soil between the rocks. */
const WARM = stone('#cbbfa4'), SEAT = ['#cdc7b8', '#c7c0b0'].map(stone), RUBBLE = Object.freeze({ kind: KIND.soil, paint: '#b39d78' });
const field = places => places.map(([u, v]) => inStadium(u, v)), box = ([a, b], [c, d]) => field([[a, c], [b, c], [b, d], [a, d]]);
/** Lays what `work` lays at one height above the floor of the stadium. */
const level = (s, height, work) => s.shaped(() => height, work);

/** Everything between the track and the asphalt, which needs the hills. */
export function stadiumWest(s) {
  // The pitch is as low as the stadium, so today's ground gives way above it.
  const { us, vs } = WEST_CAGE;
  s.hole(box(us, [vs[0] - .05, vs[1]]));
  s.shaped(() => -.034, () => { s.area(SPORT.cage, box(us, [vs[0] - .05, vs[1]])); smallPitch(s, inStadium, us, [vs[0], vs[1]], 2.3); }, { layers: true });

  // Six steps; the last one is the pavement.
  const { foot, run, many, parts } = WEST_STEPS, last = parts.length - 1;
  parts.forEach(([from, to], n) => {
    s.hole(box([from, to], [foot, STEPS_END]));
    for (let k = 0; k < many - 1; k++) {
      const [near, far] = [foot + run * k, foot + run * (k + 1)];
      level(s, RIM * (k + 1) / many, () => s.area(WARM, field([[from, near], [n < last ? to : slopeFoot(near), near], [n < last ? to : slopeFoot(far), far], [from, far]]), 0));
    }
  });
  // In the north they end where the slope towards the avenue begins.
  const [, north] = parts[last], turn = 46.94;
  s.hole(field([[north, foot], [slopeFoot(foot), foot], [slopeFoot(turn), turn], [north, turn]])); s.hole(box([north, slopeFoot(turn)], [turn, STEPS_END]));

  // The pavement: beige, from the steps to the asphalt and up to the drive. From far away the ground below it shows above the steps, so that has its colour too.
  const { us: [a, b], front, seats, rear, wall, rows } = COVERED, edge = u => [u, lotEdge(u)];
  for (const part of [[[us[1], STEPS_END], [a, STEPS_END], edge(a), edge(us[1])], [[b, STEPS_END], [north, STEPS_END], edge(north), edge(b)], [[north, STEPS_END], [slopeFoot(turn) + .34, STEPS_END], [84.62, 48.81], [84.77, 49.13], edge(north)]]) {
    s.area(PAINT.sandstone, field(part)); s.repaint(field(part), PAINT.wild, PAINT.sandstone);
  }

  // The covered stand: podium, rows of seats, the walk along the rear wall; behind it the pavement goes on.
  const { feet, landing, out, treads } = FLIGHTS;
  s.hole(box([a, b], [front, wall[1]])); s.hole(box(feet, [out, front]));
  s.area(PAINT.sandstone, field([[a, wall[1]], [b, wall[1]], edge(b), edge(a)]));
  level(s, seatHeight(0), () => { s.area(PAINT.concrete, box([a, b], [front, seats]), 0); s.area(PAINT.concrete, box(landing, [out, front]), 0); });
  for (let k = 1; k <= rows; k++) {
    const near = seats + (rear - seats) * (k - 1) / rows, far = k === rows ? wall[1] : seats + (rear - seats) * k / rows;
    level(s, seatHeight(k), () => { for (let u = a, n = 0; u < b - 1e-6; n++) { const end = b - u < 3 ? b : u + 2.15; s.area(SEAT[(n + k) % 2], box([u, end], [near, far]), 0); u = end; } });
  }
  for (let k = 1; k <= treads; k++) {
    const part = n => (n / treads), at = (from, to, n) => from + (to - from) * part(n);
    level(s, COVERED.podium * k / (treads + 1), () => { s.area(PAINT.concrete, box([at(feet[0], landing[0], k - 1), at(feet[0], landing[0], k)], [out, front]), 0); s.area(PAINT.concrete, box([at(feet[1], landing[1], k), at(feet[1], landing[1], k - 1)], [out, front]), 0); });
  }
}

/** Double rows: the line between the bumpers, where they begin at the pavement and where they end. A way crosses all of them. */
const ROWS = [[72.8, 52.6, 93.6], [64.9, 52.8, 100.8], [56.9, 53, 101], [49.1, 53.2, 101], [40.8, 53.4, 97.6], [32.6, 56.6, 85.8]], WAY = [70.3, 73];
/** 비룡주차장: double rows from the pavement of the stadium to the far side, two single ones in the north before the rocks, coaches in the west. */
export function bigLot(s) {
  const at = inStadium, deep = 2.5, row = (u, from, to) => s.bays(at(u, from), at(u, to), { deep });      // its cars stand north of the line, the other way round south of it
  for (const [u, from, to] of ROWS) for (const [p, q] of [[from, WAY[0]], [WAY[1], to]]) { row(u, p, q); row(u, q, p); }
  row(80.2, 88, WAY[1]); row(80.2, WAY[0], 60); row(86, 84, 62); row(22.5, 56.6, 72.4);
  s.bays(at(43.5, 111.1), at(62.1, 111.1), { deep: 1.9, pitch: 6.2 });
  s.coach(field([[75.02, 99.25], [79.64, 95.58], [80.58, 96.75], [75.96, 100.42]]), 'red');

  // The corner before the rocks is asphalt too, and the ramp up to the avenue with yellow lines along its kerbs.
  s.area(PAINT.lot, field([[82.6, 61], [86.2, 61], [86.9, 71.8], [85.3, 66.9], [83.1, 63.4]]), LEVEL.lot);
  s.area(PAINT.road, field([...RAMP.right, ...[...RAMP.left].reverse()]), LEVEL.lot);
  for (const [line, by] of [[RAMP.left, .16], [RAMP.right, -.16]]) s.line(field(line.slice(1).map(([u, v]) => [u, v - by])), { paint: PAINT.yellow, width: .1 });
  // Soil under the rocks, brown grass between them and the avenue.
  s.area(RUBBLE, field([...ROCKS.low, ...[...ROCKS.high].reverse()])); s.area(RUBBLE, field([[82, 97.4], [83.9, 96.3], [87.2, 95.7], [87, 97.3], [84.4, 98.6]]));
  s.area(PAINT.litter, field([[87, 88], ...ROCKS.high.slice(2), [92.3, 57.8], [92.4, 89.4], [89.2, 90.4]]));
}
