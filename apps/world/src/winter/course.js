// Coordinates in the private race scene. Both the gate art and the room's
// checkpoint tests use these boundaries, including both edges of an ice strip.
export const COURSE = {
  halfWidth: 5, finish: 72, ice: [[18, 33], [48, 61]],
  gates: [{ z: 16, x: -2 }, { z: 36, x: 2 }, { z: 56, x: -2 }], gateRadius: 1.7
};
export const onIce = z => COURSE.ice.some(([start, end]) => z >= start && z <= end);
