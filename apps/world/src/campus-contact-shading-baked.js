import treeContactBake from '../data/campus-tree-contact-bake.json' with { type: 'json' };
import { campusTreeContactGeometry } from './campus-contact-shading-layout.js';

// Different JS engines may round trig-derived tree points a few ULPs apart.
const SAME_POINT = 1e-9;

export function bakedCampusTreeContactGeometry(chunk) {
  const baked = Object.hasOwn(treeContactBake, chunk.id) ? treeContactBake[chunk.id] : null;
  // Only use the baked geometry for the original, ordered tree placements.
  // The release build also checks changes to clipping masks and relief.
  if (baked && baked.trees.length === chunk.trees.length &&
      baked.trees.every(([id, x, z], i) => {
        const tree = chunk.trees[i];
        return tree.id === id && Math.abs(tree.x - x) <= SAME_POINT && Math.abs(tree.z - z) <= SAME_POINT;
      })) {
    return baked.geometry;
  }
  return campusTreeContactGeometry(chunk);
}
