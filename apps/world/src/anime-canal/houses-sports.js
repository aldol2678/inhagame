import { block, Shell } from './building-shapes.js';
import { METAL, WHITE } from './house-kit.js';
import { BALL_NET, CAGES, COURTS, FENCES, FLOOR, HARD_COURTS, HOUSES, inCourts, inStadium, LAWN_COURTS, PITCH, SHELTERS, side, STAND, TENNIS_HALF, TERRACES, TERRACE_ACROSS } from './sports-ground.js';

// What stands on the sports grounds: goals, hoops, nets, fences, lamps, the covered
// stand and the terraces, the arched roofs in the pine wood and the container house
// of the tennis lawn. Fences are posts, rails and wires; the dark screens of the
// tennis courts are solid. Names and brands on boards and screens are left out.

const DARK = '#3b464c', WIRE = '#5d6a70', PALE = '#e4e2da', STONE = '#d3ccbd', SEAT = '#4a86cf', TEAL = '#55b5ad', SCREEN = '#4a5961', HOOP = '#e2703f';
const at3 = ([x, z], y) => [x, y, z];

/** A thin bar with three sides between two places given as [x, y, z]. */
function bar(s, a, b, radius, color) {
  const d = b.map((v, i) => v - a[i]), long = Math.hypot(...d) || 1, [dx, dy, dz] = d.map(v => v / long);
  const e = Math.abs(dy) > .9 ? [1, 0, 0] : [0, 1, 0], f = [dy * e[2] - dz * e[1], dz * e[0] - dx * e[2], dx * e[1] - dy * e[0]], size = Math.hypot(...f), p = f.map(v => v / size);
  const q = [dy * p[2] - dz * p[1], dz * p[0] - dx * p[2], dx * p[1] - dy * p[0]], rim = [0, 1, 2].map(k => { const w = k * 2 * Math.PI / 3 + Math.PI / 2; return p.map((v, i) => v * Math.cos(w) + q[i] * Math.sin(w)); });
  rim.forEach((n, k) => {
    const m = rim[(k + 1) % 3], shift = (c, w) => c.map((v, i) => v + w[i] * radius), out = n.map((v, i) => v + m[i]), wide = Math.hypot(...out);
    s.face([shift(a, n), shift(b, n), shift(b, m), shift(a, m)], out.map(v => v / wide), { color });
  });
}
/** A wire: a flat ribbon, seen from both sides. */
function wire(s, wall, [u0, u1], y, color, wide = .024) {
  const p = wall.at(u0), q = wall.at(u1);
  for (const way of [1, -1]) s.face([[p.x, y - wide / 2, p.z], [q.x, y - wide / 2, q.z], [q.x, y + wide / 2, q.z], [p.x, y + wide / 2, p.z]], [wall.out.x * way, 0, wall.out.z * way], { color });
}
/** A square post on the ground. */
const stake = (s, wall, u, v, [y0, y1], half, color) => s.body(block(wall, [u - half, u + half], [v - half, v + half]), y0, y1, { color });
/** A panel in the line of a wall, seen from both sides. */
function panel(s, wall, [u0, u1], [y0, y1], color, v = 0) {
  for (const way of [1, -1]) { const p = wall.at(u0, v), q = wall.at(u1, v); s.face([[p.x, y0, p.z], [q.x, y0, q.z], [q.x, y1, q.z], [p.x, y1, p.z]], [wall.out.x * way, 0, wall.out.z * way], { color, open: .92 }); }
}
/** A lamp on a pole; `heads` are the places of its lights along the line of the wall. */
function lamp(s, wall, u, v, high, { color = '#eceeec', heads = [-.28, .28] } = {}) {
  s.post(wall, u, v, [0, high], .055, { color, sides: 5 });
  s.box(wall, [u + Math.min(...heads) - .1, u + Math.max(...heads) + .1], [v - .035, v + .035], [high - .1, high - .03], { color, under: true });
  for (const h of heads) s.box(wall, [u + h - .13, u + h + .13], [v - .1, v + .16], [high - .06, high + .04], { color: '#fbf6e4', under: true });
}
/** The stretches of a line that its openings leave. */
const open = (length, gates) => [...gates, [length, length]].reduce(({ out, from }, [a, b]) => ({ out: a - from > .1 ? [...out, [from, a]] : out, from: b }), { out: [], from: 0 }).out;

/** A football goal: `wall` runs from post to post as seen from the pitch. */
function goal(s, wall, high, deep, radius, strand) {
  const long = wall.length, place = (u, v, y) => { const { x, z } = wall.at(u, v); return [x, y, z]; };
  for (const u of [0, long]) { bar(s, place(u, 0, 0), place(u, 0, high), radius, WHITE); bar(s, place(u, 0, high), place(u, -deep * .4, high), radius * .6, WHITE); bar(s, place(u, -deep * .4, high), place(u, -deep, 0), radius * .6, WHITE); bar(s, place(u, 0, .03), place(u, -deep, .03), radius * .6, WHITE); }
  bar(s, place(-radius, 0, high), place(long + radius, 0, high), radius, WHITE);
  const many = Math.round(long / strand);
  for (let k = 1; k < many; k++) { const u = long * k / many; bar(s, place(u, 0, high), place(u, -deep * .4, high), .011, '#dfe5e6'); bar(s, place(u, -deep * .4, high), place(u, -deep, 0), .011, '#dfe5e6'); }
  for (const t of [0, .33, .66]) bar(s, place(0, -deep * (.4 + .6 * t), high * (1 - t)), place(long, -deep * (.4 + .6 * t), high * (1 - t)), .011, '#dfe5e6');
}

/** Everything that stands on the sunken floor. Heights count from there. */
function stadium(s) {
  const { from, to, middle, goal: half } = PITCH;
  goal(s, side(inStadium(from, middle - half), inStadium(from, middle + half)), 1.24, 1, .05, .37);
  goal(s, side(inStadium(to, middle + half), inStadium(to, middle - half)), 1.24, 1, .05, .37);
  // A net on posts keeps the balls from the courts.
  const net = side(...BALL_NET);
  for (let k = 0; k <= 6; k++) stake(s, net, net.length * k / 6, 0, [0, 1.95], .045, DARK);
  for (const y of [.12, .55, 1, 1.45, 1.9]) bar(s, at3(BALL_NET[0], y), at3(BALL_NET[1], y), y > 1.8 ? .022 : .013, WIRE);
  for (const v of [26, 12]) goal(s, side(inStadium(68.4, v + .8), inStadium(68.4, v - .8)), .8, .55, .035, .4);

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
  for (const [u, v] of [[74.2, 30], [74.7, 11.1], [91.4, 30.5], [91.8, 11.5]]) { const p = inStadium(u, v), w = side(p, [p[0] + north.along.x, p[1] + north.along.z]); lamp(s, w, 0, 0, 3.65); }
  { const p = inStadium(70.6, 43.8), w = side(p, [p[0] + north.along.x, p[1] + north.along.z]); lamp(s, w, 0, 0, 4.4); }

  // Stone terraces along the west side, and the covered stand in its niche.
  const west = side(inStadium(0, 0), inStadium(1, 0)), rows = 3, [t0, t1] = TERRACE_ACROSS;
  for (const [a, b] of TERRACES) for (let k = 0; k < rows; k++) s.box(west, [a, b], [-t1, -(t0 + (t1 - t0) * k / rows)], [k * -FLOOR / rows, (k + 1) * -FLOOR / rows], { color: STONE });
  const [[a, b], [c, d]] = STAND, deep = d - c;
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

/** A fence with its posts, rails and wires; the levels of the ground are taken for every bay. */
function fence(s, { kind, high, board, screen = 0, from, to, gates }, lift) {
  const wall = side(from, to), every = kind === 'cage' ? 2.4 : 3;
  for (const [a, b] of open(wall.length, gates)) {
    const many = Math.max(1, Math.round((b - a) / every)), step = (b - a) / many;
    for (let k = 0; k <= many; k++) { lift(wall.at(a + step * k)); stake(s, wall, a + step * k, 0, [-.1, high], kind === 'cage' ? .05 : .04, DARK); }
    for (let k = 0; k < many; k++) {
      const u0 = a + step * k, u1 = u0 + step, p = wall.at(u0), q = wall.at(u1), rail = (y, radius) => bar(s, [p.x, y, p.z], [q.x, y, q.z], radius, DARK);
      lift(wall.at((u0 + u1) / 2));
      if (kind === 'wall') { s.box(wall, [u0, u1], [-.07, .07], [-.1, high], { color: '#efefea' }); continue; }
      rail(high, .035);
      if (board) { s.box(wall, [u0, u1], [-.04, .04], [-.05, .42], { color: board === 'dark' ? '#454f53' : PALE }); for (const y of [.95, 1.45, 1.95]) wire(s, wall, [u0, u1], y, WIRE); }
      if (screen) { panel(s, wall, [u0, u1], [.06, high * screen], SCREEN); if (screen < 1) for (const y of [1.2, 1.5]) wire(s, wall, [u0, u1], y, WIRE); }
    }
  }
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

/** Fences, lamps, arched roofs and the little houses at the level of the campus. */
function grounds(s, lift) {
  for (const line of FENCES) fence(s, line, lift);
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
  const m = inStadium(73.2, -.8), mast = side(m, inStadium(73.2, -1.8));
  lift({ x: m[0], z: m[1] });
  s.post(mast, 0, 0, [0, 5.3], .11, { color: METAL, sides: 6 });
  for (const y of [4.35, 4.75, 5.15]) { s.box(mast, [-.8, .8], [-.03, .03], [y, y + .06], { color: METAL }); for (const u of [-.65, -.22, .22, .65]) s.box(mast, [u - .15, u + .15], [.04, .2], [y - .1, y + .16], { color: '#f6f3e6', under: true }); }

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
    for (const v of [-wide, wide]) stake(s, axis, u, v, [-.1, high + .04], .045, '#e9eeec');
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

/**
 * All of it as two bodies: one that stands on the floor of the stadium, one that
 * follows the ground around it. `heightAt(x, z)` tells how high the hills are.
 */
export function* sportsSteps(heightAt) {
  const sunken = new Shell({ floor: FLOOR }), around = new Shell(), level = .5, rim = inStadium(74, -.05);
  stadium(sunken); yield;
  grounds(around, ({ x, z }) => { around.raise = heightAt ? Math.round((heightAt(x, z) - level) * 64) : 0; }); yield;
  return [{ id: 'sports_stadium', shell: sunken, level: heightAt?.(...rim) ?? 0 }, { id: 'sports_grounds', shell: around, level: heightAt ? level : 0 }];
}
/** Today's goals, hoops, fences and benches, which stand elsewhere. */
export const OLD_SPORTS = /^fac_(stadium|basketball|tennis|south_court|biryong_parking)_details_/;
