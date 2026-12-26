// Bodies and wings of aircraft as faces of a shell: 우남호 beside 본관 (aircraft.js) and the small
// trainer of the school next door (side-yard.js). `x` runs along a line from its `middle`, `b` away
// from the line; an aircraft points against `b`, and heights count from the ground under it.

const WHITE = '#eceeed', SILVER = '#d5dadb', BELLY = '#bcc3c6';
export const mix = (a, b, t) => a + (b - a) * t;

export function airframe(s, line, middle) {
  const { along, out } = line, put = (x, b, y) => { const p = line.at(middle + x, b); return [p.x, y, p.z]; }, dir = (x, b, y) => { const long = Math.hypot(x, b, y) || 1; return [(along.x * x + out.x * b) / long, y / long, (along.z * x + out.z * b) / long]; };
  /** A face through [x, b, y] corners that looks away from `inside`. */
  const face = (points, inside, look) => {
    const [p, q, r] = points, a = q.map((v, i) => v - p[i]), c = points.at(-1).map((v, i) => v - p[i]), n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
    const sign = n.reduce((sum, v, i) => sum + v * ((p[i] + q[i] + r[i]) / 3 - inside[i]), 0) < 0 ? -1 : 1;
    s.face(points.map(([x, b, y]) => put(x, b, y)), dir(...n.map(v => v * sign)), look);
  };
  const box = (us, bs, ys, look) => s.box(line, us.map(u => middle + u), bs, ys, look);
  /** A round body along `b` through rings of [b, height, half width, half height], corners at the given turns; `paint` colours span and segment. */
  const tube = (axis, rings, turns, paint, close = null) => {
    const rad = turns.map(turn => turn * Math.PI / 180), at = ([b, y, w, h], a) => put(axis + Math.sin(a) * w, b, y + Math.cos(a) * h), normal = ([, , w, h], a) => dir(Math.sin(a) * h, 0, Math.cos(a) * w);
    for (let i = 1; i < rings.length; i++) for (let k = 1; k < rad.length; k++) {
      const [p, q] = [rings[i - 1], rings[i]], [a, c] = [rad[k - 1], rad[k]], look = paint(i, k);
      if (look) s.face([at(p, a), at(q, a), at(q, c), at(p, c)], [normal(p, a), normal(q, a), normal(q, c), normal(p, c)], look);
    }
    if (close) s.face(rad.slice(1).map(a => at(rings[0], a)), dir(0, -1, 0), close);
  };
  /** A wing or tailplane through [distance from the middle, b of the front edge, of the rear edge, height of both, thickness], with a colour for each front edge. */
  const plane = (stations, side, edges) => {
    const cut = ([x, front, rear, y0, y1, t]) => { const c = rear - front, p = (share, up) => [side * x, front + c * share, mix(y0, y1, share) + up * t]; return [p(0, 0), p(.13, .34), p(.42, .5), p(1, .02), p(.42, -.42)]; };
    for (let i = 1; i < stations.length; i++) {
      const a = cut(stations[i - 1]), c = cut(stations[i]), inside = [0, 1, 2].map(n => (a[0][n] + a[3][n] + c[0][n] + c[3][n]) / 4);
      for (const [k, color] of [[0, edges[i - 1]], [1, WHITE], [2, SILVER], [3, BELLY], [4, BELLY]]) { const j = (k + 1) % 5; face([a[k], c[k], c[j], a[j]], inside, { color, open: k > 2 ? .7 : 1 }); }
    }
    const tip = cut(stations.at(-1)); face(tip, [0, tip[2][1], tip[2][2]], { color: WHITE });
  };
  return { put, dir, face, box, tube, plane };
}
