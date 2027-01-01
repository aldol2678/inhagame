import { FURNITURE_SURFACE_BOUNDS } from "../rooms/furniture-layout.js";
import { craftedPlacementAt, craftedPlacementError } from "./crafted-furniture-rules.js";
import { LIFE_ITEM } from "./life-loop-catalog.js";

const desk = FURNITURE_SURFACE_BOUNDS.desk;
const gap = (v, lo, hi) => Math.max(lo - v, 0, v - hi);

// The whole desk is reachable from its edge, including a second row behind the first.
export const withinDeskReach = ({ x, z }) =>
  Math.hypot(gap(x, desk.minX, desk.maxX), gap(z, desk.minZ, desk.maxZ)) <= 1.1;

// Start facing the door. Enumerate the desk grid only on an explicit choice, never
// move a ghost automatically after a rotation or when other furniture arrives.
export function frameSlots(id, yaw, accepts) {
  const slots = [];
  for (let z = Math.floor(desk.maxZ * 4) / 4; z >= desk.minZ; z -= .25) {
    for (let x = Math.ceil(desk.minX * 4) / 4; x <= desk.maxX; x += .25) {
      const piece = craftedPlacementAt({ id, itemId: LIFE_ITEM.FRAME, point: { x, z }, yaw });
      if (!craftedPlacementError(piece) && accepts(piece)) slots.push(piece);
    }
  }
  return slots;
}

export function firstFrameSlot(id, accepts) {
  for (const yaw of [180, 270, 225]) {
    const [slot] = frameSlots(id, yaw, accepts);
    if (slot) return slot;
  }
  // Even when full, show the clash in red and let the player turn or cancel.
  return frameSlots(id, 180, () => true)[0];
}
