import { addChunks, dropChunks } from './shader-common.js';
import { FACADE_CHUNKS } from './facade-shader.js';

// Buildings keep their meshes and their own colours. This adds a warm sunlit
// side, a blue shaded side, a little weight at the foot of the walls and sky in
// the window glass.

const GLASS = /glass:|#(548d99|396773|3d626b|486271|426574)$/i;
export const isGlassMaterial = name => GLASS.test(name ?? '');

function dress(material) {
  addChunks(material, FACADE_CHUNKS);
  material.setParameter('uAcGlass', isGlassMaterial(material.name) ? 1 : 0);
  material.update();
}

function undress(material) {
  dropChunks(material, FACADE_CHUNKS);
  material.deleteParameter('uAcGlass');
  material.setDefine('AC_LITE', false);
  material.update();
}

const touchesZone = ({ center, halfExtents }, { minX, minZ, size }) =>
  center.x + halfExtents.x > minX && center.x - halfExtents.x < minX + size &&
  -center.z + halfExtents.z > minZ && -center.z - halfExtents.z < minZ + size;

/**
 * Permanent building shells share materials with the whole campus, so they get
 * dressed copies. Streamed near and detail layers already own private copies
 * that fade in and out; those are dressed in place and keep fading.
 */
export function createAnimeFacades({ base, streamed, zoneRect }) {
  const copies = new Map(), swaps = [], dressed = new Set();
  let lite = false;
  base.forEach(entity => {
    if (!entity.render) return;
    for (const instance of entity.render.meshInstances) {
      const { center, halfExtents } = instance.aabb;
      if (center.y + halfExtents.y < .62 || !touchesZone(instance.aabb, zoneRect)) continue;
      const before = instance.material;
      if (!/^campus-material-/.test(before?.name ?? '')) continue;
      if (!copies.has(before)) { const copy = before.clone(); dress(copy); copies.set(before, copy); }
      swaps.push({ instance, before, after: copies.get(before) });
    }
  });
  let active = false, seen = '';
  /** Changes whenever a chunk gains or loses a detail layer. */
  const layerKey = () => {
    let key = '';
    for (const chunk of streamed.children) if (chunk.name.startsWith('RC_')) key += `${chunk.children.length},`;
    return key;
  };
  function scan() {
    for (const material of dressed) if (!material.meshInstances.size) dressed.delete(material);   // streamed out
    for (const chunk of streamed.children) {
      if (!/^RC_/.test(chunk.name)) continue;
      chunk.forEach(entity => {
        if (!entity.render || entity.name.startsWith('central_lawn_planting')) return;
        for (const instance of entity.render.meshInstances) {
          const material = instance.material;
          if (dressed.has(material) || !/^campus-material-/.test(material?.name ?? '') || !touchesZone(instance.aabb, zoneRect)) continue;
          dress(material);
          material.setDefine('AC_LITE', lite);
          dressed.add(material);
        }
      });
    }
  }
  return {
    setPolicy(policy) {
      if (policy.lite === lite) return;
      lite = policy.lite;
      for (const material of [...copies.values(), ...dressed]) { material.setDefine('AC_LITE', lite); material.update(); }
    },
    count: () => ({ shells: swaps.length, copies: copies.size, streamed: dressed.size }),
    /** Cheap enough for every frame, so a new layer never shows today's paint first. */
    scan() {
      if (!active) return;
      const key = layerKey();
      if (key === seen) return;
      seen = key;
      scan();
    },
    setActive(next) {
      active = next;
      seen = '';
      for (const { instance, before, after } of swaps) instance.material = next ? after : before;
      if (next) scan();
      // A layer that streamed out has already destroyed its own copies.
      else { for (const material of dressed) if (material.meshInstances.size) undress(material); dressed.clear(); }
    },
    destroy() { this.setActive(false); for (const copy of copies.values()) copy.destroy(); }
  };
}
