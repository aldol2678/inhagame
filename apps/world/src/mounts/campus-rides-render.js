import * as pc from "playcanvas";
import { PLAYER_ORIGIN_Y } from "../player-dimensions.js";
import { addCranks, BASKET_BIKE_LOOK, BIKE_CRANK, BIKE_RIDER, bikeShape } from "./campus-bike-shape.js";
import { CAR_RIDER, carPane, carShape } from "./campus-car-shape.js";
import { CAMPUS_BASKET_BIKE_ID, CAMPUS_CAR_ID, CAMPUS_SCOOTER_ID, CAMPUS_SKATEBOARD_ID } from "./campus-rides-world.js";
import { SCOOTER_RIDER, scooterShape } from "./campus-scooter-shape.js";
import { SKATEBOARD_RIDER, skateboardShape } from "./campus-skateboard-shape.js";
import { addVehicleMesh } from "./vehicle-mesh.js";
import { VehicleShape } from "./vehicle-shape.js";

const RIDES = {
  [CAMPUS_SCOOTER_ID]: { name: "CampusScooter", mesh: "scooter", shape: scooterShape, fit: SCOOTER_RIDER },
  [CAMPUS_SKATEBOARD_ID]: { name: "CampusSkateboard", mesh: "skateboard", shape: skateboardShape, fit: SKATEBOARD_RIDER },
  [CAMPUS_BASKET_BIKE_ID]: { name: "CampusBasketBike", mesh: "basket_bike", shape: options => bikeShape({ ...options, look: BASKET_BIKE_LOOK }), fit: BIKE_RIDER, cranks: true },
  [CAMPUS_CAR_ID]: { name: "CampusCar", mesh: "car", shape: carShape, fit: CAR_RIDER, pane: carPane, same: true }
};

/** One of the rides: under a rider, or standing on its own. */
export function createCampusRide(parent, id, { rider = false } = {}) {
  const { name, mesh, shape, fit, cranks, pane, same } = RIDES[id];
  const root = new pc.Entity(`${rider ? "Rider" : "Parked"}_${name}`);
  parent.addChild(root);
  root.setLocalPosition(0, rider ? -PLAYER_ORIGIN_Y : 0, 0);
  root.enabled = false;
  addVehicleMesh(root, rider || same ? mesh : `${mesh}_parked`, () => shape({ parked: !rider }));
  if (pane) addVehicleMesh(root, `${mesh}_windscreen`, pane, { glass: true });
  root.riderFit = fit;
  if (rider && cranks) {
    const turning = addVehicleMesh(root, "bike_cranks", () => addCranks(new VehicleShape()));
    turning.setLocalPosition(0, BIKE_CRANK.y, BIKE_CRANK.z);
    root.riderFit = { ...fit, pedal: turn => turning.setLocalEulerAngles(turn, 0, 0) };
  }
  return root;
}
