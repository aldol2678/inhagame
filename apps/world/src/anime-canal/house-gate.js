import { besides, moved, wallFrom, wallsOf } from './building-shapes.js';
import {
  ANNEX, BARRIER, BOOTH, boothRing, BUS_STOP, CANOPY, FRAME, GRASS_ISLAND, HEDGE_ISLANDS, PLANTERS, POLES, postsBelow, SHEDS, SHELTER, SHOP, SIGN_HIGH, SIGN_THICK, SIGN_WALLS, STATION, streetAt, TANK, TILED, tiledRing, VAULT, WASH,
  WHITE_POLES, WHITE_POSTS, YARD_WALL, YELLOW_POSTS
} from './gate-front.js';
import { engravedStrokes } from './lettering.js';

// What stands at the main gate and in the yards across 소성로: the two low walls with
// the name of the university, the guard's booth, planters and posts; the roof and the
// houses of the petrol station and of the closed one beside it. Shapes and colours
// follow three aerial photographs and two that were taken at the gate. No firm is named
// here. The shield on both walls stays plain: its emblem is not ours to draw. What the
// eastern wall says cannot be read from the air: it bears the name the game has there.
// Heights count from the ground under each corner.

const at = ([x, z]) => ({ x, z }), ring = points => points.map(at), wall = (p, q) => wallFrom(at(p), at(q)), UP = [0, 1, 0];
const CONCRETE = '#c9c7c0', PALE = '#d9d7d0', BRICK = '#b0664c', DARK_BRICK = '#8f5443', LETTER = '#5b5f60', SHIELD = '#2f5d9a', WHITE = '#eeece5', STEEL = '#c9ced0', GLASS = '#33505a';
const HEDGE = '#5f8a4b', HEDGE_TOP = '#7aa253';

/** Letters cut into a wall that may be bent: `lines` are its straight pieces from left to right, `from` counts along all of them. */
function engraved(s, lines, text, from, y, { high, wide, gap, color = LETTER, thick = .13 }) {
  let u = from;
  for (const sign of text) {
    const own = sign === 'I' ? wide * .34 : sign === ' ' ? wide * .8 : wide;
    if (sign !== ' ') {
      let line = lines[0], start = 0;
      for (const next of lines) { if (u + own / 2 < start + next.length) { line = next; break; } start += next.length; line = next; }
      for (const stroke of engravedStrokes(sign)) {
        const [left, right] = besides(stroke.map(([a, b]) => [u - start + a * own, y + b * high]), thick * high / 2);
        for (let i = 1; i < left.length; i++) s.shape(line, [right[i - 1], right[i], left[i], left[i - 1]], { color, out: SIGN_THICK / 2 + .012 });
      }
    }
    u += own + gap;
  }
}

/** A low wall of pale concrete, bent a little, brick at both ends and behind it, with a shield in the middle and the name beside it. */
function signWall(s, { foot }, name) {
  const lines = foot.slice(1).map((q, k) => wall(foot[k], q)), long = lines.reduce((sum, { length }) => sum + length, 0), half = SIGN_THICK / 2;
  const [front, back] = besides(foot, half).map(points => points.map(at)), left = lines[0].out, isFront = ({ x, z }, p) => (x - p[0]) * left.x + (z - p[1]) * left.z > 0;
  const [near, far] = isFront(front[0], foot[0]) ? [front, back] : [back, front], joints = { style: 'slabs', size: [1.05, .42], open: [.78, .78, .96, .96] };
  for (let i = 1; i < foot.length; i++) {
    s.wall(wallFrom(near[i - 1], near[i]), -.12, SIGN_HIGH, { color: CONCRETE, ...joints }); s.wall(wallFrom(far[i], far[i - 1]), -.12, SIGN_HIGH, { color: DARK_BRICK, ...joints });
    s.face([near[i - 1], near[i], far[i], far[i - 1]].map(({ x, z }) => [x, SIGN_HIGH, z]), UP, { color: PALE });
  }
  // Brick at the ends, a little higher than the concrete.
  for (const [line, us] of [[lines[0], [-.3, .04]], [lines.at(-1), [lines.at(-1).length - .04, lines.at(-1).length + .3]]]) s.box(line, us, [-half - .04, half + .04], [-.12, SIGN_HIGH + .05], { color: BRICK, lid: { color: '#c57c60' } });
  let u = long / 2 - .16, line = lines[0], start = 0;
  for (const next of lines) { if (u < start + next.length) { line = next; break; } start += next.length; }
  const p = u - start, plate = [[p, .24], [p + .17, .14], [p + .34, .24], [p + .34, .68], [p, .68]];
  s.shape(line, plate, { color: SHIELD, out: half + .02 });
  return { lines, long, name };
}

/** A low trough of brown clay; the two clipped shrubs in it grow in the plant tables. */
const planter = (s, line, u) => s.box(line, [u - .36, u + .36], [-.19, .19], [-.04, .24], { color: '#a8664a', lid: { color: '#6f5a40' } });

/** Everything at the gate itself. */
export function gateHouse(s) {
  const west = signWall(s, SIGN_WALLS[0]), east = signWall(s, SIGN_WALLS[1]);
  engraved(s, west.lines, 'INHA UNIVERSITY', west.long / 2 + .32, .34, { high: .2, wide: .125, gap: .035, thick: .17 });
  engraved(s, east.lines, '인하대학교', .42, .32, { high: .3, wide: .28, gap: .09 });

  // The booth: brick up to the sill, dark glass all around, a flat white roof that reaches out.
  const body = boothRing(), { roof, high } = BOOTH, eave = high - .3;
  s.around(body, -.12, .74, { color: BRICK, style: 'slabs', size: [.5, .2], open: [.75, .75, .95, .95] }); s.around(body, .74, eave, { color: '#c9cbc7', style: 'booth', bay: 1.15 });
  s.around(ring(roof), eave, high, { color: WHITE }); s.level([ring(roof)], eave, { up: false, color: '#b9bab5', open: .6 }); s.roof([ring(roof)], high - .12, { color: '#dfe0dc', rim: .12, wide: .16, shade: .3 });
  s.box(wallsOf(ring(roof))[1], [.9, 1.7], [-1.5, -.9], [high - .1, high + .22], { color: '#cdd2d2' });

  busStop(s);
  const line = wall(PLANTERS[0], PLANTERS.at(-1)), step = line.length / (PLANTERS.length - 1);
  PLANTERS.forEach((_, k) => planter(s, line, k * step));
  const post = ([x, z], top, radius, color) => s.post(line, (x - PLANTERS[0][0]) * line.along.x + (z - PLANTERS[0][1]) * line.along.z, (x - PLANTERS[0][0]) * line.out.x + (z - PLANTERS[0][1]) * line.out.z, [-.05, top], radius, { sides: 5, color });
  for (const p of YELLOW_POSTS) post(p, .42, .05, '#eabf45'); for (const p of POLES) post(p, .42, .045, '#eabf45');
  WHITE_POSTS.forEach((p, k) => post(p, .4, .055, k % 5 === 2 ? '#e08a5e' : '#eef0ec'));
  post(GRASS_ISLAND.stone, .5, .4, '#e9e7e0');
}

/** The shelter where buses stop: dark glass at the back and at both ends, a bench, a flat pale roof. */
function busStop(s) {
  const { s: [from, to], n: [near, far], high } = BUS_STOP, f = wall(streetAt(from, far), streetAt(to, far)), long = to - from, deep = far - near, dark = { color: '#3d444a' }, pane = { color: '#5c6f78', style: 'pane', bay: .82 };
  for (const u of [.05, long / 2, long - .05]) s.box(f, [u - .04, u + .04], [0, .08], [-.12, high - .1], { ...dark, lid: false });
  for (const u of [.05, long - .05]) s.box(f, [u - .04, u + .04], [deep - .3, deep - .22], [-.12, high - .1], { ...dark, lid: false });
  s.box(f, [.09, long - .09], [.02, .05], [.16, high - .16], { ...pane, lid: false }); for (const u of [.03, long - .06]) s.box(f, [u, u + .03], [.08, deep - .3], [.16, high - .16], { ...pane, lid: false });
  s.box(f, [.3, long - .3], [.14, .42], [.2, .25], { color: '#8a6a52', under: true }); for (const u of [.5, long - .6]) s.box(f, [u, u + .1], [.2, .36], [-.1, .2], { ...dark, lid: false });
  s.box(f, [-.08, long + .08], [-.06, deep + .06], [high - .1, high], { color: '#dfe3e4', under: { color: '#c9ced0', open: .7 }, lid: { color: '#aeb7bb' } });
}

/** A roof on four posts, open below; `hole` leaves its middle out. */
function canopy(s, { ring: points, hole, under, top }, { rim, posts, inner = 0 }) {
  const outer = moved(ring(points), 0), foot = wallsOf(outer)[0];
  s.around(outer, under, top, rim);
  const cut = hole ? [outer, moved(ring(hole), 0)] : [outer];
  s.level(cut, under, { up: false, color: '#cfd2cd', open: .62 });
  if (hole) { s.level(cut, top, { color: '#e9e7df', style: 'roof' }); s.around(cut[1], under, top, { color: '#d9d6cc', open: .75 }, { hole: true }); s.shades([outer], top); }
  else { s.roof([outer], top - .3, { color: '#9a7a62', rim: .3, wide: .22 }); s.level([moved(outer, -.85)], top - .27, { color: '#5f5148', style: 'roof' }); }
  for (const [x, z] of posts) { const p = foot.at(0); s.box(foot, [-.16, .16].map(v => (x - p.x) * foot.along.x + (z - p.z) * foot.along.z + v), [-.16, .16].map(v => (x - p.x) * foot.out.x + (z - p.z) * foot.out.z + v), [-.1, under + inner], { color: STEEL, lid: false }); }
}
/** A clipped hedge along a line. */
function hedge(s, [p, q], half, high) {
  const f = wall(p, q), n = Math.max(1, Math.round(f.length / 2.4));
  for (let k = 0; k < n; k++) s.box(f, [f.length * k / n, f.length * (k + 1) / n], [-half, half], [-.05, high + (k % 2 ? .03 : 0)], { color: HEDGE, style: 'roof', open: [.72, .72, 1, 1], lid: { color: HEDGE_TOP, style: 'roof' } });
}

/** The yards across the street. */
export function* gateYardSteps(s) {
  for (const { front, back } of HEDGE_ISLANDS) { hedge(s, front.map(p => streetAt(...p)), .4, .5); hedge(s, back.map(p => streetAt(...p)), .5, .55); }

  // The petrol station: a white roof over two pumps, brown panels on its sides and red towards the south.
  const [n, e, south, w] = CANOPY.ring, facing = ({ out }) => out.z < -.7;
  canopy(s, CANOPY, { posts: postsBelow(CANOPY.ring), rim: one => facing(one) ? { color: '#c0503f' } : one.length > 5 ? { color: '#8a6350' } : { color: WHITE } });
  const lane = wall(n, w); for (const v of [-1.6, -3]) { s.box(lane, [2, 3.9], [v - .28, v + .28], [-.05, .12], { color: '#c9c6bc' }); for (const u of [2.5, 3.4]) s.box(lane, [u - .2, u + .2], [v - .16, v + .16], [.1, .95], { color: '#e6e7e3', lid: { color: '#7d868a' } }); }
  yield;
  // The white tunnel where cars are washed, the white house behind it, the wash hall with its blue roof, the tank and the long grey sheds.
  const tunnel = wall(streetAt(VAULT.s[0], VAULT.n[0]), streetAt(VAULT.s[0], VAULT.n[1])), width = VAULT.s[1] - VAULT.s[0], [v0, v1] = tunnel.out.x * .8725 - tunnel.out.z * .4887 > 0 ? [0, width] : [-width, 0];
  s.box(tunnel, [0, tunnel.length], [v0, v1], [-.12, VAULT.side], { color: WHITE, lid: false }); s.vault(tunnel, [0, tunnel.length], [v0, v1], VAULT.side, VAULT.top - VAULT.side, { color: '#eceeea', segments: 6 });
  for (const [u, sign] of [[-.012, -1], [tunnel.length + .012, 1]]) { const p = tunnel.at(u, v0 + .4), q = tunnel.at(u, v1 - .4), door = sign < 0 ? wallFrom(q, p) : wallFrom(p, q), one = (door.out.x * tunnel.along.x + door.out.z * tunnel.along.z) * sign > 0 ? door : wallFrom(door.at(door.length), door.at(0)); s.wall(one, -.1, 2.35, { color: sign < 0 ? '#5d6a70' : '#39444a' }); }
  const shop = ring(SHOP.ring), [front] = wallsOf(shop);
  s.around(shop, -.12, SHOP.top, one => one.out.x * front.out.x + one.out.z * front.out.z > .5 ? { color: WHITE, style: 'shop', bay: 1.9, tall: 2.6 } : { color: WHITE, style: 'small', bay: 2.6 }); s.roof([shop], SHOP.top - .25, { color: '#948a7b', rim: .25, wide: .2 });
  s.body(ring(ANNEX), -.12, 1.9, { color: '#dfdcd2', lid: { color: '#b9b8b0', style: 'roof' } });
  const wash = ring(WASH.ring); s.around(wash, -.12, WASH.top, one => one.out.z < -.8 ? [[2.2, { color: '#3a464c' }], [WASH.top, { color: '#2f6fb0' }]] : { color: WHITE }); s.level([wash], WASH.top, { color: '#4a86c4', style: 'seam' }); s.shades([wash], WASH.top);
  const side = wall(...YARD_WALL.slice(0, 2)), local = p => [(p[0] - YARD_WALL[0][0]) * side.along.x + (p[1] - YARD_WALL[0][1]) * side.along.z, (p[0] - YARD_WALL[0][0]) * side.out.x + (p[1] - YARD_WALL[0][1]) * side.out.z], [tu, tv] = local(TANK.at);
  for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) s.post(side, tu + a, tv + b, [-.05, 1], .06, { sides: 4, color: '#8b9499', lid: false });
  s.post(side, tu, tv, [.95, TANK.top], TANK.radius, { sides: 12, color: '#f1f1ec', lid: '#e3e4df' }); s.post(side, tu, tv, [TANK.top - .02, TANK.top + .14], .26, { sides: 6, color: '#dcded9' });
  const sheds = ring(SHEDS.ring); s.around(sheds, -.12, SHEDS.top, { color: '#c3c3bc', style: 'shutter', size: [.4, 3] }); s.level([sheds], SHEDS.top, { color: '#a3a8a6', style: 'seam' }); s.shades([sheds], SHEDS.top);
  yield;

  // The closed station: only the frame of its roof is left, tiles in brown along two sides; the white house has one high row of dark windows.
  canopy(s, FRAME, { posts: postsBelow(FRAME.ring, .1), rim: one => one.length > 6 ? { color: '#8c6a55', style: 'slabs', size: [.5, .32] } : { color: WHITE } });
  const beam = wall(FRAME.hole[0], FRAME.hole[3]), reach = wall(FRAME.hole[0], FRAME.hole[1]).length, inside = beam.out.x * (FRAME.hole[1][0] - FRAME.hole[0][0]) + beam.out.z * (FRAME.hole[1][1] - FRAME.hole[0][1]) > 0 ? 1 : -1;
  for (const u of [1.7, 3.3, 4.9]) s.box(beam, [u - .1, u + .1], inside > 0 ? [-.1, reach + .1] : [-reach - .1, .1], [FRAME.under + .1, FRAME.top - .12], { color: '#d7d5cc', under: true });
  const house = ring(STATION.ring), stair = ring(STATION.stair);
  s.around(house, -.12, STATION.top, one => one.out.z > .7
    ? [[2.9, { color: WHITE, style: 'shutter', size: [.9, 2.9] }], [4.25, { color: WHITE, style: 'two_door', bay: .92 }], [STATION.top, { color: WHITE }]]
    : { color: WHITE, style: 'two_slab', bay: 2.4, tall: 2.5 });
  s.roof([house], STATION.top - .4, { color: '#8f8576', rim: .4, wide: .2 }); s.around(stair, -.12, STATION.stairTop, { color: WHITE, style: 'five_small', bay: 1.6, tall: 2 }); s.roof([stair], STATION.stairTop - .3, { color: '#7a726a', rim: .3, wide: .18 });
  // The green shelter beside the drive, the low barrier across it, a wall, two tall poles.
  const arch = wall(SHELTER.from, SHELTER.to), bow = SHELTER.wide / 2;
  s.vault(arch, [0, arch.length], [-bow, bow], 0, SHELTER.high, { color: '#6fae8c', end: '#5b9678', segments: 8 });
  const bar = wall(...BARRIER), parts = 12;
  for (let k = 0; k < parts; k++) s.box(bar, [bar.length * k / parts, bar.length * (k + 1) / parts], [-.07, .07], [.08, .55], { color: ['#33414a', '#e9ece8', '#3f7fb5', '#e9ece8'][k % 4] });
  for (let i = 1; i < YARD_WALL.length; i++) { const f = wall(YARD_WALL[i - 1], YARD_WALL[i]); s.box(f, [0, f.length], [-.09, .09], [-.12, 1.1], { color: '#d3d0c6', lid: { color: '#e4e2da' } }); }
  for (const p of WHITE_POLES) { const [u, v] = local(p); s.post(side, u, v, [-.1, 5.6], .07, { sides: 6, color: '#eef0ec' }); }
  yield;

  // The house with a roof of brown tiles behind, and its lower wing.
  const [s0, s1] = TILED.s, [n0, n1] = TILED.n, back = ring(tiledRing()), long = wall(streetAt(s0, n0), streetAt(TILED.wing, n0)), deep = Math.abs(n1 - n0), out = long.out.x * .4887 + long.out.z * .8725 > 0 ? -1 : 1, V = v => out > 0 ? [v[0], v[1]] : [-v[1], -v[0]];
  s.around(back, -.12, TILED.eave, { color: '#b98a72', style: 'two_slab', bay: 2.6, tall: 2.35 });
  hipped(s, long, [0, s1 - s0], V([0, deep]), TILED.eave, TILED.ridge); hipped(s, long, [s1 - s0, TILED.wing - s0], V([.8, deep - .8]), TILED.eave, TILED.eave + 1.3);
}

/** A roof that slopes to all four sides, its ridge along the wall. */
function hipped(s, line, [u0, u1], [v0, v1], eave, ridge, { color = '#7f4d3f', over = .35 } = {}) {
  const [a, b, c, d] = [u0 - over, u1 + over, v0 - over, v1 + over], middle = (c + d) / 2, half = (d - c) / 2, long = b - a, run = Math.min(half, long / 2 - .3), rise = ridge - eave, put = (u, v, y) => { const p = line.at(u, v); return [p.x, y, p.z]; };
  const top = [[a + run, middle], [b - run, middle]], lean = (du, dv, flat) => { const n = Math.hypot(rise, flat); return [(line.along.x * du + line.out.x * dv) * rise / n, flat / n, (line.along.z * du + line.out.z * dv) * rise / n]; }, look = { color, style: 'seam', size: [.42, 1] };
  const slope = (corners, normal, across) => { const p = corners[0], n = corners.map(q => [(across === 'u' ? q[0] - p[0] : q[1] - p[1]) / .42, Math.abs(across === 'u' ? q[1] - p[1] : q[0] - p[0])]); s.face(corners.map(([u, v], i) => put(u, v, i < 2 ? eave : ridge)), normal, { ...look, cells: n }); };
  slope([[a, d], [b, d], top[1], top[0]], lean(0, 1, half), 'u'); slope([[b, c], [a, c], top[0], top[1]], lean(0, -1, half), 'u'); slope([[b, d], [b, c], top[1]], lean(1, 0, run), 'v'); slope([[a, c], [a, d], top[0]], lean(-1, 0, run), 'v');
  s.level([[a, d], [b, d], [b, c], [a, c]].map(([u, v]) => line.at(u, v)).reduce((list, p) => { list[0].push(p); return list; }, [[]]), eave, { up: false, color: '#9b8472', open: .6 });
}
