// Seat interaction wiring: aligns the player to a seat, stands up on locomotion input, keeps the
// prompt in sync and shares the state online. Dependencies are injected so Node tests drive it.
// It reads PlayerController input and only sets the transform when sitting/standing; the
// controller keeps physics and collision for everything else.

import { SeatController, findSeat, locomotionIntent } from "./seat-anchors.js";
import { canOccupy, campusObstacles } from "./world-collision.js";
import { roadviewGroundHeight } from "./roadview-layout.js";
import { WALK_SHAPE } from "./player-dimensions.js";

// Preserve the original anchors; the anime fountain planter narrows the exit
// of these two seats. The alternate exits are measured in the existing bench frame.
const GARDEN_EXIT_OFFSETS = Object.freeze({
  SEAT_library_garden_bench_2_1: Object.freeze([-.35, .55]),
  SEAT_library_garden_bench_2_2: Object.freeze([-.30, -.40])
});
export function resolveCampusGardenStandPoint(anchor, original) {
  const offsets = Object.hasOwn(GARDEN_EXIT_OFFSETS,anchor?.id) ? GARDEN_EXIT_OFFSETS[anchor.id] : null;
  if (!offsets || anchor.roomId || original !== anchor.standPoint) return original;
  if (canOccupy(original)) return original;
  const [ahead, side] = offsets, d = anchor.approachDirection;
  const x = original.x + d.x * ahead - d.z * side;
  const z = original.z + d.z * ahead + d.x * side;
  const point = { x, z, y: roadviewGroundHeight(x,z) + WALK_SHAPE.footOffset };
  const shape = { ...WALK_SHAPE, radius: WALK_SHAPE.radius + .1 };
  if (!canOccupy(point, shape)) return null;
  // The seated pose intentionally overlaps its own bench. Every other solid
  // must clear the short exit corridor, not just the final standing point.
  const from = anchor.position, steps = Math.max(1, Math.ceil(Math.hypot(x-from.x,z-from.z)/.025));
  for (let i=0;i<=steps;i++) {
    const px=from.x+(x-from.x)*i/steps, pz=from.z+(z-from.z)*i/steps;
    const p={ x:px,z:pz,y:roadviewGroundHeight(px,pz)+WALK_SHAPE.footOffset };
    const obstacles=campusObstacles(p,shape.radius).filter(o=>o.id!==anchor.interactableId);
    if (!canOccupy(p,shape,obstacles)) return null;
  }
  return point;
}

export function createSeatInteraction({
  player, controller, emotes, places, getOnline = () => null, seats = new SeatController(),
  getAnchors = () => undefined, getSpaceId = () => null,
  getPlaceZoneId = () => places.getCurrentPlaceZone()?.id ?? null,
  canInteract = () => true, resolveStandPoint = anchor => anchor.standPoint
}) {
  let nearby = null;
  let seatedSpaceId = null;
  const occupants = () => getOnline()?.remoteSeatedPositions() ?? [];
  const currentAnchor = anchor => {
    const anchors = getAnchors();
    return anchors === undefined ? anchor : anchors.find(candidate => candidate.id === anchor?.id &&
      candidate.geometryKey === anchor.geometryKey && candidate.yaw === anchor.yaw && ["x", "y", "z"].every(axis => candidate.position[axis] === anchor.position[axis]));
  };

  function sitDown(anchor) {
    if (!canInteract() || controller.mounted || !controller.grounded || !currentAnchor(anchor)) return false;
    if (!seats.sit(anchor, { occupants: occupants() })) return false;
    seatedSpaceId = getSpaceId();
    nearby = null;
    emotes?.cancel("sit");
    controller.moving = false;
    controller.velocityY = 0;
    controller.jumpQueued = false;
    player.setLocalPosition(anchor.position.x, anchor.position.y, anchor.position.z);
    player.setLocalEulerAngles(0, anchor.yaw, 0);
    getOnline()?.forcePose();
    return true;
  }

  function standUp(reason) {
    const anchor = seats.seated;
    if (!anchor) return false;
    // A late callback must never apply a room-local anchor to a different coordinate frame.
    const sameSpace = seatedSpaceId === getSpaceId();
    const requested = sameSpace ? resolveStandPoint(anchor) : null;
    const point = sameSpace ? resolveCampusGardenStandPoint(anchor, requested) : null;
    // If this narrow campus exit is obstructed, keep the seated state rather
    // than teleport into a planter. Other room/lifecycle semantics stay intact.
    if (sameSpace && Object.hasOwn(GARDEN_EXIT_OFFSETS,anchor.id) && requested === anchor.standPoint && !anchor.roomId && !point) return false;
    seats.stand(reason);
    seatedSpaceId = null;
    nearby = null;
    if (sameSpace) {
      if (point) player.setLocalPosition(point.x, point.y, point.z);
      controller.velocityY = 0;
      controller.grounded = true;
      controller.moving = false;
      getOnline()?.forcePose();
    }
    return true;
  }

  return {
    seats,
    get nearby() { return nearby; },
    sitDown,
    standUp,
    toggle() {
      if (seats.isSeated) return standUp("explicit");
      // Re-resolve at activation, including mobile taps and furniture refreshes between frames.
      refreshNearby();
      return nearby ? sitDown(nearby) : false;
    },
    // S1 rule: an emote while seated stands the player up first; no seated emote variants yet.
    requestEmote(id, locomotion) {
      if (seats.isSeated) {
        if (!standUp("emote")) return false;
        return emotes.request(id, { moving: false, grounded: true, mounted: false });
      }
      return emotes.request(id, locomotion);
    },
    // Before PlayerController.update: stand on move/jump/mount/zone change.
    // Returns true while the player stays seated (the controller must not translate them).
    beforeController() {
      if (!seats.isSeated) return false;
      const reason = seatedSpaceId !== getSpaceId() ? "space"
        : !currentAnchor(seats.seated) ? "furniture"
          : seats.shouldStand({ intent: locomotionIntent(controller), placeZoneId: getPlaceZoneId() });
      if (reason) standUp(reason);
      return seats.isSeated;
    },
    // After the frame's movement: which free seat, if any, the prompt offers.
    refreshNearby
  };

  function refreshNearby() {
    nearby = canInteract() && !seats.isSeated && !controller.mounted && controller.grounded
      ? findSeat(player.getLocalPosition(), { occupants: occupants(), anchors: getAnchors() }) : null;
    return nearby;
  }
}
