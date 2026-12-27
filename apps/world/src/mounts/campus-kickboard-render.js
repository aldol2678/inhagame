import * as pc from "playcanvas";
import { PLAYER_ORIGIN_Y } from "../player-dimensions.js";
import { KICKBOARD_RIDER, kickboardShape } from "./campus-kickboard-shape.js";
import { addVehicleMesh } from "./vehicle-mesh.js";
export function createCampusKickboard(parent, { rider = false } = {}) {
  const root = new pc.Entity(rider ? "Rider_CampusKickboard" : "Parked_CampusKickboard");
  parent.addChild(root);
  root.setLocalPosition(0, rider ? -PLAYER_ORIGIN_Y : 0, 0);
  root.enabled = false;
  addVehicleMesh(root, rider ? "kickboard" : "kickboard_parked", () => kickboardShape({ parked: !rider }));
  root.riderFit = KICKBOARD_RIDER;
  return root;
}
