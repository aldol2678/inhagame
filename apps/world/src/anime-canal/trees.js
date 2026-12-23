import * as pc from 'playcanvas';
import { TREE_SHAPES } from './tree-plan.js';
import { pickVisible } from './view-cull.js';
import { addChunks } from './shader-common.js';
import { LEAF_CHUNKS } from './plant-shader.js';

// Leaf clouds: each pad is a dark core wrapped in leaf cards that always face
// the camera but borrow the smooth normal of the pad. That gives round volumes
// and a brushed outline for two triangles per card.

const TILE = Object.freeze({ needle: [[0, 0], [.5, .5]], broad: [[.5, 0]], daisy: [[0, .5]] });
export const PART = Object.freeze({ card: 0, core: 1, bark: 2 });

const rand = seed => { const v = Math.sin(seed * 91.345 + 47.853) * 47453.5453; return v - Math.floor(v); };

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
  core([x, y, z, r, v], rings, segments, light) {
    const rows = [];
    for (let i = 0; i <= rings; i++) {
      const phi = Math.PI * i / rings, row = [];
      for (let k = 0; k < segments; k++) {
        const a = k / segments * Math.PI * 2 + i * .4, n = [Math.sin(phi) * Math.cos(a), Math.cos(phi), Math.sin(phi) * Math.sin(a)];
        row.push(this.vertex([x + n[0] * r * .80, y + n[1] * v * .74, z + n[2] * r * .80], n, [0, 0, 0, 0], [PART.core, light, .5, .4]));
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

/** `far` builds the light version for the distance: fewer, larger cards and no branches. */
export function treeMesh(shape, { leafCards, coreRings, far = false }) {
  const { pads, trunk, leaf } = TREE_SHAPES[shape], mesh = new PlantMesh(), tiles = TILE[leaf];
  const low = Math.min(...pads.map(p => p[1])), high = Math.max(...pads.map(p => p[1]));
  const density = far ? .42 : 1, grow = far ? 1.36 : 1;
  pads.forEach((pad, index) => {
    const [x, y, z, r, v] = pad, height = (y - low) / (high - low || 1);
    mesh.core(pad, far ? 2 : coreRings, !far && coreRings > 2 ? 7 : 5, height);
    const count = Math.max(5, Math.round(leafCards * density * r * r)), golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      // Fewer cards below: the flat, dark underside is what reads as clipped.
      const t = (i + .5) / count, ny = 1 - t * 1.62, flat = Math.sqrt(Math.max(0, 1 - ny * ny)), a = i * golden + index * 1.7;
      const n = [flat * Math.cos(a), ny, flat * Math.sin(a)], seed = index * 97 + i + pads.length * 13;
      const size = (leaf === 'broad' ? .46 : .37) * grow * (.82 + rand(seed + 3) * .36) * (.72 + r * .30);
      mesh.cardAt([x + n[0] * r * .84, y + n[1] * v * .86, z + n[2] * r * .84], n, size, tiles[i % tiles.length],
        { light: height, seed, turn: (rand(seed + 9) - .5) * (leaf === 'broad' ? 3 : .9), stretch: leaf === 'broad' ? 1 : 1.28 });
    }
  });
  mesh.tube(far ? trunk.filter((_, i) => i % 2 === 0) : trunk, far ? 4 : 6);
  if (!far) for (const [x, y, z, r] of pads) {
    if (Math.hypot(x, z) < .3) continue;
    const from = Math.max(.35, y - .62), k = trunk.findIndex(p => p[1] > from), base = trunk[Math.max(0, k - 1)] ?? trunk.at(-1);
    mesh.tube([[base[0], from, base[2], .07], [x * .55, y - .30, z * .55, .055], [x * .86, y - .08, z * .86, .03 + r * .01]], 3);
  }
  return mesh;
}

export function createLeafMaterial(name) {
  const material = new pc.StandardMaterial();
  material.name = name;
  material.diffuse.set(1, 1, 1); material.specular.set(0, 0, 0); material.gloss = 0;
  material.cull = pc.CULLFACE_NONE;
  material.alphaTest = .5;
  material.setAttribute('aAcCard', pc.SEMANTIC_ATTR8);
  material.setAttribute('aAcPart', pc.SEMANTIC_ATTR9);
  // Our own instancing chunk has to name the engine's instance streams itself.
  [11, 12, 14, 15].forEach((slot, i) => material.setAttribute(`instance_line${i + 1}`, pc[`SEMANTIC_ATTR${slot}`]));
  addChunks(material, LEAF_CHUNKS);
  material.setDefine('AC_CARDS', true);
  material.update();
  return material;
}

/** Instance rows: a rotation-scale matrix in render space plus four free numbers, the last one the height of the ground there. */
export function instanceRows(items) {
  const data = new Float32Array(items.length * 16);
  items.forEach(({ x, y, z, yaw = 0, scale = 1, stretch = 1, extra = [0, 0, 0, 0] }, i) => {
    const c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
    data.set([c, 0, -s, extra[0], 0, scale * stretch, 0, extra[1], s, 0, c, extra[2], x, y, -z, extra[3]], i * 16);
  });
  return data;
}

export function instanceBuffer(device, items) {
  return new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), items.length, { data: instanceRows(items).buffer });
}

/** One instanced draw whose rows are rewritten when the set of visible objects changes. */
export function createCulledDraw({ device, root, name, mesh, material, rows, castShadows = false }) {
  const count = rows.length / 16, packed = new Float32Array(rows.length);
  const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), count, { usage: pc.BUFFER_DYNAMIC, data: rows.slice().buffer });
  const instance = new pc.MeshInstance(mesh, material), entity = new pc.Entity(name);
  instance.setInstancing(buffer);
  entity.addComponent('render', { type: 'asset', castShadows, receiveShadows: false, meshInstances: [instance] });
  root.addChild(entity);
  return {
    show(indices) {
      entity.enabled = indices.length > 0;
      instance.instancingCount = indices.length;
      if (!indices.length) return;
      indices.forEach((from, to) => packed.set(rows.subarray(from * 16, from * 16 + 16), to * 16));
      new Float32Array(buffer.lock()).set(packed);
      buffer.unlock();
    },
    destroy() { entity.destroy(); buffer.destroy(); }
  };
}

export function createAnimeTrees({ app, trees, groundAt = () => 0 }) {
  const device = app.graphicsDevice, root = new pc.Entity('AnimeCanalTrees'), material = createLeafMaterial('anime-canal-leaves');
  app.root.addChild(root);
  root.enabled = false;
  const shapes = Object.keys(TREE_SHAPES).map(shape => ({ shape, items: trees.filter(tree => tree.shape === shape) }))
    .filter(({ items }) => items.length)
    .map(({ shape, items }) => ({
      shape,
      rows: instanceRows(items.map(({ x, y, z, yaw, scale, tint, warm }) => (
        { x, y, z, yaw, scale, extra: [shape === 'maple' ? 1 : 0, warm, tint, groundAt(x, z)] }))),
      spheres: items.map(({ x, y, z, scale }) => ({ x, y: y + 2.3 * scale, z: -z, radius: 3 * scale }))
    }));
  let key = null, farDistance = 30, built = [];
  function clear() { for (const { near, far, meshes } of built) { near.destroy(); far.destroy(); for (const mesh of meshes) mesh.destroy(); } built = []; }
  return {
    material,
    setPolicy({ leafCards, coreRings, treeFar }) {
      farDistance = treeFar;
      const next = `${leafCards}:${coreRings}`;
      if (next === key) return;
      key = next;
      clear();
      built = shapes.map(({ shape, rows, spheres }) => {
        const meshes = [false, true].map(far => treeMesh(shape, { leafCards, coreRings, far }).build(device));
        const draw = (mesh, name) => createCulledDraw({ device, root, name: `anime_canal_tree_${shape}_${name}`, mesh, material, rows });
        return { near: draw(meshes[0], 'near'), far: draw(meshes[1], 'far'), meshes, spheres, seen: null };
      });
    },
    follow(view) {
      for (const shape of built) {
        const { near, far, key: seen } = pickVisible(shape.spheres, view, farDistance);
        if (seen === shape.seen) continue;
        shape.seen = seen;
        shape.near.show(near);
        shape.far.show(far);
      }
    },
    setActive(active) { root.enabled = active; },
    destroy() { clear(); root.destroy(); material.destroy(); }
  };
}
