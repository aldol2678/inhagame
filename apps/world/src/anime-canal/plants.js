import * as pc from 'playcanvas';
import { SITE_FEATURES } from '../basic-campus.js';
import { roadFrame } from '../campus-road-layout.js';
import { campusReliefHeight } from '../campus-relief.js';
import { hallApproachHeight, hallPoint } from '../main-hall-approach.js';
import { fromCanal } from './pool-frame.js';
import { PlantMesh } from './plant-mesh.js';
import { instanceBuffer } from './trees.js';
import { addChunks } from './shader-common.js';
import { TUFT_CHUNKS } from './plant-shader.js';

const rand = seed => { const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

/** The clipped hedge that closes the main-hall end of the canal, in (a, b). */
export const HEDGE_LINE = Object.freeze([[30.6, -3.72], [32.6, -3.62], [33.7, -2.9], [34.15, -1.4], [34.25, 0], [34.15, 1.4], [33.7, 2.9], [32.6, 3.62], [30.6, 3.72]]);
/** Yellow flower mounds between the hedge and the hall road: a, b, radius. */
export const FLOWER_MOUNDS = Object.freeze([
  [37.1, -3.0, .62], [37.9, -2.3, .74], [37.2, -1.7, .66], [38.5, -3.1, .60], [38.7, -1.5, .72], [37.8, -.7, .70], [38.9, -.2, .62], [37.0, .3, .56], [38.2, .7, .64],
  [37.4, 2.6, .58], [38.3, 3.0, .66], [37.7, 1.9, .50]
]);
/** The same flowers on the bank between the stairs of 본관: along the front from its middle, away from it, radius. */
export const BANK_FLOWERS = Object.freeze([[-1.9, 2.62, .36], [-1.2, 2.8, .42], [-.4, 2.6, .40], [.45, 2.78, .44], [1.25, 2.6, .38], [1.95, 2.8, .40], [2.6, 2.62, .34]]);

/** Same places as today's low planting between the west path and the water (campus-grounds.js). */
export function shrubRow() {
  const path = roadFrame(...SITE_FEATURES.find(feature => feature.id === 'site_481241657').vertices.slice(-2));
  return Array.from({ length: 16 }, (_, i) => i).filter(i => i !== 4 && i !== 11)
    .map(i => ({ ...path.at(path.length - 11 + i * .55, -3.18), size: .27 + .05 * Math.sin(i * 2.1) }));
}

const local = (a, b) => { const p = fromCanal(a, b); return [p.x, -p.z]; };

function hedgeMesh(density) {
  const mesh = new PlantMesh(), height = .66, half = .26;
  const grow = 1 / Math.sqrt(density);
  let seed = 1;
  for (let i = 1; i < HEDGE_LINE.length; i++) {
    const [ax, az] = local(...HEDGE_LINE[i - 1]), [bx, bz] = local(...HEDGE_LINE[i]);
    const length = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / length, uz = (bz - az) / length, nx = -uz, nz = ux;
    const corner = (t, s, y, n) => mesh.vertex([ax + ux * length * t + nx * s, y, az + uz * length * t + nz * s], n, [0, 0, 0, 0], [1, y / height * .6, .5, 0]);
    for (const side of [-1, 1]) {
      const n = [nx * side, .2, nz * side], ids = [corner(-.03, side * half * .72, .05, n), corner(1.03, side * half * .72, .05, n), corner(1.03, side * half * .72, height - .10, n), corner(-.03, side * half * .72, height - .10, n)];
      mesh.indices.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
    const top = [[0, -1], [1, -1], [1, 1], [0, 1]].map(([t, s]) => corner(t, s * half * .72, height - .10, [0, 1, 0]));
    mesh.indices.push(top[0], top[1], top[2], top[0], top[2], top[3]);
    const steps = Math.max(2, Math.round(length / .17 * density));
    for (let k = 0; k < steps; k++) for (let row = 0; row < 5; row++) {
      seed++;
      const t = (k + rand(seed)) / steps, side = [-1, 1, 0, -1, 1][row], y = [.22, .22, height - .06, height - .16, height - .16][row] + (rand(seed + .3) - .5) * .12;
      const s = side * half * (row > 2 ? .85 : 1) + (side ? 0 : (rand(seed + .6) - .5) * half);
      mesh.cardAt([ax + ux * length * t + nx * s, y, az + uz * length * t + nz * s], side ? [nx * side * .8, .55, nz * side * .8] : [0, 1, 0], (.19 + rand(seed + .9) * .05) * grow, [.5, 0],
        { light: .25 + y / height * .75, seed, sway: .25, turn: (rand(seed + 2) - .5) * .9, stretch: .82 });
    }
  }
  for (const { x, z, size } of shrubRow()) {
    const y = campusReliefHeight(x, z), count = Math.round(20 * density);
    mesh.core([x, y + .06, -z, size * 1.1, size], 2, 6, .3);
    for (let i = 0; i < count; i++) {
      seed++;
      const t = (i + .5) / count, ny = 1 - t * .95, flat = Math.sqrt(1 - ny * ny), turn = i * 2.39996 + x, n = [flat * Math.cos(turn), ny, flat * Math.sin(turn)];
      mesh.cardAt([x + n[0] * size * .9, y + .05 + n[1] * size * .95, -z + n[2] * size * .9], n, (.13 + rand(seed) * .04) * grow, [.5, 0], { light: .3 + ny * .6, seed, sway: .2, turn: (rand(seed + 2) - .5) * 1.2 });
    }
  }
  return mesh;
}

function flowerMesh(density) {
  const mesh = new PlantMesh(), grow = 1 / Math.sqrt(density);
  const bank = BANK_FLOWERS.map(([u, out, r]) => { const p = hallPoint(u, out); return [p.x, -p.z, r, hallApproachHeight(p.x, p.z)]; });
  [...FLOWER_MOUNDS.map(([a, b, r]) => [...local(a, b), r, 0]), ...bank].forEach(([x, z, r, foot], m) => {
    const v = r * .62;
    mesh.core([x, foot + .05, z, r, v], 3, 8, .3);
    const count = Math.round((44 * r * r + 16) * density);
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count, ny = 1 - t * .92, flat = Math.sqrt(1 - ny * ny), turn = i * 2.39996 + m, n = [flat * Math.cos(turn), ny, flat * Math.sin(turn)], seed = m * 101 + i;
      mesh.cardAt([x + n[0] * r * .92, foot + .06 + n[1] * v * .96, z + n[2] * r * .92], n, (rand(seed + 5) < .86 ? .20 + rand(seed) * .07 : .13) * grow, rand(seed + 5) < .86 ? [0, .5] : [.5, 0],
        { light: .35 + ny * .65, seed, sway: .3, turn: (rand(seed + 2) - .5) * 1.6 });
    }
  });
  return mesh;
}

/** Hedge and flowers share the leaf material of the trees; only the tint differs. */
export function createAnimePlanting({ app, material, groundAt = () => 0 }) {
  const device = app.graphicsDevice, root = new pc.Entity('AnimeCanalPlanting');
  root.enabled = false;
  app.root.addChild(root);
  const buffers = [2, 3].map(species => instanceBuffer(device, [{ x: 0, y: 0, z: 0, extra: [species, .5, .5, 0] }]));
  let density = 0, built = [];
  function clear() { for (const { entity, mesh } of built) { entity.destroy(); mesh.destroy(); } built = []; }
  return {
    setPolicy({ plantDensity }) {
      if (plantDensity === density) return;
      density = plantDensity;
      clear();
      built = [['hedge', hedgeMesh(density)], ['flowers', flowerMesh(density)]].map(([name, shape], i) => {
        const mesh = shape.settle(groundAt).build(device), instance = new pc.MeshInstance(mesh, material);
        instance.setInstancing(buffers[i]);
        const entity = new pc.Entity(`anime_canal_${name}`);
        entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: false, meshInstances: [instance] });
        root.addChild(entity);
        return { entity, mesh };
      });
    },
    setActive(active) { root.enabled = active; },
    destroy() { clear(); root.destroy(); for (const buffer of buffers) buffer.destroy(); }
  };
}

// ---------------------------------------------------------------- grass field
// One patch of tufts that travels with the camera. Every tuft snaps to a fixed
// place in the world, asks the campus map for grass and height there, and shrinks
// to nothing at the rim of the patch.

export function createAnimeGrass({ app }) {
  const device = app.graphicsDevice, entity = new pc.Entity('AnimeCanalGrass');
  const material = new pc.StandardMaterial();
  material.name = 'anime-canal-grass';
  material.specular.set(0, 0, 0); material.gloss = 0; material.cull = pc.CULLFACE_NONE;
  material.setAttribute('aAcSeed', pc.SEMANTIC_ATTR11);
  addChunks(material, TUFT_CHUNKS);
  material.update();

  // Nine bent blades; the wide base hides the joint with the painted ground.
  const positions = [], normals = [], indices = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + rand(i) * .8, r = .12 + rand(i + 9) * .62, lean = .18 + rand(i + 4) * .40, high = .62 + rand(i + 2) * .38, w = .085;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, px = -Math.sin(a) * w, pz = Math.cos(a) * w, at = positions.length / 3;
    positions.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + Math.cos(a) * lean, high, cz + Math.sin(a) * lean);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    indices.push(at, at + 1, at + 2);
  }
  const mesh = pc.createMesh(device, positions, { normals, indices });
  mesh.incRefCount();   // otherwise the engine frees it with the first patch when the tier changes
  entity.enabled = false;
  app.root.addChild(entity);
  let buffer = null, count = -1, size = 20;
  const place = device.scope.resolve('uAcPatch');
  return {
    setPolicy({ grassTufts }) {
      if (grassTufts === count) return;
      count = grassTufts;
      buffer?.destroy(); buffer = null;
      if (entity.render) entity.removeComponent('render');
      if (!count) return;
      size = Math.min(30, 12 + Math.sqrt(count) * .28);
      const data = new Float32Array(count * 4), side = Math.ceil(Math.sqrt(count));
      for (let i = 0; i < count; i++) data.set([(i % side + rand(i)) / side, (Math.floor(i / side) + rand(i + .5)) / side, rand(i + .25), rand(i + .75)], i * 4);
      const format = new pc.VertexFormat(device, [{ semantic: pc.SEMANTIC_ATTR11, components: 4, type: pc.TYPE_FLOAT32 }]);
      buffer = new pc.VertexBuffer(device, format, count, { data: data.buffer });
      const instance = new pc.MeshInstance(mesh, material);
      instance.setInstancing(buffer);
      entity.addComponent('render', { type: 'asset', castShadows: false, receiveShadows: true, meshInstances: [instance] });
    },
    follow({ eye, forward }) {
      const flat = Math.hypot(forward.x, forward.z) || 1, ahead = size * .34;
      place.setValue([eye.x + forward.x / flat * ahead, -(eye.z + forward.z / flat * ahead), size, 1]);
    },
    setActive(active) { entity.enabled = active; },
    destroy() { entity.destroy(); buffer?.destroy(); mesh.destroy(); material.destroy(); }
  };
}
