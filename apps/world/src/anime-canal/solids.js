import { polygonOverlap } from '../polygon-collision.js';
import { WALK_SHAPE } from '../player-dimensions.js';
import { setAddedObstacles } from '../world-collision.js';
import { carSolids } from './car-list.js';
import { solidParts } from './neighbour-houses.js';
import { neighbourHouses } from './neighbours.js';
import { addedSports } from './sports-ground.js';

// What the look adds to the campus that nobody walks through: the real houses
// around it, the fences, terraces and small houses of the sports grounds, and the parked cars. They
// are handed to the game's own collision while the look is shown and taken back
// with it. Everything counts in the flat ground plan the game walks on.

const frozen = solid => Object.freeze({ ...solid, polygon: Object.freeze(solid.polygon.map(({ x, z }) => Object.freeze({ x, z }))) });
/** What is built, as the obstacles the game knows: { id, polygon, minY, maxY }. */
export const builtSolids = () => [
  ...neighbourHouses().filter(({ id }) => id.startsWith('real_')).flatMap(house => solidParts(house).map((part, k) => ({ id: `${house.id}_${k}`, ...part }))),
  ...addedSports()
].map(frozen);
/** All of it. */
export const addedSolids = () => [...builtSolids(), ...carSolids().map(frozen)];

const CELL = 24, AROUND = 8, KEPT = 8;
const boundsOf = solid => {
  if (!solid.polygon) return solid;
  const xs = solid.polygon.map(p => p.x), zs = solid.polygon.map(p => p.z);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
};
const bounded = list => list.map(solid => ({ solid, bounds: boundsOf(solid) }));

/**
 * Answers which obstacles stand near a place, the game's own and the added ones, in
 * the game's order. A step of the player looks at every obstacle it is given, and
 * today it is given all of the campus; with one list for each cell of the ground it
 * costs a small part of that, which the look can well use on a phone.
 */
export function createSolids({ solids = addedSolids(), getPlayerPosition }) {
  const parts = bounded(solids), owns = new WeakMap();
  let lists = new Map(), left = new Set();
  function near(own, { x, z }, reach = 0) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), wide = AROUND + Math.max(0, Math.ceil((reach + 1 - AROUND) / CELL)) * CELL, key = `${i} ${j} ${wide}`, known = lists.get(key);
    if (known?.own === own) return known.list;
    if (!owns.has(own)) owns.set(own, bounded(own));
    const minX = i * CELL - wide, maxX = (i + 1) * CELL + wide, minZ = j * CELL - wide, maxZ = (j + 1) * CELL + wide;
    const here = ({ bounds }) => bounds.maxX >= minX && bounds.minX <= maxX && bounds.maxZ >= minZ && bounds.minZ <= maxZ;
    const list = Object.freeze([...owns.get(own).filter(here), ...parts.filter(part => here(part) && !left.has(part.solid))].map(({ solid }) => solid));
    lists.delete(key);
    if (lists.size >= KEPT) lists.delete(lists.keys().next().value);
    lists.set(key, { own, list });
    return list;
  }
  /** Whoever stands in a house when it appears walks out of it first; until then it is open. */
  const holds = solid => { const { x, z } = getPlayerPosition(); return polygonOverlap(x, z, solid.polygon, WALK_SHAPE.radius); };
  return {
    solids,
    setActive(active) {
      lists = new Map(); left = active ? new Set(solids.filter(holds)) : new Set();
      setAddedObstacles(active ? near : null);
    },
    follow() {
      for (const solid of left) if (!holds(solid)) { left.delete(solid); lists.clear(); }
    },
    destroy() { this.setActive(false); }
  };
}
