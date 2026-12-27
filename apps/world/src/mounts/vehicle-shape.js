// Shapes for the campus mounts, made by code. Everything of one vehicle goes into one
// list of triangles with its paint in the corners, so a vehicle is one draw and one
// material however many parts it has. No engine in here: node can measure the shapes.
// Units are the world's (1 is about 2 m); y is up, +z is ahead, the ground is y = 0.

export const PAINT = Object.freeze({
  mint: '#43b7a6', mintDeep: '#2b8f86', sky: '#5b9bd9', navy: '#33589a', cream: '#f4ecd8', white: '#f7f6f0',
  coral: '#ef7d5e', tan: '#b9794f', tyre: '#353b46', rubber: '#454c59', steel: '#c3cad0', iron: '#7d8794',
  lamp: '#fff4cf', tail: '#d2463a', amber: '#f2a541', screen: '#27405c', cushion: '#e9d3ad', cane: '#d9a878',
  cherry: '#d9574c', cherryDeep: '#a83e3b'
});

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const range = many => Array.from({ length: many }, (_, i) => i);

export class VehicleShape {
  constructor() { this.positions = []; this.normals = []; this.colors = []; this.indices = []; this.frame = null; }
  get triangles() { return this.indices.length / 3; }

  /** Draws in a frame of its own: turned by `pitch` degrees around x, then moved to `at`. */
  inside({ at = [0, 0, 0], pitch = 0 }, draw) {
    const before = this.frame, c = Math.cos(pitch * Math.PI / 180), s = Math.sin(pitch * Math.PI / 180);
    const turn = ([x, y, z]) => [x, y * c - z * s, y * s + z * c];
    this.frame = { point: p => { const q = turn(p).map((v, i) => v + at[i]); return before ? before.point(q) : q; }, normal: n => before ? before.normal(turn(n)) : turn(n) };
    draw(); this.frame = before;
    return this;
  }

  vertex(point, normal, color) {
    const p = this.frame ? this.frame.point(point) : point, n = unit(this.frame ? this.frame.normal(normal) : normal);
    // Painted light, as on the houses of the campus: what looks down is cooler and darker, and so is what is close to the road.
    const under = Math.max(0, -n[1]), low = Math.max(0, 1 - p[1] / .16) * .16;
    const tint = [1 - under * .34 - low, 1 - under * .28 - low * .9, 1 - under * .14 - low * .6];
    this.positions.push(...p); this.normals.push(...n);
    this.colors.push(...rgb(color).map((v, i) => Math.round(v * tint[i])), 255);
    return this.positions.length / 3 - 1;
  }

  /** A triangle that faces the way its corners do. */
  face(a, b, c) {
    const at = i => this.positions.slice(i * 3, i * 3 + 3), out = i => this.normals.slice(i * 3, i * 3 + 3);
    const n = cross(sub(at(b), at(a)), sub(at(c), at(a)));
    if (Math.hypot(...n) < 1e-9) return;
    const facing = dot(n, out(a)) + dot(n, out(b)) + dot(n, out(c));
    this.indices.push(...(facing < 0 ? [a, c, b] : [a, b, c]));
  }

  /** A flat outline of three or more corners, going round. */
  flat(points, normal, color) {
    const ids = points.map(p => this.vertex(p, normal, color));
    for (let i = 1; i + 1 < ids.length; i++) this.face(ids[0], ids[i], ids[i + 1]);
  }

  /** Joins rows of [point, normal]; `ring` closes each row, `loop` joins the last row with the first. */
  weave(rows, color, { ring = true, loop = false } = {}) {
    const ids = rows.map((row, r) => row.map(([p, n]) => this.vertex(p, n, typeof color === 'function' ? color(r) : color)));
    for (let r = 0; r < ids.length - (loop ? 0 : 1); r++) {
      const a = ids[r], b = ids[(r + 1) % ids.length];
      for (let k = 0; k < a.length - (ring ? 0 : 1); k++) { const j = (k + 1) % a.length; this.face(a[k], a[j], b[j]); this.face(a[k], b[j], b[k]); }
    }
  }

  /** A box with soft edges: flat sides, and a bevel of width `soft` that catches the light. */
  block([x, y, z], [w, h, d], color, soft = .02) {
    const b = Math.min(soft, w / 2.01, h / 2.01, d / 2.01), W = w / 2, H = h / 2;
    const around = inset => [
      [[W - inset, H - b, 0], [1, 0, 0]], [[W - b, H - inset, 0], [0, 1, 0]], [[b - W, H - inset, 0], [0, 1, 0]], [[inset - W, H - b, 0], [-1, 0, 0]],
      [[inset - W, b - H, 0], [-1, 0, 0]], [[b - W, inset - H, 0], [0, -1, 0]], [[W - b, inset - H, 0], [0, -1, 0]], [[W - inset, b - H, 0], [1, 0, 0]]
    ];
    const row = (depth, inset, end) => around(inset).map(([p, n]) => [[p[0] + x, p[1] + y, z + depth], end ? [0, 0, end] : n]);
    this.weave([row(-d / 2, b, -1), row(b - d / 2, 0, 0), row(d / 2 - b, 0, 0), row(d / 2, b, 1)], color);
    for (const end of [-1, 1]) this.flat(row(end * d / 2, b, end).map(([p]) => p), [0, 0, end], color);
  }

  /** A round bar through points; `radius` may be one number or one for each point. */
  tube(points, radius, color, sides = 6, { flat = 1 } = {}) {
    const size = i => Array.isArray(radius) ? radius[i] : radius, last = points.length - 1;
    const along = points.map((p, i) => unit(sub(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)])));
    let side = Math.abs(along[0][0]) < .9 ? [1, 0, 0] : [0, 0, 1];
    const rows = points.map((p, i) => {
      side = unit(sub(side, along[i].map(v => v * dot(side, along[i]))));
      const up = cross(along[i], side), own = side;
      return range(sides).map(k => { const a = (k + .5) / sides * Math.PI * 2, n = own.map((v, j) => v * Math.cos(a) + up[j] * Math.sin(a) / flat); return [p.map((v, j) => v + size(i) * (own[j] * Math.cos(a) + up[j] * Math.sin(a) * flat)), n]; });
    });
    this.weave(rows, color);
    for (const [row, way] of [[rows[0], -1], [rows[last], 1]]) this.flat(row.map(([p]) => p), along[way < 0 ? 0 : last].map(v => v * way), color);
  }

  /** A ring around the x axis (a tyre, a rim, a steering wheel): `wide` is its share of thickness across. */
  ring([x, y, z], radius, thick, color, { segments = 18, sides = 6, wide = 1, from = 0, to = 360 } = {}) {
    const whole = to - from >= 360, many = whole ? segments : segments + 1;
    const rows = range(many).map(i => {
      const a = (from + (to - from) * i / segments) * Math.PI / 180, out = [0, Math.sin(a), Math.cos(a)];
      return range(sides).map(k => { const b = k / sides * Math.PI * 2, c = Math.cos(b), s = Math.sin(b); return [[x + s * thick * wide, y + out[1] * (radius + c * thick), z + out[2] * (radius + c * thick)], [s / wide, out[1] * c, out[2] * c]]; });
    });
    this.weave(rows, color, { loop: whole });
  }

  /** Something turned around the x axis: a list of [x, radius] from left to right, with flat steps between them. */
  turned([x, y, z], profile, color, segments = 14) {
    for (let i = 0; i + 1 < profile.length; i++) {
      const [[x0, r0], [x1, r1]] = [profile[i], profile[i + 1]], n = unit([r0 - r1, x1 - x0]);
      const row = (dx, r) => range(segments).map(k => { const a = k / segments * Math.PI * 2; return [[x + dx, y + Math.sin(a) * r, z + Math.cos(a) * r], [n[0], Math.sin(a) * n[1], Math.cos(a) * n[1]]]; });
      this.weave([row(x0, r0), row(x1, r1)], Array.isArray(color) ? color[i] : color);
    }
  }

  /** A soft skin over rows of points that all go round the same way; `caps` closes its ends, `inward` shows its inner side. */
  skin(rows, color, { ring = true, caps = true, inward = false } = {}) {
    const many = rows[0].length, sum = rows.map(row => row.map(() => [0, 0, 0]));
    const middle = row => [0, 1, 2].map(c => row.reduce((total, p) => total + p[c], 0) / many);
    for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < many - (ring ? 0 : 1); k++) {
      const j = (k + 1) % many, a = rows[r][k], b = rows[r][j], c = rows[r + 1][j], d = rows[r + 1][k];
      let n = cross(sub(c, a), sub(d, b));
      const out = sub([0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4), [0, 1, 2].map(i => (middle(rows[r])[i] + middle(rows[r + 1])[i]) / 2));
      if (dot(n, out) < 0) n = n.map(v => -v);
      for (const [row, point] of [[r, k], [r, j], [r + 1, j], [r + 1, k]]) for (let i = 0; i < 3; i++) sum[row][point][i] += n[i];
    }
    this.weave(rows.map((row, r) => row.map((p, k) => [p, unit(inward ? sum[r][k].map(v => -v) : sum[r][k])])), color, { ring });
    if (caps) for (const [end, next] of [[0, 1], [rows.length - 1, rows.length - 2]]) this.flat(rows[end], unit(sub(middle(rows[end]), middle(rows[next]))), typeof color === 'function' ? color(end) : color);
  }

  /** An egg: its middle and its half sizes. */
  ball([x, y, z], [rx, ry, rz], color, { sides = 10, rows = 6 } = {}) {
    this.weave(range(rows + 1).map(r => {
      const down = r / rows * Math.PI, wide = Math.sin(down), up = Math.cos(down);
      return range(sides).map(k => { const a = k / sides * Math.PI * 2, c = Math.cos(a) * wide, s = Math.sin(a) * wide; return [[x + c * rx, y + up * ry, z + s * rz], [c / rx, up / ry, s / rz]]; });
    }), color);
  }

  /** A steering wheel that looks along z, leaning by `pitch`. */
  steering({ x, y, z, radius, pitch }) {
    this.inside({ at: [x, y, z], pitch }, () => {
      // The ring stands across z, while ring() goes round x, so it is laid by hand.
      const around = range(16).map(k => { const a = k / 16 * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
      this.weave(around.map(([c, s]) => range(6).map(k => { const b = k / 6 * Math.PI * 2, r = radius + Math.cos(b) * .013; return [[c * r, s * r, Math.sin(b) * .013], [c * Math.cos(b), s * Math.cos(b), Math.sin(b)]]; })), PAINT.tyre, { loop: true });
      both(side => this.block([side * radius / 2, 0, 0], [radius, .02, .01], PAINT.iron, .003));
      this.block([0, -radius / 2, 0], [.02, radius, .01], PAINT.iron, .003);
      this.block([0, 0, -.004], [.06, .05, .024], PAINT.cream, .01);
    });
  }
}

/** Points on a smooth way through the given ones. */
export function bend(points, steps = 4) {
  const at = i => points[Math.max(0, Math.min(points.length - 1, i))], way = [];
  for (let i = 0; i + 1 < points.length; i++) for (let s = 0; s < steps; s++) {
    const t = s / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    way.push(b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  return [...way, points.at(-1)];
}
export const both = draw => { draw(-1); draw(1); };
