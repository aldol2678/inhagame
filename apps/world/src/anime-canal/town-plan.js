import { wideHeight } from './land-heights.js';
import { boxLook } from './neighbour-houses.js';
import { growPlants } from './plant-list.js';
import { realMap } from './real-map.js';

// What lies around the campus, beyond the edge of the terrain, where nobody can
// walk: the real houses as plain boxes, the lie of the land and its trees.

/** The terrain of the campus, a middling height of the land, and how far out its streets and houses are mapped. Beyond that see far-town.js. */
export const LAND = Object.freeze({ minX: -192, maxX: 320, minZ: -192, maxZ: 256, level: 1.4, reach: 128 });

const { minX, maxX, minZ, maxZ } = LAND;
const smooth = t => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
/** How far a place lies outside the terrain. */
export const beyond = (x, z) => Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));

/** Height of the land: from the edge of the terrain over to the real hills. */
export function landHeight(x, z, heightAt) {
  const away = beyond(x, z), edge = heightAt(x, z);
  return away ? edge + (wideHeight(x, z) - edge) * smooth(away / 24) : edge;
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
