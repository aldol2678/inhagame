import { addChunks, dropChunks } from './shader-common.js';
import { FACADE_CHUNKS } from './facade-shader.js';
import { finish } from './steps.js';

// Buildings keep their meshes and their own colours. This adds a warm sunlit
// side, a blue shaded side, a little weight at the foot of the walls and sky in
// the window glass.

const GLASS = /glass:|#(548d99|396773|3d626b|486271|426574)$/i;
export const isGlassMaterial = name => GLASS.test(name ?? '');

// Colours that photographs show to be different: the artificial turf of the court between 6호관 and 9호관,
// and the slate roof over red-brown posts of the pavilion in 인경호.
const REAL = { '#408f88': '#3f9a66', '#42514e': '#59626b', '#6e7974': '#7b848b', '#78917b': '#8a5445' }, colorOf = name => REAL[name?.match(/#[0-9a-f]{6}/i)?.[0].toLowerCase()];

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

/**
 * Permanent parts share materials with each other, so they get dressed copies;
 * parts in `covered` or `isDrawnAnew` are drawn by other modules instead.
 * Streamed near and detail layers already own private copies that fade in and
 * out; those are dressed in place and keep fading.
 */
export function* animeFacadeSteps({ base, streamed, covered = new Set(), isDrawnAnew = () => false }) {
  const copies = new Map(), swaps = [], dressed = new Set();
  let lite = false;
  for (const entity of base.find(({ render }) => render)) {
    if (isDrawnAnew(entity)) continue;
    for (const instance of entity.render.meshInstances) {
      const before = instance.material;
      if (covered.has(instance) || !/^campus-material-/.test(before?.name ?? '')) continue;
      if (!copies.has(before)) {
        const copy = before.clone(), color = colorOf(before.name);
        if (color) copy.diffuse.fromString(color);
        dress(copy);
        copies.set(before, copy);
        yield;
      }
      swaps.push({ instance, before, after: copies.get(before) });
    }
  }
  let active = false;
  function scan() {
    for (const material of dressed) if (!material.meshInstances.size) dressed.delete(material);   // streamed out
    for (const chunk of streamed.children) {
      if (!/^RC_/.test(chunk.name)) continue;
      chunk.forEach(entity => {
        if (!entity.render || isDrawnAnew(entity)) return;
        for (const instance of entity.render.meshInstances) {
          const material = instance.material;
          if (dressed.has(material) || !/^campus-material-/.test(material?.name ?? '')) continue;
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
    /** Puts each dressed copy on one of its parts for a moment, which `look` may use as it likes. */
    *tryOn(look) {
      const tried = new Set();
      for (const { instance, before, after } of swaps) {
        if (tried.has(after) || instance.material !== before) continue;
        tried.add(after);
        instance.material = after;
        try { look(instance); } finally { instance.material = before; }
        yield;
      }
    },
    /** Call this whenever a layer came or went. */
    scan() { if (active) scan(); },
    setActive(next) {
      active = next;
      for (const { instance, before, after } of swaps) instance.material = next ? after : before;
      if (next) scan();
      // A layer that streamed out has already destroyed its own copies.
      else { for (const material of dressed) if (material.meshInstances.size) undress(material); dressed.clear(); }
    },
    destroy() { this.setActive(false); for (const copy of copies.values()) copy.destroy(); }
  };
}
export const createAnimeFacades = options => finish(animeFacadeSteps(options));
