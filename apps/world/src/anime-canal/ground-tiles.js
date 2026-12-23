import * as pc from 'playcanvas';
import { CENTRAL_CANAL_COLORS } from '../campus-grounds.js';
import { groundPaint, KIND, placePaint, slabLevel } from './ground-kinds.js';
import { cutTriangles } from './lift-cut.js';
import { besidePond } from './pond-frame.js';

// Today's ground is some hundred and fifty flat pieces, each with a mesh and a
// material of its own. The look draws the same triangles as a few large tiles
// with one material; colour and kind travel with the vertices.

const TILE = 128;
const TOP = .62, BOTTOM = -.95;    // what reaches higher or deeper is no ground
const THIN = .075;                 // the sides of thinner slabs cannot be seen
const LEVEL = .55;                 // this share of a piece has to be level

// The planted bank between the flights of 본관's stairs lies higher than other ground.
const BANK = /^hall_grand_stair_(84905e|706d60|8a8172|989081)$/, BANK_GRASS = 'campus-material-neutral:#84905e';

const isCanalHedge = name => !!name?.endsWith(CENTRAL_CANAL_COLORS.hedge);

/** The top-level group a drawn part belongs to. */
function groupOf(entity, base) {
  let node = entity;
  while (node.parent && node.parent !== base) node = node.parent;
  return node.name ?? '';
}

/** Reads one mesh as loose triangles in campus coordinates (x east, y up, z south). */
function readTriangles({ mesh, node }) {
  const position = [], normal = [];
  let indices = [];
  mesh.getPositions(position); mesh.getNormals(normal);
  if (mesh.primitive[0].indexed) mesh.getIndices(indices); else indices = Array.from({ length: position.length / 3 }, (_, k) => k);
  const { data: m } = node.getWorldTransform(), out = new Float64Array(indices.length * 3), up = new Float32Array(indices.length / 3 * 3);
  for (let k = 0; k < indices.length; k++) {
    const at = indices[k] * 3, x = position[at], y = position[at + 1], z = position[at + 2];
    out[k * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[k * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[k * 3 + 2] = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
  }
  for (let t = 0; t < indices.length / 3; t++) {
    const a = t * 9, u = [out[a + 3] - out[a], out[a + 4] - out[a + 1], out[a + 5] - out[a + 2]], v = [out[a + 6] - out[a], out[a + 7] - out[a + 1], out[a + 8] - out[a + 2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n);
    // The mesh knows which side is out; the order of the corners may be mirrored.
    const at = indices[t * 3] * 3, x = normal[at] ?? 0, y = normal[at + 1] ?? 1, z = normal[at + 2] ?? 0;
    const out0 = m[0] * x + m[4] * y + m[8] * z, out1 = m[1] * x + m[5] * y + m[9] * z, out2 = -(m[2] * x + m[6] * y + m[10] * z);
    const side = n[0] * out0 + n[1] * out1 + n[2] * out2 < 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) up[t * 3 + i] = long ? side * n[i] : 0;
  }
  return { corners: out, normals: up, count: indices.length / 3 };      // normals are twice the area long
}

/**
 * Finds today's ground: which drawn parts belong to it, and their triangles.
 * `faces` holds x, y, z of three corners, the row in `paints`, and the outward side.
 */
export function collectGround(base) {
  const pieces = [], hedges = [], paints = [], known = new Map(), corners = [], tags = [], normals = [];
  const tagOf = paint => {
    const key = `${paint.kind}:${paint.paint}`;
    if (!known.has(key)) { known.set(key, paints.length); paints.push(paint); }
    return known.get(key);
  };
  base.forEach(entity => {
    if (!entity.render) return;
    for (const instance of entity.render.meshInstances) {
      const { center: c, halfExtents: h } = instance.aabb;
      const bank = BANK.test(entity.name);
      if (!bank && (c.y + h.y > TOP || c.y - h.y < BOTTOM)) continue;
      if (isCanalHedge(instance.material?.name)) { hedges.push(instance); continue; }
      const group = groupOf(entity, base), paint = groundPaint(bank ? BANK_GRASS : instance.material?.name, group);
      if (!paint || instance.mesh.primitive[0].type !== pc.PRIMITIVE_TRIANGLES) continue;
      const read = readTriangles(instance), thin = h.y * 2 < THIN;
      let level = 0, all = 0;
      for (let t = 0; t < read.count; t++) {
        const n = read.normals.subarray(t * 3, t * 3 + 3), size = Math.hypot(n[0], n[1], n[2]);
        all += size;
        if (n[1] > size * .8) level += size;
      }
      if (!all || (!bank && level < all * (thin ? .3 : LEVEL))) continue;
      const tag = tagOf(paint), flat = slabLevel(group), other = placePaint(group, besidePond);
      for (let t = 0; t < read.count; t++) {
        const n = read.normals.subarray(t * 3, t * 3 + 3), size = Math.hypot(n[0], n[1], n[2]);
        if (size < 1e-7 || n[1] < -size * .5 || (thin && n[1] < size * .5)) continue;
        for (let k = 0; k < 9; k++) corners.push(flat !== null && k % 3 === 1 ? flat : read.corners[t * 9 + k]);
        for (let k = 0; k < 3; k++) normals.push(n[k] / size);
        const at = t * 9, own = other?.((read.corners[at] + read.corners[at + 3] + read.corners[at + 6]) / 3, (read.corners[at + 2] + read.corners[at + 5] + read.corners[at + 8]) / 3);
        tags.push(own ? tagOf(own) : tag);
      }
      pieces.push(instance);
    }
  });
  return { pieces, hedges, paints, faces: { count: tags.length, corners: Float32Array.from(corners), tags: Uint16Array.from(tags), normals: Float32Array.from(normals) } };
}

const byte = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
/** Four bytes for one paint: colour as in the table, and the kind, which the shader reads back as a whole number. */
export function paintBytes({ kind, paint }) {
  const rgb = typeof paint === 'string' ? [1, 3, 5].map(i => parseInt(paint.slice(i, i + 2), 16))
    : paint.map(v => byte(v ** (1 / 2.2)));                 // the engine turns colours into linear light; plain numbers must survive that
  return [...rgb, kind * 16 + 8];
}

const BATCH = 512, PIECES = 3000;      // triangles taken from today's ground, and pieces joined, per step

/** Builds the tiles. `field` is the height field the triangles are cut along, or null for the flat campus. */
export function* groundTiles(device, { faces, paints }, field) {
  // One number per piece names both the paint and the side it shows.
  const looks = [], names = new Map(), tiles = new Map();
  for (let from = 0; from < faces.count; from += BATCH) {
    const count = Math.min(BATCH, faces.count - from), tag = new Float32Array(count * 3), places = new Float64Array(count * 6), corners = faces.corners.subarray(from * 9, (from + count) * 9);
    for (let t = 0; t < count; t++) {
      const face = from + t, n = Array.from(faces.normals.subarray(face * 3, face * 3 + 3), v => Math.round(v * 127)), key = `${faces.tags[face]}:${n}`;
      if (!names.has(key)) { names.set(key, looks.length); looks.push({ normal: [n[0], n[1], -n[2], 0], paint: paintBytes(paints[faces.tags[face]]) }); }
      for (let k = 0; k < 3; k++) {
        tag[t * 3 + k] = names.get(key);
        places[(t * 3 + k) * 2] = corners[t * 9 + k * 3]; places[(t * 3 + k) * 2 + 1] = corners[t * 9 + k * 3 + 2];
      }
    }
    const whole = { streams: [{ data: corners, size: 3 }, { data: tag, size: 1 }], indices: Uint32Array.from({ length: count * 3 }, (_, k) => k), places };
    const { streams: [{ data: at }, { data: look }], indices } = (field && cutTriangles(whole, field)) || whole;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
      const key = `${Math.floor((at[a] + at[b] + at[c]) / 3 / TILE)},${Math.floor((at[a + 2] + at[b + 2] + at[c + 2]) / 3 / TILE)}`;
      let tile = tiles.get(key);
      if (!tile) tiles.set(key, tile = { at: [], look: [] });
      tile.at.push(at[a], at[a + 1], at[a + 2], at[b], at[b + 1], at[b + 2], at[c], at[c + 1], at[c + 2]);
      tile.look.push(Math.round(look[indices[t]]));
    }
    yield;
  }
  const meshes = [];
  let whole = false;
  try {
    for (const { at, look } of tiles.values()) {
      // The top layer first: what it covers is then thrown away before it is painted.
      const height = t => Math.max(at[t * 9 + 1], at[t * 9 + 4], at[t * 9 + 7]);
      const sorted = look.map((_, t) => [height(t), t]).sort((p, q) => q[0] - p[0]);
      const order = new Map(), position = [], normal = [], color = [], index = [];
      const put = (k, own, name) => {
        const key = `${at[k]},${at[k + 1]},${at[k + 2]},${name}`;
        let to = order.get(key);
        if (to === undefined) {
          to = order.size; order.set(key, to);
          position.push(at[k], at[k + 1], -at[k + 2]); normal.push(...own.normal); color.push(...own.paint);
        }
        return to;
      };
      for (const [done, [, t]] of sorted.entries()) {
        if (done % PIECES === PIECES - 1) yield;
        const [a, b, c] = [t * 9, t * 9 + 3, t * 9 + 6], own = looks[look[t]], n = own.normal;
        const e = [at[b] - at[a], at[b + 1] - at[a + 1], at[a + 2] - at[b + 2]], f = [at[c] - at[a], at[c + 1] - at[a + 1], at[a + 2] - at[c + 2]];
        const facing = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
        index.push(put(a, own, look[t]), ...(facing < 0 ? [c, b] : [b, c]).map(k => put(k, own, look[t])));
      }
      const mesh = new pc.Mesh(device);
      meshes.push(mesh);
      mesh.setPositions(position);
      mesh.setVertexStream(pc.SEMANTIC_NORMAL, Int8Array.from(normal), 4, position.length / 3, pc.TYPE_INT8, true);
      mesh.setColors32(Uint8Array.from(color));
      mesh.setIndices(order.size > 65535 ? Uint32Array.from(index) : Uint16Array.from(index));
      mesh.update();
      yield;
    }
    whole = true;
    return meshes;
  } finally { if (!whole) for (const mesh of meshes) mesh.destroy(); }
}

export { KIND };
