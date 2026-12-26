// Where a crafted piece of furniture may lie in the personal room.
//
// The room's own validator decides. It knows only the furniture of the catalog, so a crafted cushion asks
// with the footprint of the cushion the shop sells: the same size, the same surfaces, the same grid.
import { FURNITURE_ERRORS, FURNITURE_SURFACE_BOUNDS, furnitureBox, furniturePlacementsOverlap, positionOnSurface, validateFurniture } from "../rooms/furniture-layout.js";
import { LIFE_ITEM } from "./life-loop-catalog.js";

export const CRAFTED_FOOTPRINT = Object.freeze({ [LIFE_ITEM.CUSHION]: "furniture.induck_cushion" });
export const CRAFTED_PLACEMENT_LIMIT = 6;
export const CRAFTED_ERRORS = Object.freeze({
  ...FURNITURE_ERRORS, PLACEMENT_LIMIT: `시험 가구는 ${CRAFTED_PLACEMENT_LIMIT}개까지 놓을 수 있어요.`, PLAYER_IN_WAY: "내가 서 있는 자리예요."
});

const FIELDS = "id,itemId,surface,x,yaw,z";
const asRoomObject = ({ id, itemId, surface, x, z, yaw }) => ({ id, itemId: CRAFTED_FOOTPRINT[itemId], surface, x, z, yaw });

/** Null when the piece may lie there, otherwise a key of CRAFTED_ERRORS. Its own former place does not count. */
export function craftedPlacementError(placement, { crafted = [], roomObjects = [] } = {}) {
  if (!placement || Object.keys(placement).sort().join() !== FIELDS || !CRAFTED_FOOTPRINT[placement.itemId]) return "INVALID_LAYOUT";
  const object = asRoomObject(placement), error = validateFurniture([object]);
  if (error) return error;
  const others = [...roomObjects, ...crafted.filter(other => other.id !== placement.id).map(asRoomObject)];
  return others.some(other => furniturePlacementsOverlap(object, other)) ? "FURNITURE_OVERLAP" : null;
}
export const craftedBox = placement => furnitureBox(asRoomObject(placement));

const inside = ({ minX, maxX, minZ, maxZ }, { x, z }) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
/** The place a point of the room stands for: on the bed when it is over the bed, else on the floor, on the room's grid. */
export function craftedPlacementAt({ id, itemId, point, yaw = 0 }) {
  const surface = inside(FURNITURE_SURFACE_BOUNDS.bed, point) ? "bed" : "floor";
  return { id, itemId, surface, ...positionOnSurface(surface, point.x, point.z, yaw) };
}
