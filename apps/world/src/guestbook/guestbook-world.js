// Main-gate guestbook world anchor.
// The stand sits on the west side of the gate opening, opposite the guard booth and away from
// the main NPC position. Measurements are game-layout estimates, not surveyed furniture.
import { GATE_FRAME } from "../roadview-layout.js";
import { metersToWorld } from "../world-scale.js";

const U = -6.2;
const V = 2.7;
const WIDTH = 0.95;
const DEPTH = 0.75;
const center = GATE_FRAME.at(U, V);
// While the campus is shown in its new look, the stand is moved to where the canal begins, and the
// place where the book can be opened goes along. What is recorded here stays the game's own.
let moved = [0, 0];
export function setShownGuestbook(move = null) { moved = move ?? [0, 0]; }

export const MAIN_GATE_GUESTBOOK = Object.freeze({
  id: "main_gate_guestbook",
  locationKey: "main_gate",
  get x() { return center.x + moved[0]; },
  y: 0,
  get z() { return center.z + moved[1]; },
  yaw: GATE_FRAME.yaw,
  u: U,
  v: V,
  interactionRadius: metersToWorld(3)
});

export const MAIN_GATE_GUESTBOOK_COLLIDER = Object.freeze({
  id: "main_gate_guestbook_stand",
  polygon: Object.freeze([
    GATE_FRAME.at(U - WIDTH / 2, V - DEPTH / 2),
    GATE_FRAME.at(U + WIDTH / 2, V - DEPTH / 2),
    GATE_FRAME.at(U + WIDTH / 2, V + DEPTH / 2),
    GATE_FRAME.at(U - WIDTH / 2, V + DEPTH / 2)
  ].map(Object.freeze)),
  minY: 0,
  maxY: 1.35
});
