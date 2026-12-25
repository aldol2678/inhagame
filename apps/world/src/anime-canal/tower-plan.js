import { ECHO_CENTER, ECHO_CENTER_RADIUS } from '../biryong/biryong-layout.js';
import { PLANE_WALK, PLANE_WALK_WIDTH } from './campus-ways.js';
import { LEVEL, PAINT, along, rounded } from './road-tools.js';
import { BAND, BEDS, BRICK_WALK, BRICK_WIDTH, LANDING, LEFT_EDGE, LOWER, north, OPEN_EDGE, PLANE_LANE, RIGHT_EDGE, RIMS, RING_WALK, RISE, SOUTH_PATH, squareLevel, towerAt, towerOf, towerRing, TREES, walkAt } from './tower-square.js';

// The ground around 비룡탑: the lane west of its square, the walk of red brick to the
// east, the road between the two rows of plane trees beyond it, and the square itself
// with its landing, its steps and the lower floor. Read off three aerial photographs
// that were laid flat on the plan (tower-square.js).

const at = (u, v) => { const { x, z } = towerAt(u, v); return [x, z]; }, mix = (a, b, t) => a + (b - a) * t;

/** The lane between the square and the lawn of 우남호. One drives north on it; whoever comes from the pond is told to turn back. */
export function ringLane(s) {
  const k = along([89.24, -29.38], [104.03, -1.22]), north = k.at(k.length), white = { size: .56, high: 1.1, gap: .12 };
  // Its mouth is wider than the lane of the game: the crossing goes right across it, in line with the pavement on both sides.
  s.area(PAINT.road, towerRing([[-10.4, -2.6], [-10.75, -4.3], [-11.5, -5.5], [-13.2, -6.2], [-13.75, -6.6], [-13.75, -8], [-5, -8], [-5, -7], [-6.1, -6.4], [-6.5, -5.4], [-6.9, -4.7], [-7.1, -3.6], [-6.95, -2.4]]));
  s.area(PAINT.soil, towerRing([[-6.45, -5.6], [-6.85, -4.7], [-7.05, -3.6], [-6.9, -2.4], [-6.75, 0], [-6.25, 8], [-5.6, 8], [-5.6, -5.6]]), .031);
  for (const { ring } of BEDS) s.area(PAINT.soil, towerRing(ring), .031);      // no asphalt goes on below the planters
  s.zebra([99.9, .4], [105.8, -3.2], 1.4, { step: .52, bar: .27 });
  for (const out of [-1.66, 1.66]) s.line([k.at(4, out), k.at(27.6, out)], { width: .1 });
  s.word('비룡/주차장', k.at(13.9, -.3), north, { ...white, high: .95 }); s.arrow(k.at(15.7, .8), k.at(17.7, .8), { bend: -1 });
  s.limit(20, k.at(21.7), north, { radius: .8 }); s.word('교내서행', k.at(23.5), north, white);
  s.arrow(k.at(27.3), k.at(24.8), { crossed: true }); s.word('진입금지', k.at(28.4), k.at(0), white);
  // On the road along 인경호, before the square.
  s.word('일방통행', at(.8, -9.2), at(6, -9.65), { size: .36, high: 1.25, gap: .07, width: .065 });
}

/** Red brick with a pale stone at every second step, from the second crossing straight to the lane south of the square. */
export function brickWalk(s) {
  const line = towerRing(BRICK_WALK), half = BRICK_WIDTH / 2, f = along(...line);
  // Fallen leaves lie on both sides, under the trees between the walk and the lane.
  s.area(PAINT.litter, towerRing([[-6.25, 7.8], [-5.45, 7.4], [-4.9, 8.5], [-4.2, 9.7], [-3.95, 11.2], [-3.3, 11.85], [2.1, 11.85], [2.75, 11.2], [3.05, 9.75], [3.85, 8], [4.75, 6.3], [5.4, 5.3], [5.9, 5], [5.9, 22], [-4.7, 22.4], [-5.7, 15.5]]), .031);
  s.strip(PAINT.brick, line, -half, half, LEVEL.paving);
  const stone = f => s.area(PAINT.kerb, [f(0, -.24), f(.42, -.24), f(.42, .24), f(0, .24)], LEVEL.bed);
  for (let u = 2.42; u < f.length - .5; u += .87) stone((a, out) => f.at(u + a, out));
  s.zebra([118.5, -6.4], [116.7, -9.1], 1.5, { step: .54 });
  // The lane that comes from 본관, and the corner of the pavement on its other side.
  s.area(PAINT.road, towerRing([[3.6, 22.1], [8.6, 21.7], [10.3, 21.9], [10.3, 24.1], [9.9, 26.8], [8.6, 26], [8.3, 25.5], [3.6, 25.5]]), .0335);
  s.zebra(at(9.3, 21.75), at(9.35, 24.15), 1.75, { step: .48, bar: .25 }); s.arrow(at(4.6, 23.2), at(7.1, 23.2), { crossed: true });
  for (const u of [1.2, 4.3]) s.park(towerRing([[u, 25.45], [u + 3, 25.45], [u + 3, 24.3], [u, 24.3]]));
  s.area(PAINT.brick, towerRing([[8.2, 24.6], [8.9, 24.2], [9.5, 24.3], [9.8, 24.8], [9.8, 26.6], [9.2, 27], [8.6, 26]]), LEVEL.paving);
  for (const v of [24.8, 25.7]) stone((a, out) => at(9.2 + out, v + a));
}

/** The road between the two rows of plane trees, from the one along 인경호 to the lane south of the square. In its southern part cars stand on one side. */
export function planeLane(s) {
  const { near, far, cars } = PLANE_LANE, west = v => at(walkAt(v) + near, v), east = v => at(walkAt(v) + far, v);
  const walk = along(...PLANE_WALK.slice(1, 3)), side = -PLANE_WALK_WIDTH / 2 - .16, south = 46.6, first = south + 9;
  // The road along the pond has a straight kerb here, and leaves lie behind it.
  s.area(PAINT.litter, towerRing([[6.9, -7.95], [17.77, -8.31], [17.2, -6.5], [9, -7.2]]), .0315);
  s.area(PAINT.road, towerRing([[6.9, -8.7], [6.9, -7.95], [17.77, -8.31], [15.96, -8.97], [14.5, -9.6], [9, -9.6]]), .0325);
  s.area(PAINT.road, [at(6.95, -8.3), at(7.3, -7.5), west(-6.4), west(20.4), at(9.7, 21.2), at(8.6, 21.75), at(8.6, 22.4), walk.at(south - .6, side), walk.at(first, side), at(12.75, cars - .9), east(cars - 2.2), east(-6.4), at(10.95, -7.4), at(12, -8.4)], LEVEL.lot);
  s.bays(walk.at(first, side), walk.at(south, side), { deep: 1.15, pitch: 3, front: true });
}

/** The square above the hills: small stones around the pillar, large slabs on the steps and the lower floor. */
export function towerSquare(s) {
  const [u0, u1] = BAND.us, { out } = BAND, edge = { paint: PAINT.kerb, width: .12, y: LEVEL.bed };
  s.area(PAINT.brick, towerRing([[u0, out], [u1, out], [u1, north(u1) + .1], [u0, north(u0) + .1]]), LEVEL.paving);
  s.area(PAINT.brick, towerRing([[u0, out], [u0, -6.5], [-5.6, -6.3], [-6.15, -6.15], [-6.2, -6.75], [-5.9, -7.3], [-5.2, -7.72]]), LEVEL.paving);
  s.line([at(-5.2, out + .08), at(u1, out + .06)], edge); s.line([at(u0, north(u0) - .02), at(u1, north(u1) - .02)], edge);

  // In the north the landing bends down to the road.
  const CELLS = 5, rows = [0, .17, .34, .5, .67, .84, 1], right = [5.12, 5.07, 5.02, 4.75, 4.6];
  s.raised(([x, z]) => squareLevel(...towerOf(x, z)), () => {
    for (let i = 1; i < rows.length; i++) for (let k = 0; k < CELLS; k++) {
      const from = i > 3 ? u0 : -5.85, cut = (row, n) => { const u = mix(from, i > 4 ? u1 : right[row], n / CELLS); return at(u, mix(-5.4, north(u), rows[row])); };
      s.area(PAINT.setts, [cut(i - 1, k), cut(i - 1, k + 1), cut(i, k + 1), cut(i, k)], LEVEL.paving);
    }
  });
  s.raised(() => LANDING, () => s.area(PAINT.setts, towerRing([...RIMS[0], ...RIGHT_EDGE.slice(1), ...LEFT_EDGE]), LEVEL.paving));
  RIMS.forEach((rim, n) => s.raised(() => LANDING - RISE * (n + 1), () => {
    s.area(PAINT.flags, towerRing([...rim, ...[...RIMS[n + 1] ?? OPEN_EDGE].reverse()]), LEVEL.paving);
  }));
  // A dark round stone with a pale edge marks the place in the ring of 울림돌 where one hears the echo.
  const round = radius => Array.from({ length: 20 }, (_, k) => [ECHO_CENTER.x + Math.cos(k * Math.PI / 10) * radius, ECHO_CENTER.z + Math.sin(k * Math.PI / 10) * radius]);
  s.raised(() => LOWER, () => { s.area(PAINT.kerb, round(ECHO_CENTER_RADIUS + .07), LEVEL.bed); s.area(PAINT.pebbles, round(ECHO_CENTER_RADIUS), LEVEL.line); });
  for (const { u, v, radius } of TREES) {
    // One of the two stands on the very edge of the landing: half of its hole lies in the band of brick.
    const hole = side => Array.from({ length: 10 }, (_, k) => { const a = u + Math.cos(k * Math.PI / 5) * radius, b = v + Math.sin(k * Math.PI / 5) * radius; return at(a, side > 0 ? Math.max(b, north(a)) : Math.min(b, north(a))); });
    s.raised(() => squareLevel(u, v), () => s.area(PAINT.leaves, hole(1), LEVEL.bed));
    if (v - radius < north(u)) s.area(PAINT.leaves, hole(-1), LEVEL.bed);
  }

  // Narrow ways: on to the south, and the game's own one to the ring.
  s.strip(PAINT.cobble, towerRing(SOUTH_PATH), -.6, .6, LEVEL.paving);
  for (const line of RING_WALK) s.strip(PAINT.cobble, towerRing(line), -.65, .65, LEVEL.lot);
}

/** Without the hills today's tower stands on its round platform, and the ground is paved around it. */
export function towerPlaza(s) {
  s.area(PAINT.cobble, rounded([[102.7, -9.5], [113.3, -9.8], [109.8, -17], [107.5, -21.6], [104.9, -27.2], [102.7, -26.3], [103.6, -21.8], [100.3, -17.4]], .5), LEVEL.paving);
}
