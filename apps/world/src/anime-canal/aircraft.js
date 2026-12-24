import { BACK_LINE, backAt } from './hall-back.js';

// 우남호, the old transport aircraft on the lawn beside 본관. Two aerial photographs
// show it some seven metres west of where the game has it, with its nose straight
// towards the canal and its tail to the ground. Its shape follows the type (a
// DC-3 of 29 by 20 metres), its colours the photographs. While the look is shown
// it stands here, on flat ground as well as on the hills.
//
// `u` and `b` as in hall-back.js: the aircraft points against `b`. Heights count
// from the ground under its wheels; one unit is about two metres.

const MIDDLE = 35.5, SIDES = [1, -1];
/** Where it stands, how wide a place it needs, and where people stop to look at it. */
export const AIRCRAFT = Object.freeze({ ...backAt(MIDDLE, 4.4), reach: 7.2, wheels: Object.freeze(backAt(MIDDLE, 2)), view: Object.freeze(backAt(29.9, 1.2)) });

const WHITE = '#eceeed', SILVER = '#d5dadb', BELLY = '#bcc3c6', BLUE = '#2f62b8', NAVY = '#2c3e60', CYAN = '#8ed0e2', PANE = '#2a3a44', RED = '#c8433c', RUBBER = '#33383b', STRUT = '#8b9397', CHOCK = '#e9bd3c', PAD = '#cfccc2';
/** The body from nose to tail: [b, height of its middle, half its width, half its height]. */
const BODY = [[-.52, 1.5, .1, .1], [-.3, 1.54, .3, .3], [.3, 1.6, .5, .47], [.95, 1.64, .57, .55], [1.45, 1.7, .6, .7], [2.2, 1.69, .62, .69], [5.6, 1.46, .62, .65], [7.4, 1.34, .46, .47], [8.8, 1.24, .24, .27], [9.65, 1.2, .06, .1]];
/** Wings: [distance from the middle, b of the front edge, of the rear edge, height of both, thickness]. */
const WING = [[.4, 2.3, 4.5, 1.06, .78, .32], [2.1, 2.3, 4.5, 1.06, .78, .3], [3.6, 2.69, 4.5, 1.2, .98, .24], [4.3, 2.87, 4.5, 1.27, 1.07, .21], [6.45, 3.43, 4.46, 1.46, 1.34, .1], [7, 3.78, 4.26, 1.5, 1.44, .04]];
const TAIL = [[.1, 7.95, 9.45, 1.42, 1.36, .12], [1.5, 8.35, 9.4, 1.42, 1.38, .08], [2.05, 8.8, 9.25, 1.42, 1.4, .03]];
/** The fin in the middle plane: [b, height]. */
const FIN = [[7.2, 1.68], [8.25, 2.1], [8.72, 2.68], [9.02, 2.84], [9.4, 2.82], [9.7, 2.4], [9.78, 1.7], [9.6, 1.22], [8.6, 1.3]];
const ENGINE = Object.freeze({ side: 1.5, high: 1.17, front: .72, rear: 3.1, radius: .37, blade: .86 }), WHEEL = Object.freeze({ b: 1.95, radius: .3, half: .11 });

const mix = (a, b, t) => a + (b - a) * t;

export function aircraft(s) {
  const L = BACK_LINE, { along, out } = L, put = (x, b, y) => { const p = L.at(MIDDLE + x, b); return [p.x, y, p.z]; }, dir = (x, b, y) => { const long = Math.hypot(x, b, y) || 1; return [(along.x * x + out.x * b) / long, y / long, (along.z * x + out.z * b) / long]; };
  /** A face through [x, b, y] corners that looks away from `inside`. */
  const face = (points, inside, look) => {
    const [p, q, r] = points, a = q.map((v, i) => v - p[i]), c = points.at(-1).map((v, i) => v - p[i]), n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
    const sign = n.reduce((sum, v, i) => sum + v * ((p[i] + q[i] + r[i]) / 3 - inside[i]), 0) < 0 ? -1 : 1;
    s.face(points.map(([x, b, y]) => put(x, b, y)), dir(...n.map(v => v * sign)), look);
  };
  const box = (us, bs, ys, look) => s.box(L, us.map(u => MIDDLE + u), bs, ys, look);
  /** A round body along `b` through rings of [b, height, half width, half height], corners at the given turns; `paint` colours span and segment. */
  const tube = (middle, rings, turns, paint, close = null) => {
    const rad = turns.map(turn => turn * Math.PI / 180), at = ([b, y, w, h], a) => put(middle + Math.sin(a) * w, b, y + Math.cos(a) * h), normal = ([, , w, h], a) => dir(Math.sin(a) * h, 0, Math.cos(a) * w);
    for (let i = 1; i < rings.length; i++) for (let k = 1; k < rad.length; k++) {
      const [p, q] = [rings[i - 1], rings[i]], [a, c] = [rad[k - 1], rad[k]], look = paint(i, k);
      if (look) s.face([at(p, a), at(q, a), at(q, c), at(p, c)], [normal(p, a), normal(q, a), normal(q, c), normal(p, c)], look);
    }
    if (close) s.face(rad.slice(1).map(a => at(rings[0], a)), dir(0, -1, 0), close);
  };

  // The body: white above, silver below, a broad blue band round the nose that runs on as a stripe.
  const half = [0, 30, 56, 78, 97, 124, 152, 180], turns = [...half, ...half.slice(1, -1).reverse().map(turn => 360 - turn), 360], last = turns.length - 1;
  tube(0, BODY, turns, (i, n) => { const k = Math.min(n, last + 1 - n); return { color: i === 1 ? WHITE : (i < 4 ? k > 2 && k < 6 : k === 4 && i < 9) ? BLUE : k > 5 ? BELLY : WHITE }; });
  const ringAt = b => { const i = Math.max(1, BODY.findIndex(ring => ring[0] >= b)), [p, q] = [BODY[i - 1], BODY[i]], t = (b - p[0]) / (q[0] - p[0]); return p.map((v, k) => mix(v, q[k], t)); };
  /** A window on the body between two places along it and two turns. */
  const pane = (from, to, low, high) => { for (const side of SIDES) { const c = [low, low, high, high].map((turn, k) => { const [b, y, w, h] = ringAt(k === 0 || k === 3 ? from : to), a = turn * Math.PI / 180; return [side * Math.sin(a) * (w + .012), b, y + Math.cos(a) * (h + .012)]; }); face(c, [0, (from + to) / 2, ringAt(from)[1]], { color: PANE }); } };
  for (const [low, high] of [[4, 27], [33, 54]]) pane(1.03, 1.38, low, high);
  pane(1.52, 1.88, 40, 63); pane(1.98, 2.3, 44, 63);
  for (let b = 2.95; b < 6.6; b += .56) pane(b, b + .28, 57, 74);
  { const c = [[6.95, 57], [7.3, 57], [7.3, 108], [6.95, 108]].map(([b, turn]) => { const [, y, w, h] = ringAt(b), a = turn * Math.PI / 180; return [-Math.sin(a) * (w + .014), b, y + Math.cos(a) * (h + .014)]; }); face(c, [0, 7.1, 1.3], { color: SILVER }); }

  // Wings and tailplane: a dark front edge, with a light patch on the outer wings.
  const plane = (stations, side, edges) => {
    const cut = ([x, front, rear, y0, y1, t]) => { const c = rear - front, p = (share, up) => [side * x, front + c * share, mix(y0, y1, share) + up * t]; return [p(0, 0), p(.13, .34), p(.42, .5), p(1, .02), p(.42, -.42)]; };
    for (let i = 1; i < stations.length; i++) {
      const a = cut(stations[i - 1]), c = cut(stations[i]), middle = [0, 1, 2].map(n => (a[0][n] + a[3][n] + c[0][n] + c[3][n]) / 4);
      for (const [k, color] of [[0, edges[i - 1]], [1, WHITE], [2, SILVER], [3, BELLY], [4, BELLY]]) { const j = (k + 1) % 5; face([a[k], c[k], c[j], a[j]], middle, { color, open: k > 2 ? .7 : 1 }); }
    }
    const tip = cut(stations.at(-1)); face(tip, [0, tip[2][1], tip[2][2]], { color: WHITE });
  };
  for (const side of SIDES) { plane(WING, side, [SILVER, NAVY, CYAN, NAVY, NAVY]); plane(TAIL, side, [NAVY, NAVY]); }
  // The fin, flat, with the same dark edge.
  for (const side of SIDES) {
    const at = ([b, y]) => put(side * .05, b, y), middle = [8.75, 1.75], n = dir(side, 0, 0);
    FIN.forEach((p, k) => s.face([at(middle), at(p), at(FIN[(k + 1) % FIN.length])], n, { color: WHITE }));
    for (let k = 0; k < 3; k++) { const [p, q] = [FIN[k], FIN[k + 1]], to = ([b, y]) => [b + (middle[0] - b) * .13 + .03, y - .06]; s.face([p, q, to(q), to(p)].map(([b, y]) => put(side * .058, b, y)), n, { color: NAVY }); }
  }
  FIN.forEach((p, k) => { const q = FIN[(k + 1) % FIN.length]; face([[-.05, ...p], [.05, ...p], [.05, ...q], [-.05, ...q]], [0, 8.9, 1.9], { color: k < 3 ? NAVY : WHITE }); });

  // Engines under the wings, each with three pale blades around a red hub; wheels on pads with yellow blocks.
  const round = Array.from({ length: 9 }, (_, k) => k * 45);
  for (const side of SIDES) {
    const x = side * ENGINE.side, { high, front, rear, radius, blade } = ENGINE;
    tube(x, [[front, high, radius * .82, radius * .82], [front + .14, high, radius, radius], [front + .75, high - .02, radius, radius], [2.2, high - .1, radius * .86, radius * .84], [rear, high - .24, radius * .3, radius * .3]], round, i => ({ color: i < 3 ? SILVER : WHITE }), { color: '#4a5358' });
    tube(x, [[front - .24, high, .03, .03], [front - .1, high, .09, .09], [front + .02, high, .1, .1]], [0, 72, 144, 216, 288, 360], () => ({ color: RED }));
    for (let k = 0; k < 3; k++) {
      const a = (k * 120 + (side > 0 ? 18 : 48)) * Math.PI / 180, [c, d] = [Math.sin(a), Math.cos(a)], at = (r, w) => [x + c * r + d * w, front - .1, high + d * r - c * w];
      for (const way of [-1, 1]) for (const [r0, r1, w0, w1, color] of [[.05, .45, .045, .085, '#dcdcd6'], [.45, blade - .14, .085, .07, '#dcdcd6'], [blade - .14, blade, .07, .04, '#d98a7d']]) s.face([at(r0, -w0), at(r1, -w1), at(r1, w1), at(r0, w0)].map(p => put(...p)), dir(0, way, 0), { color });
    }
    const { b, radius: wheel, half: wide } = WHEEL, rim = Array.from({ length: 10 }, (_, k) => [Math.cos(k * Math.PI / 5) * wheel, Math.sin(k * Math.PI / 5) * wheel]);
    for (const way of [-1, 1]) { s.face(rim.map(([d, y]) => put(x + way * wide, b + d, wheel + y)), dir(way, 0, 0), { color: RUBBER }); s.face(rim.map(([d, y]) => put(x + way * (wide + .01), b + d * .45, wheel + y * .45)), dir(way, 0, 0), { color: STRUT }); }
    rim.forEach(([d, y], k) => { const [e, z] = rim[(k + 1) % 10]; s.face([put(x - wide, b + d, wheel + y), put(x + wide, b + d, wheel + y), put(x + wide, b + e, wheel + z), put(x - wide, b + e, wheel + z)], dir(0, d + e, y + z), { color: RUBBER }); });
    for (const way of [-1, 1]) box([x + way * .17 - .03, x + way * .17 + .03], [b - .03, b + .05], [wheel, high - .2], { color: STRUT, lid: false });
    box([x - .42, x + .42], [b - .55, b + .55], [-.3, .025], { color: PAD }); for (const way of [-1, 1]) box([x - .2, x + .2], [b + way * .3 - .06, b + way * .3 + .06], [.02, .14], { color: CHOCK });
  }
  box([-.04, .04], [8.72, 8.8], [.1, 1.05], { color: STRUT, lid: false }); box([-.05, .05], [8.65, 8.87], [-.02, .2], { color: RUBBER });

  // Its number on one wing, read from behind, and the red and blue circle on the other. Both lie on the slope of the wing's rear part.
  const top = (x, b) => { const i = Math.max(1, WING.findIndex(([d]) => d >= Math.abs(x))), t = (Math.abs(x) - WING[i - 1][0]) / (WING[i][0] - WING[i - 1][0]), [, f, r, y0, y1, thick] = WING[i - 1].map((v, k) => mix(v, WING[i][k], t)), share = (b - f) / (r - f); return mix(mix(y0, y1, .42) + thick * .5, y1 + thick * .02, (share - .42) / .58) + .014; };
  const flat = (points, color) => s.face(points.map(([x, b]) => put(x, b, top(x, b))), [0, 1, 0], { color });
  const stroke = ([x0, b0], [x1, b1], w = .045) => { const long = Math.hypot(x1 - x0, b1 - b0), [dx, db] = [(x1 - x0) / long * w, (b1 - b0) / long * w]; flat([[x0 - dx - db, b0 - db + dx], [x1 + dx - db, b1 + db + dx], [x1 + dx + db, b1 + db - dx], [x0 - dx + db, b0 - db - dx]], NAVY); };
  const SIGN = { H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]], L: [[[0, 1], [0, 0]], [[0, 0], [1, 0]]], 2: [[[0, 1], [1, 1]], [[1, 1], [1, .55]], [[1, .55], [0, 0]], [[0, 0], [1, 0]]], 0: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]], [[0, 0], [1, 0]]] };
  [...'HL2002'].forEach((sign, k) => { const x = -2.62 - k * .56, foot = 4.36, high = Math.min(.62, foot - 3.72); for (const [p, q] of SIGN[sign]) stroke(...[p, q].map(([d, y]) => [x - d * .34, foot - y * high])); });
  const disc = (from, to, radius) => Array.from({ length: 9 }, (_, k) => { const a = (from + (to - from) * k / 8) * Math.PI / 180; return [4.7 + Math.cos(a) * radius, 4.02 + Math.sin(a) * radius]; });
  flat(disc(0, 320, .37), '#f7f6f1'); flat(disc(180, 360, .3).map(([x, b]) => [x, b]), RED); flat(disc(0, 180, .3), BLUE);
  // A dark board under the nose tells about it.
  for (const x of [-.42, .42]) box([x - .03, x + .03], [-1.63, -1.57], [-.1, .6], { color: '#4b5356', lid: false });
  { const board = [[-.55, -1.72, .5], [.55, -1.72, .5], [.55, -1.4, .74], [-.55, -1.4, .74]]; face(board, [0, -1.3, .3], { color: '#3a4650' }); face(board, [0, -1.8, 1], { color: '#59646a' }); }
}

/** What nobody walks through; one can pass under the nose and the outer wings. */
export function aircraftSolids() {
  const solids = [], add = (id, points, minY, maxY) => solids.push({ id: `woonam_${id}`, polygon: points.map(([x, b]) => backAt(MIDDLE + x, b)), minY, maxY }), box = (id, [x0, x1], [b0, b1], low, high) => add(id, [[x0, b0], [x1, b0], [x1, b1], [x0, b1]], low, high);
  box('nose', [-.5, .5], [-.5, 1], 1.1, 2.15); box('front', [-.62, .62], [1, 2.6], .98, 2.4); box('cabin', [-.62, .62], [2.6, 6], .78, 2.35); box('rear', [-.46, .46], [6, 8], .8, 1.95); box('end', [-.24, .24], [8, 9.65], .95, 1.6);
  box('fin', [-.06, .06], [7.6, 9.75], 1.2, 2.84); box('tail', [-2.05, 2.05], [8.2, 9.42], 1.3, 1.5); box('tail_wheel', [-.07, .07], [8.64, 8.88], 0, 1.05); box('board', [-.55, .55], [-1.72, -1.4], 0, .74);
  for (const side of SIDES) {
    const wing = (id, from, to, low, high) => { const [a, c] = [from, to].map(k => WING[k]); add(`${id}_${side}`, [[side * a[0], a[1]], [side * c[0], c[1]], [side * c[0], c[2]], [side * a[0], a[2]]], low, high); };
    wing('wing_root', 0, 1, .68, 1.22); wing('wing', 1, 3, .74, 1.38); wing('wing_tip', 3, 5, 1, 1.54);
    const x = side * ENGINE.side; box(`engine_${side}`, [x - ENGINE.radius, x + ENGINE.radius], [ENGINE.front, ENGINE.rear], .76, 1.54); box(`propeller_${side}`, [x - .1, x + .1], [ENGINE.front - .2, ENGINE.front], ENGINE.high - ENGINE.blade, ENGINE.high + ENGINE.blade);
    box(`wheel_${side}`, [x - .2, x + .2], [WHEEL.b - .36, WHEEL.b + .36], 0, .95);
  }
  return solids;
}
/** Today's aircraft, as an obstacle. */
export const isOldAircraft = ({ id }) => id.startsWith('aircraft_');
