import { setShownTower } from '../biryong/biryong-layout.js';
import { PLAYER_ORIGIN_Y, WALK_SHAPE } from '../player-dimensions.js';
import { polygonOverlap } from '../polygon-collision.js';
import { setRaisedGround } from '../roadview-layout.js';
import { setStudentCampusWalk } from '../student-center-runtime.js';
import { setDetours } from '../walk-ways.js';
import { setAddedObstacles } from '../world-collision.js';
import { aircraftSolids, isOldAircraft } from './aircraft.js';
import { LAWN_PLANTER } from './canal-roads.js';
import { carSolids } from './car-list.js';
import { eastSolids } from './five-east.js';
import { fiveSolids } from './five-front.js';
import { backSolids, rearSolids } from './hall-back.js';
import { lawSolids, lawWalk } from './law-front.js';
import { frontSolids, isOldFront } from './library-front.js';
import { gateSolids, isOldGate } from './gate-front.js';
import { annexSolids, isLowered } from './house-annexes.js';
import { gardenSolids } from './library-garden.js';
import { isOldNorthGate, northSolids } from './north-gate.js';
import { isOldStand, standSolids } from './north-stand.js';
import { isOldPavilion, pavilionSolids, pavilionWalk } from './pond-pavilion.js';
import { solidParts } from './neighbour-houses.js';
import { neighbourHouses } from './neighbours.js';
import { leadAround } from './people-ways.js';
import { isMoved, movedSolids } from './placed-houses.js';
import { hillGround, hillWalk } from './raised-ground.js';
import { addedSports } from './sports-ground.js';
import { sideSolids } from './side-lane.js';
import { isOldWest, westSolids } from './stadium-west.js';
import { beforeRooms, isOldStudent, studentSolids } from './student-front.js';
import { yardSolids } from './student-yard.js';
import { techSolids } from './tech-square.js';
import { isOldTower, SHOWN_TOWER, towerSolids } from './tower-square.js';

// What the look adds to the campus that nobody walks through: the real houses
// around it, the fences, terraces and small houses of the sports grounds, the walls before 정석, in
// its gardens and behind 본관, those at the main gate with the houses across the street, 학생회관 without the rooms of the game, 로스쿨관, 우남호 and 비룡탑 at their real places, and the parked cars. They are handed to the game's own collision
// while the look is shown and taken back with it, and so is the height of the places where people walk
// on other ground than today: the terraces before 정석 and behind 본관 with the bridge there, the garden
// with the fountain, the squares of 비룡탑 and of 하이테크센터, the front of 학생회관, the stands of the stadium and the stairs of 로스쿨관. Everything counts in the
// flat ground plan the game walks on.

// `finite` keeps the camera out of the outline itself, not of the strip of empty ground in line with a long fence or behind a thin trunk.
// The game's own outlines get it as well while the look is shown: the ways round 인경호 lead close by its trees.
const outlined = solid => solid.polygon && !solid.finite ? Object.freeze({ ...solid, finite: true }) : solid;
const frozen = solid => Object.freeze({ ...solid, finite: true, polygon: Object.freeze(solid.polygon.map(({ x, z }) => Object.freeze({ x, z }))) });
/** The bowl of shrubs before 정석, as an outline of twelve sides. */
const bowl = () => { const { x, z, radius, high } = LAWN_PLANTER; return { id: 'lawn_bowl', polygon: Array.from({ length: 12 }, (_, k) => { const a = (k + .5) / 12 * 2 * Math.PI; return { x: x + Math.cos(a) * radius, z: z + Math.sin(a) * radius }; }), minY: 0, maxY: high }; };
/** What is built, as the obstacles the game knows: { id, polygon, minY, maxY }. Terraces and gardens need their hills. */
export const builtSolids = ({ hills = true } = {}) => [
  ...neighbourHouses().filter(({ id }) => id.startsWith('real_')).flatMap(house => solidParts(house).map((part, k) => ({ id: `${house.id}_${k}`, ...part }))),
  ...addedSports({ hills }), ...movedSolids(), ...lawSolids(), ...aircraftSolids(), ...rearSolids(), ...studentSolids({ hills }), ...yardSolids({ hills }), ...gateSolids(), ...fiveSolids(), ...eastSolids(), ...northSolids(), ...sideSolids(), ...annexSolids(), ...pavilionSolids(), bowl(), ...(hills ? [...frontSolids(), ...gardenSolids(), ...backSolids(), ...towerSolids(), ...techSolids(), ...standSolids(), ...westSolids()] : [])
].map(frozen);
/** All of it. */
export const addedSolids = options => [...builtSolids(options), ...carSolids().map(frozen)];
/** Of the game's own obstacles those that still stand while the look is shown. */
export const keptSolids = (own, { hills = true } = {}) => own.filter(solid => !isMoved(solid) && !isOldAircraft(solid) && !isOldStudent(solid, { hills }) && !isOldGate(solid) && !isOldNorthGate(solid) && !isOldPavilion(solid) && !isLowered(solid) && !(hills && (isOldFront(solid) || isOldTower(solid) || isOldStand(solid) || isOldWest(solid))));
/** The height people walk at where the look has other ground than the game; null everywhere else. `feet()` tells how high the player stands above the lawns of the canal: that decides on or below the bridge. Asked with `below`, the answer is the ground under it. */
const UNDER = () => -Infinity;
export const raisedWalk = ({ hills = true, feet } = {}) => {
  const everywhere = (x, z) => lawWalk(x, z) ?? pavilionWalk(x, z);
  return hills ? (x, z, below = false) => hillWalk(x, z, below ? UNDER : feet) ?? everywhere(x, z) : everywhere;
};

const CELL = 24, AROUND = 8, KEPT = 8, STRIDE = 6;   // nothing that moves goes as far as STRIDE in one frame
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
export function createSolids({ hills = true, solids = addedSolids({ hills }), getPlayerPosition }) {
  const parts = bounded(solids), owns = new WeakMap();
  let lists = new Map(), left = new Set(), last = null;
  function near(own, { x, z }, reach = 0) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), wide = AROUND + Math.max(0, Math.ceil((reach + 1 - AROUND) / CELL)) * CELL, key = `${i} ${j} ${wide}`, known = lists.get(key);
    if (known?.own === own) return known.list;
    if (!owns.has(own)) owns.set(own, bounded(keptSolids(own, { hills }).map(outlined)));
    const minX = i * CELL - wide, maxX = (i + 1) * CELL + wide, minZ = j * CELL - wide, maxZ = (j + 1) * CELL + wide;
    const here = ({ bounds }) => bounds.maxX >= minX && bounds.minX <= maxX && bounds.maxZ >= minZ && bounds.minZ <= maxZ;
    const list = Object.freeze([...owns.get(own).filter(here), ...parts.filter(part => here(part) && !left.has(part.solid))].map(({ solid }) => solid));
    lists.delete(key);
    if (lists.size >= KEPT) lists.delete(lists.keys().next().value);
    lists.set(key, { own, list });
    return list;
  }
  const holds = solid => { const { x, z } = getPlayerPosition(); return polygonOverlap(x, z, solid.polygon, WALK_SHAPE.radius); };
  /** Whoever stands in a house when it appears, or is set down in one, walks out of it first; until then it is open. */
  function open() { lists = new Map(); left = new Set(solids.filter(holds)); }
  const feet = () => { const { x, y, z } = getPlayerPosition(); return y - PLAYER_ORIGIN_Y + hillGround(x, z); };
  return {
    solids,
    setActive(active) {
      open(); last = null;
      setAddedObstacles(active ? near : null);
      setRaisedGround(active ? raisedWalk({ hills, feet }) : null);
      setDetours(active ? points => leadAround(points, { hills }) : null);
      setShownTower(active && hills ? SHOWN_TOWER : null);
      setStudentCampusWalk(active && hills ? beforeRooms : null);
    },
    follow() {
      const { x, z } = getPlayerPosition(), before = last;
      last = { x, z };
      if (before && Math.hypot(x - before.x, z - before.z) > STRIDE) { open(); return; }
      for (const solid of left) if (!holds(solid)) { left.delete(solid); lists.clear(); }
    },
    destroy() { this.setActive(false); }
  };
}
