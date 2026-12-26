// Shared campus bicycle. Parked visual at the main gate; ride is ground-only.
import { GATE_FRAME } from "../roadview-layout.js";
import { metersToWorld } from "../world-scale.js";

export const CAMPUS_BIKE_ID = "mount.campus_bike.default";

const U = 6.05;
const V = 3.2;
const LENGTH = 1.12;
const WIDTH = 0.44;
const V0 = V - LENGTH / 2;
const V1 = V + LENGTH / 2;

const center = GATE_FRAME.at(U, V);

export const MAIN_GATE_CAMPUS_BIKE = Object.freeze({
  id: "main_gate_campus_bike",
  mountId: CAMPUS_BIKE_ID,
  rideable: true,
  u: U,
  v: V,
  x: center.x,
  y: 0,
  z: center.z,
  yaw: GATE_FRAME.yaw,
  interactionRadius: metersToWorld(3)
});

export const MAIN_GATE_CAMPUS_BIKE_COLLIDER = Object.freeze({
  id: "main_gate_campus_bike",
  polygon: Object.freeze([
    GATE_FRAME.at(U - WIDTH / 2, V0),
    GATE_FRAME.at(U + WIDTH / 2, V0),
    GATE_FRAME.at(U + WIDTH / 2, V1),
    GATE_FRAME.at(U - WIDTH / 2, V1)
  ].map(Object.freeze)),
  minY: 0,
  maxY: 0.72
});

let propRoot = null;
export function setCampusBikePropRoot(root) {
  propRoot = root ?? null;
}
export function setCampusBikePropVisible(visible) {
  if (propRoot) propRoot.enabled = visible === true;
}
