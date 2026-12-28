import * as pc from "playcanvas";
import { PLAYER_ORIGIN_Y } from "../player-dimensions.js";
import { addCranks, BIKE_CRANK, BIKE_RIDER, bikeShape } from "./campus-bike-shape.js";
import { VehicleShape } from "./vehicle-shape.js";
import { addVehicleMesh } from "./vehicle-mesh.js";

// The bike under a rider. The player root sits PLAYER_ORIGIN_Y above terrain,
// so the bike root is lowered by the same amount and its wheels touch the ground.
export function attachRiderBike(player) {
  const root = new pc.Entity("Rider_CampusBike");
  player.addChild(root);
  root.setLocalPosition(0, -PLAYER_ORIGIN_Y, 0);
  root.enabled = false;
  addVehicleMesh(root, "bike", () => bikeShape());
  const cranks = addVehicleMesh(root, "bike_cranks", () => addCranks(new VehicleShape()));
  cranks.setLocalPosition(0, BIKE_CRANK.y, BIKE_CRANK.z);
  root.riderFit = { ...BIKE_RIDER, pedal: turn => cranks.setLocalEulerAngles(turn, 0, 0) };
  return root;
}

/** The bike that waits at the main gate, in the frame of its place there. */
export function addParkedBike(root, { x, y, z, yaw }) {
  root.setLocalPosition(x, y, z);
  root.setLocalEulerAngles(0, yaw, 0);
  return addVehicleMesh(root, "main_gate_campus_bike", () => bikeShape({ parked: true }));
}
