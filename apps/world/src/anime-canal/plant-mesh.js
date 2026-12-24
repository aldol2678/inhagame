import * as pc from 'playcanvas';
import { HEDGE_LENGTH, PLANT_SHAPES, lumpsOf } from './plant-shapes.js';

// Leaf clouds: each pad is a dark core wrapped in leaf cards that always face
// the camera but borrow the smooth normal of the pad. That gives round volumes
// and a brushed outline for two triangles per card.

const NEEDLES = [[0, 0], [.5, .5]], TILE = Object.freeze({ needle: NEEDLES, strand: NEEDLES, broad: [[.5, 0]] });
const SOLID = [.711, .414];                        // a spot of the brush picture inside one leaf: no gaps, even tone
export const PART = Object.freeze({ card: 0, core: 1, bark: 2, solid: 3, gloss: 4 });
/** A plant is drawn whole near the eye, with fewer and larger leaves further on, and as a few lumps far away. */
export const LEVELS = Object.freeze(['near', 'middle', 'distant']);

const rand = seed => { const v = Math.sin(seed * 91.345 + 47.853) * 47453.5453; return v - Math.floor(v); };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Collects vertices for card, core and bark parts of one plant shape. */
export class PlantMesh {
  positions = []; normals = []; card = []; part = []; indices = [];
  vertex(p, n, card, part) {
    this.positions.push(...p); this.normals.push(...n); this.card.push(...card); this.part.push(...part);
    return this.positions.length / 3 - 1;
  }
  cardAt(p, n, size, tile, { light = 1, seed = 0, sway = 1, turn = 0, stretch = 1 } = {}) {
    const [u, v] = tile, pad = .012, flip = rand(seed + .7) > .5, c = Math.cos(turn), s = Math.sin(turn);
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
      const px = x * size * stretch, py = y * size;
      return this.vertex(p, n, [px * c - py * s, px * s + py * c,
        u + pad + (flip ? 1 - x : 1 + x) * .5 * (.5 - pad * 2), v + pad + (1 - y) * .5 * (.5 - pad * 2)], [PART.card, light, rand(seed), sway]);
    });
    this.indices.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }
  /** `leafy` cores are lit like leaves instead of showing the dark inside; `below` shortens the lower half, so hanging leaves cover it. */
  core([x, y, z, r, v], rings, segments, light, leafy = false, below = 1) {
    const rows = [], fill = leafy ? .92 : .80;
    for (let i = 0; i <= rings; i++) {
      const phi = Math.PI * i / rings, row = [];
      for (let k = 0; k < segments; k++) {
        const a = k / segments * Math.PI * 2 + i * .4, n = [Math.sin(phi) * Math.cos(a), Math.cos(phi), Math.sin(phi) * Math.sin(a)];
        row.push(this.vertex([x + n[0] * r * fill, y + n[1] * v * (fill - .06) * (n[1] < 0 ? below : 1), z + n[2] * r * fill], n, leafy ? [0, 0, ...SOLID] : [0, 0, 0, 0], [leafy ? PART.card : PART.core, light, .5, .4]));
      }
      rows.push(row);
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < segments; k++) {
      const a = rows[i][k], b = rows[i][(k + 1) % segments], c = rows[i + 1][(k + 1) % segments], d = rows[i + 1][k];
      if (i > 0) this.indices.push(a, b, c);
      if (i < rings - 1) this.indices.push(a, c, d);
    }
  }
  tube(points, segments = 6) {
    const rows = points.map(([x, y, z, r], i) => Array.from({ length: segments }, (_, k) => {
      const a = k / segments * Math.PI * 2, n = [Math.cos(a), 0, Math.sin(a)];
      return this.vertex([x + n[0] * r, y, z + n[2] * r], n, [0, 0, k / segments, y * .4], [PART.bark, .6, .5, i / points.length * .25]);
    }));
    for (let i = 1; i < rows.length; i++) for (let k = 0; k < segments; k++) {
      const a = rows[i - 1][k], b = rows[i - 1][(k + 1) % segments], c = rows[i][(k + 1) % segments], d = rows[i][k];
      this.indices.push(a, c, b, a, d, c);
    }
  }
  /** A flat face of stone or painted wood, `outward` telling its front. Without a colour it takes that of its plant. */
  plane(points, outward, { color = null, light = 1, part = PART.solid, shine = .5 } = {}) {
    const [u, v] = [points[1], points[2]].map(p => p.map((c, i) => c - points[0][i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const long = Math.hypot(...n) * (n[0] * outward[0] + n[1] * outward[1] + n[2] * outward[2] < 0 ? -1 : 1) || 1, own = color ? parseInt(color.slice(1), 16) : 0;
    const ids = points.map((p, i) => this.vertex(p, n.map(c => c / long), [0, 0, own, 0], [part, Array.isArray(light) ? light[i] : light, shine, 0]));
    for (let i = 2; i < ids.length; i++) this.indices.push(ids[0], ids[i - 1], ids[i]);
  }
  /** A box without its underside. */
  slab([x0, x1], [y0, y1], [z0, z1], color) {
    this.plane([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], { color });
    for (const [side, z] of [[-1, z0], [1, z1]]) this.plane([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, side], { color });
    for (const [side, x] of [[-1, x0], [1, x1]]) this.plane([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [side, 0, 0], { color });
  }
  /** Raises every point by the ground under it. Only for plants drawn at the origin. */
  settle(groundAt) {
    for (let i = 0; i < this.positions.length; i += 3) this.positions[i + 1] += groundAt(this.positions[i], -this.positions[i + 2]);
    return this;
  }
  build(device) {
    const mesh = new pc.Mesh(device);
    mesh.setPositions(this.positions); mesh.setNormals(this.normals);
    mesh.setVertexStream(pc.SEMANTIC_ATTR8, this.card, 4);
    mesh.setVertexStream(pc.SEMANTIC_ATTR9, this.part, 4);
    mesh.setIndices(this.indices);
    mesh.update();
    return mesh;
  }
}

/** One clipped length of hedge, long along x: a box in the green of its inner leaves, brushed over with bright ones that hide its edges. */
function hedgeMesh(mesh, leafCards, level) {
  const half = HEDGE_LENGTH / 2, wide = .21, high = .46, leafy = level === 'distant', inset = leafy ? 0 : .035;
  const point = (x, y, z, n) => mesh.vertex([x - Math.sign(x) * inset, y && y - inset, z - Math.sign(z) * inset], n, [0, 0, ...SOLID], [PART.card, y / high * (leafy ? 1 : .45), .5, 0]);
  const face = (corners, n) => { const [a, b, c, d] = corners.map(p => point(...p, n)); mesh.indices.push(a, b, c, a, c, d); };
  for (const side of [-1, 1]) face([[-half, 0, side * wide], [half, 0, side * wide], [half, high, side * wide], [-half, high, side * wide]], [0, .25, side]);
  face([[-half, high, -wide], [half, high, -wide], [half, high, wide], [-half, high, wide]], [0, 1, 0]);
  if (leafy) return mesh;
  const count = Math.round(leafCards * (level === 'near' ? 1.5 : .6)), size = level === 'near' ? .20 : .28;
  for (let i = 0; i < count; i++) {
    const row = i % 5, side = [-1, 1, 0, -1, 1][row], x = ((i + rand(i)) / count * 2 - 1) * half, y = [.16, .16, high, high - .10, high - .10][row] + (rand(i + .3) - .5) * .10;
    mesh.cardAt([x, y, side * wide * (row > 2 ? .9 : 1.05)], side ? [0, .55, side * .83] : [0, 1, 0], size * (.85 + rand(i + .9) * .3), TILE.broad[0],
      { light: .25 + y / high * .75, seed: i, sway: .2, turn: (rand(i + 2) - .5) * .9, stretch: .9 });
  }
  return mesh;
}

/** Boulders with flat, broken faces, half sunk into the ground. */
function stoneMesh(mesh, level) {
  const { pads } = PLANT_SHAPES.stones, sides = { near: 6, middle: 5, distant: 4 }[level], outline = level === 'near' ? [[1, -.55], [.95, .56], [.56, 1]] : [[1.05, -.45], [.66, 1]];
  (level === 'distant' ? pads.slice(0, 5) : pads).forEach(([x, y, z, r, v], i) => {
    const high = y + v, rows = outline.map(([wide, up], row) => Array.from({ length: sides }, (_, k) => {
      const a = (k + rand(i * 7 + k) * .6) / sides * Math.PI * 2, d = r * wide * (.86 + rand(i * 31 + row * 11 + k) * .28);
      return [x + Math.cos(a) * d, high * (up + (row ? (rand(i * 17 + row * 5 + k) - .5) * .26 : 0)), z + Math.sin(a) * d];
    }));
    const top = rows.length - 1, lit = rows.map((_, row) => [.35, .8, 1][row === top ? 2 : row]), out = ([px, py, pz]) => [px - x, py - high * .3, pz - z];
    for (let row = 0; row < top; row++) for (let k = 0; k < sides; k++) {
      const [a, b] = [rows[row][k], rows[row][(k + 1) % sides]], [c, d] = [rows[row + 1][(k + 1) % sides], rows[row + 1][k]];
      mesh.plane([a, b, c], out(a), { light: [lit[row], lit[row], lit[row + 1]] });
      mesh.plane([a, c, d], out(a), { light: [lit[row], lit[row + 1], lit[row + 1]] });
    }
    mesh.plane(rows[top], [0, 1, 0]);
  });
  return mesh;
}

export function plantMesh(kind, { leafCards, coreRings, level = 'near' }) {
  const { pads: own, trunk, leaf, card, many } = PLANT_SHAPES[kind], mesh = new PlantMesh(), tiles = TILE[leaf];
  if (kind === 'hedge') return hedgeMesh(mesh, leafCards, level);
  if (kind === 'stones') return stoneMesh(mesh, level);
  const near = level === 'near', distant = level === 'distant', pads = distant ? lumpsOf(own, 3) : own, hanging = leaf === 'strand', broad = leaf === 'broad';
  const low = Math.min(...pads.map(p => p[1])), high = Math.max(...pads.map(p => p[1]));
  pads.forEach((pad, index) => {
    const [x, y, z, r, v] = pad, height = high > low ? (y - low) / (high - low) : .7;
    mesh.core(pad, near ? coreRings : 2, near && coreRings > 2 ? 7 : 5, height, distant, hanging && !distant ? .3 : 1);
    const count = distant ? (own.length > 1 ? 6 : 0) : Math.max(near ? 5 : 4, Math.round(leafCards * many * (near ? 1 : .42) * r * r));
    for (let i = 0; i < count; i++) {
      // Fewer cards below: the flat, dark underside is what reads as clipped.
      const t = (i + .5) / count, ny = 1 - t * (hanging ? 1.3 : 1.62), flat = Math.sqrt(Math.max(0, 1 - ny * ny)), a = i * GOLDEN + index * 1.7;
      const n = [flat * Math.cos(a), ny, flat * Math.sin(a)], seed = index * 97 + i + pads.length * 13;
      const size = distant ? Math.min(r, v * 1.5) * (.58 + rand(seed + 3) * .16) : .37 * card * (near ? 1 : 1.36) * (.82 + rand(seed + 3) * .36) * (.72 + r * .30);
      const place = distant ? .62 : .84;
      mesh.cardAt([x + n[0] * r * place, y + n[1] * v * (place + .02), z + n[2] * r * place], n, size, tiles[i % tiles.length],
        { light: height, seed, turn: hanging ? 0 : (rand(seed + 9) - .5) * (broad ? 3 : .9), stretch: hanging ? .52 : broad ? 1 : 1.28, sway: hanging ? 1.6 : 1 });
    }
  });
  if (!trunk.length) return mesh;
  mesh.tube(near ? trunk : distant ? [trunk[0], trunk.at(-1)] : trunk.filter((_, i) => i % 2 === 0), near ? 6 : distant ? 3 : 4);
  if (near) for (const [x, y, z, r] of pads) {
    if (Math.hypot(x, z) < .3) continue;
    const from = Math.max(.35, y - .62), k = trunk.findIndex(p => p[1] > from), base = trunk[Math.max(0, k - 1)] ?? trunk.at(-1);
    mesh.tube([[base[0], from, base[2], .07], [x * .55, y - .30, z * .55, .055], [x * .86, y - .08, z * .86, .03 + r * .01]], 3);
  }
  return mesh;
}
