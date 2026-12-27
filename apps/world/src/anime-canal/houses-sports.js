import { SPORTS_COLLIDERS, SPORTS_SIDE_ENTRIES } from '../stadium-stands-layout.js';
import { block, Shell } from './building-shapes.js';
import { westSide } from './house-stand.js';
import { WHITE } from './house-kit.js';
import { FRAMES } from './plane-avenue.js';
import { avenueHeight, CAGE, CHEEK, climbHeight, CLIMB, footHeight, HEDGES, isOldStand, LOW_STEPS, PAVED_TO, pavedHeight, RIM, rowHeight, SLOPE_TOP, SOUTH_END, STAND, standAt, standSurface } from './north-stand.js';
import { BALL_NETS, CAGES, COURTS, FENCES, FLOOR, HARD_COURTS, HOUSES, inCourts, inStadium, LAWN_COURTS, PITCH, SHELTERS, side, SMALL, STAND as COVERED, TENNIS_HALF, TERRACES, TERRACE_ACROSS } from './sports-ground.js';
import { bar, DARK, fence, floodlight, goal, lamp, panel, ridge, stake, STONE, WIRE } from './sports-kit.js';
import { isOldWest, WEST_CAGE, WEST_FENCES, westSurface } from './stadium-west.js';
import { bicycle } from './street-things.js';

// What stands on the sports grounds: goals, hoops, nets, fences, lamps, the stand north
// of the courts, the arched roofs in the pine wood and the container house of the tennis
// lawn. The covered stand and the steps in the west are house-stand.js.

const SEAT = '#4a86cf', TEAL = '#55b5ad', HOOP = '#e2703f';
const at3 = ([x, z], y) => [x, y, z];

/** Everything that stands on the sunken floor. Heights count from there. With `hills` the two masts before the northern stand belong to it, and the western side is house-stand.js. */
function stadium(s, hills) {
  const { from, to, middle, goal: half } = PITCH;
  goal(s, side(inStadium(from, middle - half), inStadium(from, middle + half)), 1.24, 1, .05, .37);
  goal(s, side(inStadium(to, middle + half), inStadium(to, middle - half)), 1.24, 1, .05, .37);
  // A net on posts behind either goal keeps the balls back, and small pitches lie behind both.
  for (const [p, q] of BALL_NETS) {
    const net = side(p, q);
    for (let k = 0; k <= 6; k++) stake(s, net, net.length * k / 6, 0, [0, 1.95], .045, DARK);
    for (const y of [.12, .55, 1, 1.45, 1.9]) bar(s, at3(p, y), at3(q, y), y > 1.8 ? .022 : .013, WIRE);
  }
  for (const { us: [a, b], vs: [c, d] } of SMALL) for (const [v, way] of [[c, -1], [d, 1]]) { const m = (a + b) / 2; goal(s, side(inStadium(m + .8 * way, v), inStadium(m - .8 * way, v)), .8, .55, .035, .4); }

  // Hoops behind the end lines of the four courts, lamps beside them.
  COURTS.middles.forEach(a => {
    for (const [end, way] of [[COURTS.from, 1], [COURTS.to, -1]]) {
      const w = side(inCourts(a - .5, end), inCourts(a + .5, end)), v = d => (end + way * d - end), place = (u, d, y) => at3(inCourts(a + u, end + way * d), y);
      s.box(w, [.2, .8], [Math.min(v(-1.05), v(-.35)), Math.max(v(-1.05), v(-.35))], [0, .16], { color: '#d7dcdd' });
      for (const u of [-.09, .09]) { bar(s, place(u, -.75, .1), place(u, -.62, 1.55), .045, WHITE); bar(s, place(u, -.62, 1.52), place(u, .55, 1.72), .032, WHITE); }
      bar(s, place(0, -.7, .8), place(0, .1, 1.62), .028, WHITE);
      const y0 = 1.46, y1 = 2;
      for (const back of [1, -1]) s.face([place(-.45, .6, y0), place(.45, .6, y0), place(.45, .6, y1), place(-.45, .6, y1)], [w.out.x * way * back, 0, w.out.z * way * back], { color: back > 0 ? '#fbfbf8' : '#dfe4e4' });
      const mark = [[-.15, 1.56], [.15, 1.56], [.15, 1.8], [-.15, 1.8], [-.15, 1.56]];
      for (let k = 1; k < 5; k++) bar(s, place(mark[k - 1][0], .615, mark[k - 1][1]), place(mark[k][0], .615, mark[k][1]), .014, HOOP);
      for (let k = 0; k < 7; k++) { const p = t => place(Math.cos(t * 2 * Math.PI / 7) * .13, .8 + Math.sin(t * 2 * Math.PI / 7) * .13, 1.53); bar(s, p(k), p(k + 1), .016, HOOP); }
    }
  });
  const north = side(inCourts(0, 0), inCourts(10, 0));
  for (const [u, v] of [[74.2, 30], [74.7, 11.1], ...hills ? [] : [[91.4, 30.5], [91.8, 11.5]]]) { const p = inStadium(u, v), w = side(p, [p[0] + north.along.x, p[1] + north.along.z]); lamp(s, w, 0, 0, 3.65); }
  // A tall mast at the foot of the steps lights the pitch.
  floodlight(s, side(inStadium(71.2, 44.3), inStadium(72.2, 44.3)), 9.3, .16);

  if (hills) return;
  // Stone terraces along the west side, and a covered stand in its niche.
  const west = side(inStadium(0, 0), inStadium(1, 0)), rows = 3, [t0, t1] = TERRACE_ACROSS;
  for (const [a, b] of TERRACES) for (let k = 0; k < rows; k++) s.box(west, [a, b], [-t1, -(t0 + (t1 - t0) * k / rows)], [k * -FLOOR / rows, (k + 1) * -FLOOR / rows], { color: STONE });
  const [[a, b], [c, d]] = COVERED, deep = d - c;
  for (let k = 0; k < 4; k++) {
    const y = .22 * (k + 1), v = c + deep * k / 4;
    s.box(west, [a, b], [-d, -v], [y - .22, y], { color: '#aeb0ab' });
    for (let u = a + .5; u < b - .4; u += .62) if (Math.abs((u - a) % 4.13 - 2.06) > .5) s.box(west, [u, u + .46], [-(v + .52), -(v + .2)], [y, y + .17], { color: SEAT });
  }
  for (let u = a + .15; u <= b + .01; u += (b - a - .3) / 4) stake(s, west, u, -(d - .12), [0, 2.75], .07, '#e8ebea');
  for (let u = a + .15; u <= b + .01; u += (b - a - .3) / 4) bar(s, at3(inStadium(u, d - .12), 2.7), at3(inStadium(u, c - .2), 2.62), .05, '#e8ebea');
  s.box(west, [a - .3, b + .3], [-(d + .15), -(c - .5)], [2.75, 2.85], { color: WHITE, under: true });
  panel(s, west, [a, b], [.88, 1.9], '#dfe5e6', -(d - .02));
}

/** Nets across the tennis courts, from `half` on both sides of the middles, and a high chair beside each. */
function nets(s, at, { middles, from, to }, lift, chairs = true) {
  const across = (from + to) / 2;
  for (const m of middles) {
    const p = at(m - TENNIS_HALF - .45, across), q = at(m + TENNIS_HALF + .45, across), wall = side(p, q);
    lift(wall.at(wall.length / 2));
    panel(s, wall, [0, wall.length], [.05, .46], '#51625f'); s.box(wall, [0, wall.length], [-.02, .02], [.44, .5], { color: '#f7f7f2' });
    for (const u of [0, wall.length]) stake(s, wall, u, 0, [0, .54], .04, DARK);
    if (chairs) { stake(s, wall, wall.length + .45, .1, [0, .62], .1, DARK); s.box(wall, [wall.length + .28, wall.length + .62], [-.1, .25], [.62, .68], { color: '#f0f0ea' }); }
  }
}

/** Fences, lamps, arched roofs and the little houses at the level of the campus, and with `hills` the caged pitch in the west. */
function grounds(s, lift, hills) {
  for (const line of FENCES) fence(s, line, lift);
  if (hills) {
    // Its whole border counts as the floor inside.
    const { us: [a, b], vs: [c, d] } = WEST_CAGE, m = (c + d) / 2, inside = () => { const [x, z] = inStadium((a + b) / 2, m); lift({ x, z }); };
    for (const line of WEST_FENCES) fence(s, line, inside);
    inside(); for (const [u, way] of [[a + .75, -1], [b - .75, 1]]) goal(s, side(inStadium(u, m + .75 * way), inStadium(u, m - .75 * way)), 1, .55, .035, .38);
  }
  // Small goals in the cages, back to back where two courts meet.
  for (const { along: [a, b], across: [c, d], halves } of CAGES) {
    const [e0, e1, m] = halves === 2 ? [a, b, (c + d) / 2] : [d, c, (a + b) / 2], at = halves === 2 ? inStadium : (e, w) => inStadium(w, e), part = (e1 - e0) / halves, turn = halves === 2 ? 1 : -1;
    for (let k = 0; k < halves; k++) for (const [end, way] of [[e0 + k * part + .75, -1], [e0 + (k + 1) * part - .75, 1]]) {
      lift({ x: at(end, m)[0], z: at(end, m)[1] });
      goal(s, side(at(end, m + .75 * way * turn), at(end, m - .75 * way * turn)), 1, .55, .035, .38);
    }
  }
  nets(s, inStadium, LAWN_COURTS, lift); nets(s, (m, u) => inStadium(u, m), HARD_COURTS, lift);
  const pole = (u, v, high, look) => { const p = inStadium(u, v); lift({ x: p[0], z: p[1] }); lamp(s, side(p, inStadium(u + 1, v)), 0, 0, high, look); };
  for (const [u, v] of [[30.9, -15.3], [18.8, -19.4], [26.7, -10.4], [32.5, -2.2], [11.6, -10.4], [6, -1.6], [5.4, -18.8]]) pole(u, v, 4.1, { color: DARK });
  for (const [u, v] of [[-7, -25], [-7, -10], [-7, 5], [-23, -25], [-23, -10], [-23, 4.4]]) pole(u, v, 3.9, { color: DARK });
  // The mast at the corner of the long cage carries a whole frame of lights.
  const m = inStadium(73.2, -.8); lift({ x: m[0], z: m[1] }); floodlight(s, side(m, inStadium(73.2, -1.8)), 5.3);

  for (const [p, q] of SHELTERS) shelter(s, p, q, lift);
  containers(s, lift);
}

/** An arched roof of green glass over a footway. */
function shelter(s, p, q, lift) {
  const axis = side(p, q), wide = .98, steps = 6, high = 1.42, rise = .62, bays = 4;
  const curve = Array.from({ length: steps + 1 }, (_, k) => { const a = Math.PI * k / steps; return { v: Math.cos(a) * wide, y: high + Math.sin(a) * rise, n: [Math.cos(a) * rise, Math.sin(a) * wide] }; });
  lift(axis.at(axis.length / 2));
  const place = (u, { v, y }) => { const { x, z } = axis.at(u, v); return [x, y, z]; }, lean = ({ n: [a, b] }, way) => { const long = Math.hypot(a, b) * way; return [axis.out.x * a / long, b / long, axis.out.z * a / long]; };
  for (let k = 0; k < steps; k++) for (const way of [1, -1]) s.face([place(0, curve[k]), place(axis.length, curve[k]), place(axis.length, curve[k + 1]), place(0, curve[k + 1])], [lean(curve[k], way), lean(curve[k], way), lean(curve[k + 1], way), lean(curve[k + 1], way)], { color: way > 0 ? TEAL : '#7fd0c6', open: way > 0 ? 1 : .85 });
  for (let b = 0; b <= bays; b++) {
    const u = axis.length * b / bays;
    for (const v of [-wide, wide]) stake(s, axis, u, v, [-.45, high + .04], .045, '#e9eeec');
    for (let k = 0; k < steps; k++) bar(s, place(u, curve[k]), place(u, curve[k + 1]), .035, '#e9eeec');
  }
  s.shades([block(axis, [0, axis.length], [-wide, wide])], high + rise);
}

/** The white container house in the corner of the tennis lawn, and the small one beside the hard courts. */
function containers(s, lift) {
  const blue = '#4d86c4', glass = '#4c6a76';
  for (const { along: [near, far], across: [from, to], high } of HOUSES) {
    // The front faces the courts.
    const front = side(inStadium(near, to), inStadium(near, from)), long = front.length, storeys = high > 2 ? 2 : 1, small = storeys === 1;
    const wall = small ? side(inStadium(near, from), inStadium(far, from)) : front, deep = small ? to - from : far - near, ring = block(wall, [0, wall.length], [-deep, 0]);
    lift(wall.at(wall.length / 2, -deep / 2));
    for (let k = 0; k < storeys; k++) {
      const y0 = k ? 1.44 : -.1, y1 = small ? high : k ? high : 1.38;
      s.body(ring, y0, y1, { color: '#f2f4f3' });
      if (!small) for (const v of [.02, -deep - .02]) s.box(wall, [0, long], [v - .01, v + .01], [y1 - .22, y1 - .1], { color: blue });
      s.box(wall, small ? [.2, wall.length - .2] : [.35, long - .35], [0, .03], [y0 + .55, small ? 1.1 : y1 - .3], { color: small ? TEAL : glass });
    }
    s.shades([ring], high);
  }
}

/** The upright parts of the stand north of the courts and of the ground beside it, whose level parts are ground (stand-plan.js), and what is left of the walls around the stadium. Heights count from the floor of the courts. */
function northStand(s) {
  const RISER = '#cbc4b4', KERB = '#dcd8cc', CONCRETE = '#cfcabd', at = [0, 4.5, 9, 13.6, 20, 26, 33, 39.7, 40.9, 42.2, 46.24, 52, 58, STAND.to], DEEP = .3;     // so far walls go on below the floor before them: far away the two are not raised quite alike
  for (let k = 1; k <= STAND.rows; k++) {
    const out = STAND.foot + (k - 1) * STAND.run, wall = side(standAt(0, out), standAt(1, out));
    for (let i = 1; i < at.length; i++) { const [a, b] = [at[i - 1], at[i]]; s.shape(wall, [[a, rowHeight(a, k - 1) - DEEP], [b, rowHeight(b, k - 1) - DEEP], [b, rowHeight(b, k) + .02], [a, rowHeight(a, k) + .02]], { color: RISER }); }
  }
  ridge(s, standAt(0, 0), standAt(0, 5.2), [[0, .05], [.7, 1.08], [1, 1.55]], -.1, .06, KERB);            // the slope beside them lies higher
  // The planes of the avenue stand in square stone frames on its upper edge.
  const upper = side(standAt(0, FRAMES.out), standAt(1, FRAMES.out));
  for (const a of FRAMES.at) {
    const y = avenueHeight(a);
    s.box(upper, [a - .41, a + .41], [-.38, .38], [y - .3, y + .06], { color: KERB }); s.level([block(upper, [a - .29, a + .29], [-.26, .26])], y + .066, { color: '#8c7455' });
  }
  // A pale stone at the foot of every hedge, and a low wall at the eastern end.
  for (const a of HEDGES) s.box(side(standAt(0, 1), standAt(1, 1)), [a - .3, a + .3], [-.2, .2], [footHeight(a) - .05, footHeight(a) + .5], { color: KERB });
  ridge(s, standAt(STAND.to + .1, .8), standAt(STAND.to + .1, STAND.kerb), [[0, CAGE + .16], [.06, CAGE + .2], [.875, avenueHeight(STAND.to) + .14], [1, avenueHeight(STAND.to) + .14]], CAGE - .1, .1, CONCRETE);
  for (const a of [8.8, 28.9]) lamp(s, side(standAt(a, .75), standAt(a + 1, .75)), 0, 0, 4.2);

  // The slope west of it: a wall at its lower end, and bollards along its upper edge.
  const [[a0, o0], [a1, o1]] = CHEEK, end = SLOPE_TOP.at(-1);
  ridge(s, standAt(a0 + .09, o0 - .13), standAt(a1, o1), [[0, RIM + .1], [1, RIM + .1]], -.1, .08, STONE); ridge(s, standAt(a1, o1), standAt(end[0], end[1]), [[0, RIM + .1], [1, RIM + .04]], .3, .08, STONE);
  for (let k = 0, left = 1.5, i = 1; k < 9 && i < SLOPE_TOP.length; k++, left += 1.42) {
    let [p, q] = [SLOPE_TOP[i - 1], SLOPE_TOP[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    while (left > long && ++i < SLOPE_TOP.length) { left -= long; [p, q] = [SLOPE_TOP[i - 1], SLOPE_TOP[i]]; long = Math.hypot(q[0] - p[0], q[1] - p[1]); }
    if (i >= SLOPE_TOP.length) break;
    const place = [0, 1, 2].map(n => p[n] + (q[n] - p[n]) * left / long);
    s.post(side(standAt(place[0], place[1]), standAt(place[0] + 1, place[1])), 0, .12, [place[2] - .1, place[2] + .5], .055, { color: '#444b4f', sides: 6 });
  }

  // Three low steps up to the pitches, the wall that goes down with the ground at their southern end, the kerb beside the way up to the road.
  const { at: [first, second, third], from, to } = LOW_STEPS;
  [first, second, third].forEach((v, k) => s.wall(side(inStadium(to, -v), inStadium(from, -v)), CAGE * k / 3 - DEEP, CAGE * (k + 1) / 3, { color: '#a08a80' }));
  for (const u of [from, to]) ridge(s, inStadium(u, -.8), inStadium(u, -1.6), [[0, .06], [.18, .1], [.82, CAGE + .05], [1, CAGE + .05]], -.05, .1, KERB);
  ridge(s, inStadium(SOUTH_END, -.05), inStadium(from, -.05), [0, .2, .4, .6, .8, 1].map(t => [t, pavedHeight(SOUTH_END + (from - SOUTH_END) * t, -.05) + .1 * (1 - t)]), 0, .06, STONE);
  ridge(s, inStadium(SOUTH_END, PAVED_TO), inStadium(from, PAVED_TO), [[0, .64], [.47, .64], [.7, .37], [.86, .31], [1, .3]], 0, .06, KERB);      // the lawn beside it lies higher, then lower
  const kerb = (CLIMB.from + 2.9) / (CLIMB.to + 2.9), high = climbHeight(CLIMB.us[1], CLIMB.to);
  ridge(s, inStadium(CLIMB.us[1] + .1, -2.9), inStadium(CLIMB.us[1] + .1, CLIMB.to), [[0, CAGE + .1], [kerb, CAGE + .1], [1, high + .08]], CAGE - .1, .1, KERB); ridge(s, inStadium(CLIMB.us[0], CLIMB.from), inStadium(CLIMB.us[0], CLIMB.to), [[0, CAGE], [1, high + .08]], CAGE - .1, .06, KERB);
  for (const u of [78.4, 79.7]) s.post(side(inStadium(u, -25), inStadium(u + 1, -25)), 0, 0, [high - .15, high + .45], .055, { color: '#444b4f', sides: 6 });
  s.raise = CAGE * 64;
  const row = side(standAt(41.9, -3.9), standAt(43.6, -7.9));                       // yellow bicycles for hire
  for (let k = 0; k < 7; k++) bicycle(s, row, .3 + k * .42, .1, '#e9bd2f');
  s.raise = 0;

  // The walls that are left, and the stairs the game has through them in the east.
  for (const { id, polygon } of SPORTS_COLLIDERS) if (!isOldStand({ id }) && !isOldWest({ id })) s.body(polygon, -DEEP, 1, { color: STONE, style: 'slabs', bay: 2.4 });
  for (const { frame, u, width, run, steps } of SPORTS_SIDE_ENTRIES.slice(0, 1)) for (let k = 0; k < steps; k++) {
    const [near, far] = [k, k + 1].map(n => -run * n / steps), half = width / 2;
    s.body([frame.at(u - half, far), frame.at(u + half, far), frame.at(u + half, near), frame.at(u - half, near)], 0, RIM * (1 - k / steps), { color: '#d9d4c7' });
  }
}

/**
 * All of it as bodies: one that stands on the floor of the stadium, one that follows
 * the ground around it, and with hills the stands north and west of it. `heightAt(x, z)` tells how high they are.
 */
export function* sportsSteps(heightAt) {
  const sunken = new Shell({ floor: FLOOR }), around = new Shell(), level = .5, rim = inStadium(74, .5), ground = (x, z) => standSurface(x, z) ?? westSurface(x, z) ?? heightAt(x, z);
  stadium(sunken, !!heightAt); yield;
  grounds(around, ({ x, z }) => { around.raise = heightAt ? Math.round((ground(x, z) - level) * 64) : 0; }, !!heightAt); yield;
  const stand = new Shell({ floor: FLOOR });                    // as high as the hills under it, so both spread alike with the distance
  if (heightAt) { northStand(stand); yield; westSide(stand); yield; }
  return [{ id: 'sports_stadium', shell: sunken, level: heightAt?.(...rim) ?? 0 }, { id: 'sports_grounds', shell: around, level: heightAt ? level : 0 }, ...heightAt ? [{ id: 'sports_stand', shell: stand, level: RIM }] : []];
}
/** Today's goals, hoops, fences and benches, which stand elsewhere. */
export const OLD_SPORTS = /^fac_(stadium|basketball|tennis|south_court|biryong_parking)_details_/;
