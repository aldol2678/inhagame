import { wideHeight } from './land-heights.js';
import { boxLook } from './neighbour-houses.js';
import { growPlants } from './plant-list.js';
import { realMap } from './real-map.js';

// What lies around the campus, beyond the edge of the terrain, where nobody can
// walk: the real houses as plain boxes, the lie of the land and its trees.

/** The terrain of the campus, the height of the land far away from it, and how far out the land is a mesh. */
export const LAND = Object.freeze({ minX: -192, maxX: 320, minZ: -192, maxZ: 256, level: 1.4, settle: 60, reach: 128 });
/** Farther out nothing is mapped. There streets run like 소성로: directions of the two axes, size of a block with its street, half the street. */
export const STREETS = Object.freeze({ u: Object.freeze([.8729, -.4879]), v: Object.freeze([.4879, .8729]), pitch: Object.freeze([31, 25]), half: 2.1 });

const { minX, maxX, minZ, maxZ, level, settle, reach } = LAND;
const smooth = t => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
/** How far a place lies outside the terrain. */
export const beyond = (x, z) => Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));

/** Height of the land: from the edge of the terrain over the real hills to the level of all that lies farther out. */
export function landHeight(x, z, heightAt) {
  const away = beyond(x, z), edge = heightAt(x, z);
  if (!away) return edge;
  const land = edge + (wideHeight(x, z) - edge) * smooth(away / 24);
  return land + (level - land) * smooth((away - reach + settle) / settle);
}

const LEAVES = Object.freeze({
  copse: ['olive', 'leaf', 'dusk', 'amber', 'olive', 'leaf', 'bronze', 'lime', 'rust'], street: ['leaf', 'olive', 'amber', 'gold', 'leaf', 'olive'], yard: ['leaf', 'gold', 'olive', 'rust', 'amber', 'dusk']
});
const chance = (x, z, k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

/**
 * Houses as boxes, a ridge along the longer side of those with a `gable`.
 * @returns {{ houses: {x:number, z:number, yaw:number, wide:number, deep:number, high:number, gable:boolean, wall:string, roof:string, front:number, seed:number}[], plants: object[] }}
 */
export function townPlan() {
  const { town, trees } = realMap();
  return {
    houses: town.map(({ x, z, wide, deep, turn, look, floors, high }) => ({ x, z, wide, deep, yaw: -turn, seed: chance(x, z, 9), ...boxLook({ x, z, wide, deep, look, floors, height: high / 2 }) })),
    plants: growPlants(trees.map(({ kind, x, z }) => ({
      x, z, kind: kind === 'copse' ? 'copse' : 'round', colour: LEAVES[kind][Math.floor(chance(x, z, 1) * LEAVES[kind].length)],
      size: (kind === 'copse' ? .74 : kind === 'street' ? 1 : .8) + chance(x, z, 2) * .4, yaw: chance(x, z, 3) * Math.PI * 2
    })))
  };
}
