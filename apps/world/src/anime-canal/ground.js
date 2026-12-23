import * as pc from 'playcanvas';
import { CENTRAL_CANAL_COLORS } from '../campus-grounds.js';
import { addChunks } from './shader-common.js';
import { GROUND_CHUNKS } from './ground-shader.js';

// Every flat surface of the pilot area keeps its mesh and height. Only the
// paint changes: one material reads the world position and the zone map.

// Today's flat colours -> 0 grass, 1 paving, 2 asphalt, 3 blue rim, 4 field stone (uAcKind in the shader).
const KIND_BY_COLOR = Object.freeze({
  '#86995b': 0, '#829558': 0, '#78915a': 0, '#869b64': 0, '#8b9274': 0, '#829b58': 0,
  '#b4b4a8': 1, '#9d998a': 4, '#817e71': 4,
  '#747d7b': 2, '#555f5d': 2,
  '#397b9b': 3, '#4b8397': 3
});
export const groundKindOf = name => {
  const hex = /#[0-9a-f]{6}$/i.exec(name ?? '')?.[0]?.toLowerCase();
  return hex ? KIND_BY_COLOR[hex] : undefined;
};

export function createGroundMaterials() {
  const cache = new Map();
  return {
    materialFor(original, kind) {
      if (cache.has(original)) return cache.get(original);
      const material = new pc.StandardMaterial();
      material.name = `anime-canal-ground:${original.name}`;
      material.diffuse.copy(original.diffuse);
      material.specular.set(0, 0, 0);
      material.gloss = 0;
      addChunks(material, GROUND_CHUNKS);
      material.setParameter('uAcKind', kind);
      material.update();
      cache.set(original, material);
      return material;
    },
    setLite(lite) {
      for (const material of cache.values()) if (material.getDefine('AC_LITE') !== lite) { material.setDefine('AC_LITE', lite); material.update(); }
    },
    destroy() { for (const material of cache.values()) material.destroy(); cache.clear(); }
  };
}

/** Finds today's flat canal surfaces and swaps their material while the look runs. */
export function createAnimeGround({ base, zoneRect, exclude = new Set() }) {
  const materials = createGroundMaterials(), swaps = [], replaced = [];
  base.forEach(entity => {
    if (!entity.render || exclude.has(entity.name)) return;
    for (const instance of entity.render.meshInstances) {
      const { center, halfExtents } = instance.aabb;
      if (center.y + halfExtents.y > .62 || center.y - halfExtents.y < -.3) continue;
      const minX = center.x - halfExtents.x, maxX = center.x + halfExtents.x;
      const minZ = -center.z - halfExtents.z, maxZ = -center.z + halfExtents.z;
      if (maxX < zoneRect.minX || minX > zoneRect.minX + zoneRect.size || maxZ < zoneRect.minZ || minZ > zoneRect.minZ + zoneRect.size) continue;
      // The low planting beside the water is drawn again with leaves in plants.js.
      if (instance.material?.name.endsWith(CENTRAL_CANAL_COLORS.hedge)) { replaced.push(instance); continue; }
      const kind = groundKindOf(instance.material?.name);
      if (kind === undefined) continue;
      swaps.push({ instance, before: instance.material, after: materials.materialFor(instance.material, kind) });
    }
  });
  return {
    count: swaps.length,
    setPolicy({ lite }) { materials.setLite(lite); },
    setActive(active) {
      for (const { instance, before, after } of swaps) instance.material = active ? after : before;
      for (const instance of replaced) instance.visible = !active;
    },
    destroy() { this.setActive(false); materials.destroy(); }
  };
}
