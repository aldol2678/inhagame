import * as pc from 'playcanvas';
import { ANIME_CANAL_LEAVES } from './palette.js';
import { LEVELS, plantMesh } from './plant-mesh.js';
import { PLANT_KINDS, PLANT_SHAPES } from './plant-shapes.js';
import { createSight, pickLevels } from './view-cull.js';
import { addChunks } from './shader-common.js';
import { finish } from './steps.js';
import { LEAF_CHUNKS } from './plant-shader.js';

const MIDDLE = 3.2;                                  // the middle shape reaches this much further than the full one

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

/** Leaf colour of one plant as a whole number, a little lighter, darker, redder or greener than its neighbours. */
export function leafCode(colour, tint) {
  const light = .93 + tint * .14, lean = /^(granite|slate|rubble)$/.test(colour) ? 0 : (tint * 7.31 % 1 - .5) * .10;
  return [1, 3, 5].reduce((code, at, i) => code * 256 + Math.min(255, Math.round(parseInt(ANIME_CANAL_LEAVES[colour].slice(at, at + 2), 16) * light * (1 + [lean, -lean, 0][i]))), 0);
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
  const count = rows.length / 16;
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
      const packed = new Float32Array(buffer.lock());
      for (let to = 0; to < indices.length; to++) for (let k = 0, from = indices[to] * 16, at = to * 16; k < 16; k++) packed[at + k] = rows[from + k];
      buffer.unlock();
    },
    destroy() { entity.destroy(); buffer.destroy(); }
  };
}

/** Everything that grows, one instanced draw per kind and level of detail. */
export function createAnimeTrees({ app, plants, groundAt = () => 0 }) {
  const device = app.graphicsDevice, root = new pc.Entity('AnimeCanalTrees'), material = createLeafMaterial('anime-canal-leaves');
  app.root.addChild(root);
  root.enabled = false;
  const kinds = PLANT_KINDS.map(kind => ({ kind, items: plants.filter(plant => plant.kind === kind) })).filter(({ items }) => items.length)
    .map(({ kind, items }) => {
      const { crown, reach } = PLANT_SHAPES[kind], half = crown.high / 2;
      return {
        kind, reach,
        rows: instanceRows(items.map(({ x, y, z, yaw, size, colour, tint }) => ({ x, y, z, yaw, scale: size, extra: [1, leafCode(colour, tint), 0, groundAt(x, z)] }))),
        spheres: items.map(({ x, y, z, size }) => ({ x, y: y + half * size, z: -z, radius: Math.hypot(crown.radius, half) * size + .3 }))
      };
    });
  const sight = createSight();
  let key = null, full = 30, least = 0, built = [];
  function clear() { for (const { draws, meshes } of built) { for (const draw of draws) draw.destroy(); for (const mesh of meshes) mesh.destroy(); } built = []; }
  function* policySteps({ leafCards, coreRings, treeFar, lite }) {
    const next = `${leafCards}:${coreRings}:${treeFar}:${lite}`;
    if (next === key) return;
    key = next; full = treeFar; least = lite ? 1 / 300 : 1 / 500;
    clear();
    sight.forget();
    for (const { kind, reach, rows, spheres } of kinds) {
      const meshes = LEVELS.map(level => plantMesh(kind, { leafCards, coreRings, level }).build(device));
      const draws = meshes.map((mesh, i) => createCulledDraw({ device, root, name: `anime_canal_${kind}_${LEVELS[i]}`, mesh, material, rows }));
      built.push({ draws, meshes, spheres, reach });
      yield;
    }
  }
  return {
    material, policySteps,
    setPolicy(policy) { finish(policySteps(policy)); },
    follow(view) {
      const wide = sight.look(view);
      if (!wide) return;
      for (const { draws, spheres, reach } of built) pickLevels(spheres, wide, [full * reach, full * reach * MIDDLE], least).forEach((list, i) => draws[i].show(list));
    },
    setActive(active) { root.enabled = active; if (active) sight.forget(); },
    destroy() { clear(); root.destroy(); material.destroy(); }
  };
}
