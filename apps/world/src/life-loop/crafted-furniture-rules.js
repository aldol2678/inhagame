// Where a crafted piece of furniture may lie in the personal room.
//
// Borrow the catalog's cushion and desk-only monitor footprints for the room validator.
// The bag and saved placements always use the crafted item IDs.
import { FURNITURE_ERRORS, FURNITURE_SURFACE_BOUNDS, furnitureBox, furniturePlacementsOverlap, positionOnSurface, validateFurniture } from "../rooms/furniture-layout.js";
import { LIFE_ITEM } from "./life-loop-catalog.js";

export const CRAFTED_FOOTPRINT = Object.freeze({
  [LIFE_ITEM.CUSHION]: "furniture.induck_cushion",
  [LIFE_ITEM.FRAME]: "furniture.dorm_monitor"
});
export const CRAFTED_PLACEMENT_LIMIT = 6;
export const CRAFTED_ERRORS = Object.freeze({
  ...FURNITURE_ERRORS, PLACEMENT_LIMIT: `직접 만든 가구는 ${CRAFTED_PLACEMENT_LIMIT}개까지 놓을 수 있어요.`, PLAYER_IN_WAY: "내가 서 있는 자리예요."
});

const FIELDS = "id,itemId,surface,x,yaw,z";
const asRoomObject = ({ id, itemId, surface, x, z, yaw }) => ({ id, itemId: CRAFTED_FOOTPRINT[itemId], surface, x, z, yaw });

/** Null when the piece may lie there, otherwise a key of CRAFTED_ERRORS. Its own former place does not count. */
export function craftedPlacementError(placement, { crafted = [], roomObjects = [] } = {}) {
  if (!placement || Object.keys(placement).sort().join() !== FIELDS || typeof placement.id !== "string" ||
    typeof placement.itemId !== "string" || !Object.hasOwn(CRAFTED_FOOTPRINT, placement.itemId)) return "INVALID_LAYOUT";
  const object = asRoomObject(placement), error = validateFurniture([object]);
  if (error) return error;
  const others = [...roomObjects, ...crafted.filter(other => other.id !== placement.id).map(asRoomObject)];
  return others.some(other => furniturePlacementsOverlap(object, other)) ? "FURNITURE_OVERLAP" : null;
}
export const craftedBox = placement => furnitureBox(asRoomObject(placement));

const inside = ({ minX, maxX, minZ, maxZ }, { x, z }) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
/** The validator checks the entire rotated footprint after snapping to the surface grid. */
export function craftedPlacementAt({ id, itemId, point, yaw = 0 }) {
  const surface = itemId === LIFE_ITEM.FRAME ? "desk" : inside(FURNITURE_SURFACE_BOUNDS.bed, point) ? "bed" : "floor";
  return { id, itemId, surface, ...positionOnSurface(surface, point.x, point.z, yaw) };
}
