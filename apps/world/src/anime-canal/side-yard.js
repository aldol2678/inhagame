import { airframe } from './air-kit.js';
import { block, wallFrom } from './building-shapes.js';
import { BOARD, HUT, POSTS, SAND_BOX, SCHOOL_STAIRS, SCHOOL_TERRACE, SIDE_LINE, sideAt, TRAINER } from './side-lane.js';

// What stands in the yard of the school beside C호관 (side-lane.js): the trainer with
// its two round fins, the stairs under a terrace with a pergola, a hut of green glass, a
// blue board on its post, a yellow box for sand, and seven posts towards the lane. The
// words on the board cannot be read; the board stays empty.

const WHITE = '#eceeed', SILVER = '#d3d8da', BELLY = '#bcc3c6', PANE = '#2a3a44', COWL = '#8e4a44', RUBBER = '#33383b', STRUT = '#8b9397', STONE = '#e6e3da', STEEL = '#aeb5b8';
const point = ([x, z]) => ({ x, z }), L = SIDE_LINE.length, us = ([a, b]) => [L - b, L - a];
/** The body from nose to tail: [b, height of its middle, half its width, half its height]. */
const BODY = [[0, .99, .05, .05], [.14, 1, .19, .17], [.5, 1.02, .31, .29], [.92, 1.06, .35, .36], [1.25, 1.09, .36, .43], [1.9, 1.07, .36, .42], [3, .97, .3, .34], [4.2, .87, .17, .2], [4.95, .84, .04, .05]];
const WING = [[.28, 1.2, 2.55, .76, .64, .2], [1.15, 1.22, 2.5, .8, .7, .18], [2.3, 1.5, 2.38, .9, .82, .12], [3.6, 1.86, 2.24, 1, .97, .03]], TAIL = [[.06, 4.35, 4.95, .98, .95, .07], [1.12, 4.45, 4.9, .98, .96, .05]];

function trainer(s) {
  const { nose, out } = TRAINER, line = wallFrom(point(sideAt(nose, out + 4)), point(sideAt(nose, out - 4))), { put, dir, face, box, tube, plane } = airframe(s, line, 4);
  const turns = [0, 45, 90, 135, 180, 225, 270, 315, 360], ringAt = b => { const i = Math.max(1, BODY.findIndex(ring => ring[0] >= b)), [p, q] = [BODY[i - 1], BODY[i]], t = (b - p[0]) / (q[0] - p[0]); return p.map((v, k) => v + (q[k] - v) * t); };
  tube(0, BODY, turns, (i, k) => ({ color: k > 2 && k < 7 ? BELLY : WHITE }));
  for (const side of [-1, 1]) {
    const pane = (from, to, low, high) => face([[from, low], [to, low], [to, high], [from, high]].map(([b, turn]) => { const [, y, w, h] = ringAt(b), a = turn * Math.PI / 180; return [side * Math.sin(a) * (w + .015), b, y + Math.cos(a) * (h + .015)]; }), [0, (from + to) / 2, ringAt(from)[1]], { color: PANE });
    pane(.72, 1.02, 58, 14); pane(1.08, 1.34, 64, 26); for (const b of [1.6, 2, 2.4]) pane(b, b + .24, 82, 52);
    plane(WING, side, [SILVER, WHITE, WHITE]); plane(TAIL, side, [SILVER]);
    // An engine with a round cowl and two blades; a wheel under it.
    const x = side * 1.12, disc = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5; return [4.68 + Math.cos(a) * .36, 1.1 + Math.sin(a) * .5]; });
    tube(x, [[.62, .86, .27, .27], [.9, .86, .31, .31], [1.45, .84, .26, .26], [2.35, .72, .06, .06]], [0, 60, 120, 180, 240, 300, 360], () => ({ color: SILVER }));
    s.face([0, 60, 120, 180, 240, 300].map(turn => { const a = turn * Math.PI / 180; return put(x + Math.sin(a) * .27, .62, .86 + Math.cos(a) * .27); }), dir(0, -1, 0), { color: COWL });
    for (const turn of [35, 215]) { const a = turn * Math.PI / 180, at = (r, w) => put(x + Math.sin(a) * r + Math.cos(a) * w, .5, .86 + Math.cos(a) * r - Math.sin(a) * w); for (const way of [-1, 1]) s.face([at(.04, -.04), at(.5, -.05), at(.5, .05), at(.04, .04)], dir(0, way, 0), { color: '#5d6468' }); }
    box([x - .08, x + .08], [.55, .62], [.78, .94], { color: WHITE });
    box([x - .03, x + .03], [1.28, 1.36], [.3, .7], { color: STRUT, lid: false }); box([x - .09, x + .09], [1.06, 1.56], [0, .46], { color: RUBBER });
    for (const way of [-1, 1]) s.face(disc.map(([b, y]) => put(x + way * .03, b, y)), dir(way, 0, 0), { color: WHITE });
  }
  box([-.05, .05], [4.3, 4.46], [0, .18], { color: RUBBER }); box([-.02, .02], [4.36, 4.4], [.16, .72], { color: STRUT, lid: false });
}

function entrance(s) {
  const { foot, head, outs: [v0, v1], high, steps } = SCHOOL_STAIRS, T = SCHOOL_TERRACE, [t0, t1] = T.outs, BROWN = '#6d4338', run = (foot - head) / steps;
  for (let k = 0; k < steps; k++) s.box(SIDE_LINE, us([head - .05, foot - run * k]), [v0, v1], [high * k / steps, high * (k + 1) / steps], { color: BROWN, lid: { color: '#8a5a4b' } });
  s.box(SIDE_LINE, us([T.us[0], head]), [t0 + .2, v1], [0, high], { color: BROWN, lid: { color: '#a9a49a' } });
  s.box(SIDE_LINE, us([head - .2, foot + .2]), [21.1, v0], [0, .7], { color: STONE, lid: { color: '#d9d5ca' } });
  // Behind the landing glass doors in the shade, above it the terrace on three posts.
  s.box(SIDE_LINE, us([T.us[0], T.us[0] + .75]), [t0 + .2, v1 - 1.2], [high, T.low], { color: '#8b9a9c', style: 'shop', bay: 1.6, lid: false });
  for (const v of [22.2, 25.2, 28.1]) s.post(SIDE_LINE, L + 8.75, v, [high, T.low], .16, { color: '#e2ded3', sides: 6, lid: false });
  s.post(SIDE_LINE, L + 8.75, 30.5, [0, T.low], .16, { color: '#e2ded3', sides: 6, lid: false });
  s.box(SIDE_LINE, us(T.us), T.outs, [T.low, T.high - .42], { color: '#efece4', lid: { color: '#4f9c70' }, under: { color: '#fff4f0', open: 1 } });
  for (const [a, b] of [[[T.us[1] - .16, T.us[1]], T.outs], [T.us, [t0, t0 + .16]], [T.us, [t1 - .16, t1]]]) s.box(SIDE_LINE, us(a), b, [T.high - .42, T.high], { color: '#f3f0e8' });
  const [p0, p1, q0, q1] = [-11.4, -8.9, 27.3, 30.3], floor = T.high - .42;
  for (const u of [p0 + .1, p1 - .1]) for (const v of [q0 + .1, q1 - .1]) s.post(SIDE_LINE, L - u, v, [floor, floor + 1.35], .05, { color: '#d8d4c0', sides: 5, lid: false });
  s.box(SIDE_LINE, us([p0 - .15, p1 + .15]), [q0 - .15, q1 + .15], [floor + 1.35, floor + 1.45], { color: '#e6e3b4', under: { color: '#fff8e4', open: 1 } });
  for (const v of [q0 + .7, q0 + 1.9]) s.box(SIDE_LINE, us([-10.6, -9.7]), [v, v + .5], [floor, floor + .35], { color: '#9a6a4c' });
}

function hut(s) {
  const { us: [u0, u1], outs, high } = HUT, GREEN = '#1f6b50';
  s.box(SIDE_LINE, us([u0, u1]), outs, [0, high - .16], { color: GREEN, style: 'cafe_dark', bay: .7, least: 0, lid: false });
  const [a, b, c, d] = block(SIDE_LINE, us([u0 - .06, u1 + .06]), [outs[0] - .06, outs[1] + .06]), y0 = high - .16, y1 = high + .08, { out } = SIDE_LINE;
  s.face([[a.x, y0, a.z], [b.x, y0, b.z], [c.x, y1, c.z], [d.x, y1, d.z]], [out.x * .17, .985, out.z * .17], { color: '#2f8a68' });
}

export function schoolYard(s) {
  trainer(s); entrance(s); hut(s);
  for (const [u, out] of POSTS) s.post(SIDE_LINE, L - u, out, [-.4, .42], .055, { color: STEEL, sides: 6 });
  // The board: a light blue panel in a darker frame, on one post with a yellow cap.
  const { u, out, from, to, low, high } = BOARD, FRAME = '#3f7fc4';
  s.post(SIDE_LINE, L - u, out, [-.2, high + .1], .1, { color: FRAME, sides: 6 }); s.box(SIDE_LINE, us([u - .16, u + .16]), [out - .1, out + .1], [high + .1, high + .32], { color: '#edc64f' });
  s.box(SIDE_LINE, us([from, to]), [out - .06, out + .06], [low, high], { color: FRAME });
  s.box(SIDE_LINE, us([from + .1, to - .1]), [out - .075, out + .075], [low + .08, high - .08], { color: '#9fd3ee', lid: false });
  const { u: c, out: d, half, high: top } = SAND_BOX;
  s.box(SIDE_LINE, us([c - half, c + half]), [d - half * .8, d + half * .8], [-.1, top - .06], { color: '#eab93a', lid: false }); s.box(SIDE_LINE, us([c - half - .03, c + half + .03]), [d - half * .8 - .03, d + half * .8 + .03], [top - .06, top], { color: '#f4cf5c' });
}
