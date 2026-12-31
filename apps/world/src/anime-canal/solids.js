import { setShownTower } from '../biryong/biryong-layout.js';
import { WORLD_BOUNDS } from '../campus-layout.js';
import { setShownDoors } from '../jeongseok/interior-rooms.js';
import { overPondWater } from '../landmark-detail-layout.js';
import { PLAYER_ORIGIN_Y, WALK_SHAPE } from '../player-dimensions.js';
import { polygonOverlap } from '../polygon-collision.js';
import { ownGroundHeight, roadviewGroundHeight, setRaisedGround } from '../roadview-layout.js';
import { setStudentCampusWalk, studentCampusGroundHeight } from '../student-center-runtime.js';
import { setDetours } from '../walk-ways.js';
import { canOccupy, setAddedObstacles } from '../world-collision.js';
import { aircraftSolids, isOldAircraft } from './aircraft.js';
import { LAWN_PLANTER } from './canal-roads.js';
import { carSolids } from './car-list.js';
import { eastSolids } from './five-east.js';
import { fiveSolids } from './five-front.js';
import { backSolids, rearSolids } from './hall-back.js';
import { lawSolids, lawWalk } from './law-front.js';
import { DOOR_MOVE } from './library-frame.js';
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

// What the look adds to the campus that nobody walks through: the real houses around it, what stands in the sports grounds, before
// 정석 and in its gardens, behind 본관 and at the main gate, 학생회관 without the rooms of the game, 정석, 로스쿨관, 우남호 and 비룡탑 at their real
// places, and the parked cars. The game's own collision has them while the look is shown, and with them the height of the places
// where people walk on other ground than today (raised-ground.js). All of it counts in the flat ground plan the game walks on.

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
const FAR = 40, AWAY = 16, GRID = .3, HOP = .9;      // how far off a free place is looked for, how far one must get from it, in what steps, and how high people jump
const AT_WALL = { ...WALK_SHAPE, radius: .36 }, FREE = { ...WALK_SHAPE, radius: 1.2 };   // a wall nearer than the first pushes the camera into the player, with the second there is a view on every side
const boundsOf = solid => {
  if (!solid.polygon) return solid;
  const xs = solid.polygon.map(p => p.x), zs = solid.polygon.map(p => p.z);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
};
const bounded = list => list.map(solid => ({ solid, bounds: boundsOf(solid) }));

/**
 * Answers which obstacles stand near a place, the game's own and the added ones, in the game's order. A step of the player looks at
 * every obstacle it is given, today all of the campus; with one list for each cell of the ground it costs a small part of that.
 */
export function createSolids({ hills = true, raise = null, solids = addedSolids({ hills }), getPlayerPosition, setPlayerPosition = null }) {
  const parts = bounded(solids), owns = new WeakMap();
  let lists = new Map(), left = new Set(), last = null, on = false, stood = false, up = false;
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
  const feet = () => { const { x, y, z } = getPlayerPosition(); return up ? Infinity : y - PLAYER_ORIGIN_Y + hillGround(x, z); };
  /** Whether a body has room at a place outside the rooms of 학생회관, standing or `hop` above the ground, `among` these or all solids. */
  const room = (x, z, hop = 0, shape = WALK_SHAPE, among = undefined) => x > WORLD_BOUNDS.minX && x < WORLD_BOUNDS.maxX && z > WORLD_BOUNDS.minZ && z < WORLD_BOUNDS.maxZ &&
    !overPondWater(x, z) && studentCampusGroundHeight(x, z) === null && canOccupy({ x, y: PLAYER_ORIGIN_Y + roadviewGroundHeight(x, z) + hop, z }, shape, among);
  /** Whether one gets away from a place, as from a light well one does not. What was `seen` before did not lead away. */
  function leadsAway(x, z, seen) {
    const i = Math.round(x / GRID), j = Math.round(z / GRID), around = (u, v) => [[u + 1, v], [u, v + 1], [u - 1, v], [u, v - 1]], todo = around(i, j);
    while (todo.length) {
      const next = todo.pop(), key = next.join(), [u, v] = next.map(n => n * GRID);
      if (seen.has(key) || !seen.add(key) || !room(u, v) && !room(u, v, HOP)) continue;
      if (Math.hypot(u - x, v - z) > AWAY) return true;
      todo.push(...around(...next));
    }
    return false;
  }
  /**
   * Whoever goes on at a place kept long ago, where something new stands today, begins at an open place beside it that leads
   * anywhere, and everybody on the ground as it is now. Where all is solid under a deck, that is the deck.
   */
  function settle() {
    const { x, y, z } = getPlayerPosition(), beside = [];
    if (overPondWater(x, z) || studentCampusGroundHeight(x, z, y - PLAYER_ORIGIN_Y) !== null) return;   // in a boat, or in a room of the game
    for (let r = .1; r < FAR; r = r * 1.15 + .1) for (let k = 0, all = Math.min(24, Math.ceil(r * 30)); k < all; k++) beside.push([x + r * Math.cos(k / all * 2 * Math.PI), z + r * Math.sin(k / all * 2 * Math.PI)]);
    const fits = (shape, seen = new Set()) => ([u, v]) => room(u, v, 0, shape) && leadsAway(u, v, seen), off = ([u, v]) => Math.hypot(u - x, v - z);
    const stays = deck => { up = deck; return fits(WALK_SHAPE)([x, z]); }, nearest = shape => beside.find(fits(shape));
    let to = null;
    if (stays(false) || stays(true)) to = room(x, z, 0, AT_WALL, solids) ? [x, z] : beside.filter(spot => off(spot) < .5).find(fits(AT_WALL));
    if (!to) { up = false; to = nearest(AT_WALL) ?? nearest(WALK_SHAPE); const wide = nearest(FREE); if (wide && off(wide) < off(to) + 4) to = wide; }
    if (to) setPlayerPosition(to[0], PLAYER_ORIGIN_Y + roadviewGroundHeight(...to), to[1]);
    up = false;
  }
  return {
    solids,
    setActive(active) {
      const { x, y, z } = getPlayerPosition();
      on = active; stood = Math.abs(y - PLAYER_ORIGIN_Y - ownGroundHeight(x, z)) < .02; open(); last = null;
      setAddedObstacles(active ? near : null, hills);
      setRaisedGround(active ? raisedWalk({ hills, feet }) : null, active ? raise : null);
      setDetours(active ? points => leadAround(points, { hills }) : null);
      setShownTower(active && hills ? SHOWN_TOWER : null);
      setShownDoors(active && hills ? DOOR_MOVE : null);
      setStudentCampusWalk(active && hills ? beforeRooms : null);
    },
    follow(view, dt, onCampus) {
      const { x, z } = getPlayerPosition(), jumped = last && Math.hypot(x - last.x, z - last.z) > STRIDE;
      if (jumped || stood) { left.clear(); lists.clear(); if (on && onCampus && setPlayerPosition) settle(); open(); stood = false; }
      const now = getPlayerPosition(); last = { x: now.x, z: now.z };
      for (const solid of left) if (!holds(solid)) { left.delete(solid); lists.clear(); }
    },
    destroy() { this.setActive(false); }
  };
}
