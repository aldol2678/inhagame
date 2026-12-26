// The rides of the mobility book without rules of their own: scooter, skateboard and basket bike, ridden at once,
// and the car, which is called to a free place nearby (`summonUX` in the registry tells them apart).
// Where each one is parked, and the entity that shows it there. An entity is made when its ride is first parked.
export const CAMPUS_SCOOTER_ID = "mount.campus_scooter.prototype";
export const CAMPUS_SKATEBOARD_ID = "mount.campus_skateboard.prototype";
export const CAMPUS_BASKET_BIKE_ID = "mount.campus_basket_bike.prototype";
export const CAMPUS_CAR_ID = "mount.campus_car.prototype";
export const CAMPUS_RIDE_IDS = Object.freeze([CAMPUS_SCOOTER_ID, CAMPUS_SKATEBOARD_ID, CAMPUS_BASKET_BIKE_ID, CAMPUS_CAR_ID]);

const parked = new Map(); // id → { pose, visible, prop }
let makeProp = null;
function sync(id) {
  const ride = parked.get(id);
  if (!ride) return;
  if (!ride.prop && ride.visible) ride.prop = makeProp?.(id) ?? null;
  if (!ride.prop) return;
  ride.prop.enabled = ride.visible;
  ride.prop.setLocalPosition(ride.pose.x, ride.pose.y, ride.pose.z);
  ride.prop.setLocalEulerAngles(0, ride.pose.yaw, 0);
}
/** `make(id)` gives the entity of a parked ride. */
export function setCampusRidePropFactory(make) { makeProp = make; for (const id of parked.keys()) sync(id); }
export function getCampusRideParkedPose(id) { const ride = parked.get(id); return ride ? { ...ride.pose } : null; }
export function parkCampusRideAt(id, pose) {
  if (!CAMPUS_RIDE_IDS.includes(id) || !pose || ![pose.x, pose.y, pose.z, pose.yaw].every(Number.isFinite)) return false;
  parked.set(id, { prop: parked.get(id)?.prop ?? null, pose: { ...pose }, visible: true });
  sync(id);
  return true;
}
export function setCampusRidePropVisible(id, visible) {
  const ride = parked.get(id);
  if (ride) { ride.visible = visible === true; sync(id); }
}
