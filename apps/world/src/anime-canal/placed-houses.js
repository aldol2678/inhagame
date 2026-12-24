import { FACILITIES } from '../campus-facilities.js';

// The houses of the campus where they really stand. The open map, and the game
// with it, has 로스쿨관 twelve metres too close to the library: right on the road that
// runs between the two. Two aerial photographs of 2026 whose cameras were solved
// show its front beyond that road; while the look is shown it stands there. The
// other houses are drawn where the map has them, a few of them some metres off.

/** How far such a house moves, east and north. */
const MOVED = Object.freeze({ bldg_lawschool: Object.freeze([-2.909, -5.248]) });
const shifted = ({ x, z }, [dx, dz]) => Object.freeze({ x: x + dx, z: z + dz }), rings = (list, by) => Object.freeze(list.map(ring => Object.freeze(ring.map(p => shifted(p, by)))));

/** FACILITIES with these houses at their real places. */
export const PLACED = Object.freeze(FACILITIES.map(house => {
  const by = MOVED[house.id];
  return by ? Object.freeze({ ...house, rings: rings(house.rings, by), parts: rings(house.parts, by), center: shifted(house.center, by), footprintCenter: shifted(house.footprintCenter, by) }) : house;
}));
export const placed = id => PLACED.find(house => house.id === id);
/** Whether an obstacle of the game stands where such a house was. */
export const isMoved = ({ id }) => Object.keys(MOVED).some(house => id.startsWith(`${house}_`));
/** The same houses as obstacles at their real places. */
export const movedSolids = () => Object.keys(MOVED).map(placed).flatMap(({ id, parts, height }) => parts.map((polygon, k) => ({ id: `${id}_placed_${k}`, polygon, minY: 0, maxY: height })));
