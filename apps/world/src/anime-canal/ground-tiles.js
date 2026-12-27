import * as pc from 'playcanvas';
import { CENTRAL_CANAL_COLORS } from '../campus-grounds.js';
import { groundPaint, KIND, leftOut, placePaint, slabLevel } from './ground-kinds.js';
import { hiddenBetween } from './ground-layers.js';
import { cutTriangles } from './lift-cut.js';
import { besidePond } from './pond-frame.js';

// Today's ground is some hundred and fifty flat pieces, each with a mesh and a
// material of its own. The look draws the same triangles as a few large tiles
// with one material; colour and kind travel with the vertices.

const TILE = 64;
const TOP = .62, BOTTOM = -.95;    // what reaches higher or deeper is no ground
const THIN = .075;                 // the sides of thinner slabs cannot be seen
const LEVEL = .55;                 // this share of a piece has to be level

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
      if (c.y + h.y > TOP || c.y - h.y < BOTTOM) continue;
      if (isCanalHedge(instance.material?.name)) { hedges.push(instance); continue; }
      const group = groupOf(entity, base);
      if (leftOut(group)) { pieces.push(instance); continue; }
      const paint = groundPaint(instance.material?.name, group);
      if (!paint || instance.mesh.primitive[0].type !== pc.PRIMITIVE_TRIANGLES) continue;
      const read = readTriangles(instance), thin = h.y * 2 < THIN;
      let level = 0, all = 0;
      for (let t = 0; t < read.count; t++) {
        const n = read.normals.subarray(t * 3, t * 3 + 3), size = Math.hypot(n[0], n[1], n[2]);
        all += size;
        if (n[1] > size * .8) level += size;
      }
      if (!all || level < all * (thin ? .3 : LEVEL)) continue;
      const tag = tagOf(paint), flat = slabLevel(group), other = placePaint(group, besidePond);
      for (let t = 0; t < read.count; t++) {
        const n = read.normals.subarray(t * 3, t * 3 + 3), size = Math.hypot(n[0], n[1], n[2]);
        if (size < 1e-7 || n[1] < -size * .5 || (thin && n[1] < size * .5)) continue;
        for (let k = 0; k < 9; k++) corners.push(flat !== null && k % 3 === 1 ? flat : read.corners[t * 9 + k]);
        for (let k = 0; k < 3; k++) normals.push(n[k] / size);
        const at = t * 9, own = other?.((read.corners[at] + read.corners[at + 3] + read.corners[at + 6]) / 3, (read.corners[at + 2] + read.corners[at + 5] + read.corners[at + 8]) / 3, (read.corners[at + 1] + read.corners[at + 4] + read.corners[at + 7]) / 3);
        tags.push(own ? tagOf(own) : tag);
      }
      pieces.push(instance);
    }
  });
  return { pieces, hedges, paints, faces: { count: tags.length, corners: Float32Array.from(corners), tags: Uint16Array.from(tags), normals: Float32Array.from(normals) } };
}

const byte = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
/** Four bytes for one paint: colour as in the table, and the kind, which the shader reads back as a whole number; what is left over marks a floor raised above the hills. */
export function paintBytes({ kind, paint, raised = false }) {
  const rgb = typeof paint === 'string' ? [1, 3, 5].map(i => parseInt(paint.slice(i, i + 2), 16))
    : paint.map(v => byte(v ** (1 / 2.2)));                 // the engine turns colours into linear light; plain numbers must survive that
  return [...rgb, kind * 16 + (raised ? 12 : 8)];
}

const word = bytes => new Uint32Array(bytes.buffer)[0];
const BATCH = 512, PIECES = 3000;      // triangles taken from today's ground, and pieces joined, per step

/** The triangles of one tile: three corners and one look each. */
class Tile {
  constructor(i, j) { this.corner = [i * TILE, j * TILE]; this.count = 0; this.at = new Float32Array(9 * 256); this.look = new Uint32Array(256); }
  add(at, a, b, c) {
    if (this.count === this.look.length) {
      const wider = new Float32Array(this.at.length * 2), more = new Uint32Array(this.look.length * 2);
      wider.set(this.at); more.set(this.look); this.at = wider; this.look = more;
    }
    const to = this.count * 9;
    for (let n = 0; n < 3; n++) { this.at[to + n] = at[a + n]; this.at[to + 3 + n] = at[b + n]; this.at[to + 6 + n] = at[c + n]; }
    this.look[this.count++] = Math.round(at[a + 3]);
  }
  /** Its triangles without those between two others, the top layer first: what that covers is then thrown away before it is painted. */
  fromAbove() {
    const { at, count } = this, layers = new Map(), hidden = hiddenBetween(at, count, ...this.corner, TILE), order = new Uint32Array(count - hidden.reduce((sum, one) => sum + one, 0));
    for (let t = 0; t < count; t++) {
      if (hidden[t]) continue;
      const height = Math.max(at[t * 9 + 1], at[t * 9 + 4], at[t * 9 + 7]), layer = layers.get(height);
      if (layer) layer.push(t); else layers.set(height, [t]);
    }
    let to = 0;
    for (const [, layer] of [...layers].sort(([p], [q]) => q - p)) for (const t of layer) order[to++] = t;
    return order;
  }
}

/** Gives equal corners of equal look one number, in the order they come. */
class Corners {
  constructor(most) {
    let room = 16;
    while (room < most * 2) room *= 2;
    this.table = new Int32Array(room).fill(-1); this.count = 0;
    this.place = new Float32Array(most * 3); this.bits = new Uint32Array(this.place.buffer); this.look = new Uint32Array(most);
  }
  number(x, y, z, look) {
    const { table, place, bits } = this, last = table.length - 1, to = this.count, k = to * 3;
    place[k] = x + 0; place[k + 1] = y + 0; place[k + 2] = z + 0;      // there is no other zero than 0
    const p = bits[k], q = bits[k + 1], r = bits[k + 2];
    let slot = Math.imul(Math.imul(Math.imul(p ^ 2166136261, 16777619) ^ q, 16777619) ^ r, 16777619) ^ look;
    slot = Math.imul(slot ^ slot >>> 15, 2246822507);
    for (slot = (slot ^ slot >>> 13) & last; ; slot = (slot + 1) & last) {
      const n = table[slot];
      if (n < 0) { table[slot] = to; this.look[to] = look; this.count++; return to; }
      if (bits[n * 3] === p && bits[n * 3 + 1] === q && bits[n * 3 + 2] === r && this.look[n] === look) return n;
    }
  }
}

/** Builds the tiles. `field` is the height field the triangles are cut along, or null for the flat campus. */
export function* groundTiles(device, { faces, paints }, field) {
  // One number per piece names both the paint and the side it shows.
  const looks = [], names = new Map(), tiles = new Map(), { normals, tags, corners } = faces, side = v => Math.round(v * 127);
  const nameOf = face => {
    const x = side(normals[face * 3]), y = side(normals[face * 3 + 1]), z = side(normals[face * 3 + 2]), key = ((tags[face] * 256 + x + 128) * 256 + y + 128) * 256 + z + 128;
    let name = names.get(key);
    if (name === undefined) { names.set(key, name = looks.length); looks.push({ normal: [x, y, -z], side: word(Int8Array.of(x, y, -z, 0)), paint: word(Uint8Array.from(paintBytes(paints[tags[face]]))) }); }
    return name;
  };
  /** Cuts some faces and gives every piece to the tile it lies in. */
  const share = (from, count) => {
    const data = new Float32Array(count * 12), places = new Float64Array(count * 6), indices = new Uint32Array(count * 3);
    for (let t = 0; t < count; t++) {
      const face = from + t, name = nameOf(face);
      for (let k = t * 3, c = face * 9; k < t * 3 + 3; k++, c += 3) { places[k * 2] = data[k * 4] = corners[c]; data[k * 4 + 1] = corners[c + 1]; places[k * 2 + 1] = data[k * 4 + 2] = corners[c + 2]; data[k * 4 + 3] = name; indices[k] = k; }
    }
    const whole = { streams: [{ data, size: 4 }], indices, places }, { streams: [{ data: at }], indices: cut } = (field && cutTriangles(whole, field, { loose: true })) || whole;
    for (let t = 0; t < cut.length; t += 3) {
      const a = cut[t] * 4, b = cut[t + 1] * 4, c = cut[t + 2] * 4;
      const i = Math.floor((at[a] + at[b] + at[c]) / 3 / TILE), j = Math.floor((at[a + 2] + at[b + 2] + at[c + 2]) / 3 / TILE), key = i * 65536 + j;
      let tile = tiles.get(key);
      if (!tile) tiles.set(key, tile = new Tile(i, j));
      tile.add(at, a, b, c);
    }
  };
  for (let from = 0; from < faces.count; from += BATCH) { share(from, Math.min(BATCH, faces.count - from)); yield; }
  const meshes = [];
  let whole = false;
  try {
    for (const tile of tiles.values()) {
      const { at, look } = tile, order = tile.fromAbove(), count = order.length, known = new Corners(count * 3), index = new Uint32Array(count * 3);
      const position = new Float32Array(count * 9), normal = new Uint32Array(count * 3), color = new Uint32Array(count * 3);
      const put = (k, name) => {
        const before = known.count, to = known.number(at[k], at[k + 1], at[k + 2], name);
        if (to === before) {
          position[to * 3] = at[k]; position[to * 3 + 1] = at[k + 1]; position[to * 3 + 2] = -at[k + 2];
          normal[to] = looks[name].side; color[to] = looks[name].paint;
        }
        return to;
      };
      const join = (from, to) => {
        for (let done = from; done < to; done++) {
          const t = order[done], a = t * 9, b = a + 3, c = a + 6, name = look[t], n = looks[name].normal;
          const e0 = at[b] - at[a], e1 = at[b + 1] - at[a + 1], e2 = at[a + 2] - at[b + 2], f0 = at[c] - at[a], f1 = at[c + 1] - at[a + 1], f2 = at[a + 2] - at[c + 2];
          const turned = (e1 * f2 - e2 * f1) * n[0] + (e2 * f0 - e0 * f2) * n[1] + (e0 * f1 - e1 * f0) * n[2] < 0;
          index[done * 3] = put(a, name); index[done * 3 + 1] = put(turned ? c : b, name); index[done * 3 + 2] = put(turned ? b : c, name);
        }
      };
      for (let done = 0; done < count; done += PIECES) { if (done) yield; join(done, Math.min(count, done + PIECES)); }
      const mesh = new pc.Mesh(device), size = known.count;
      meshes.push(mesh);
      mesh.setPositions(position.subarray(0, size * 3));
      mesh.setVertexStream(pc.SEMANTIC_NORMAL, new Int8Array(normal.buffer, 0, size * 4), 4, size, pc.TYPE_INT8, true);
      mesh.setColors32(new Uint8Array(color.buffer, 0, size * 4));
      mesh.setIndices(size > 65535 ? index : Uint16Array.from(index));
      mesh.update();
      yield;
    }
    whole = true;
    return meshes;
  } finally { if (!whole) for (const mesh of meshes) mesh.destroy(); }
}

export { KIND };
