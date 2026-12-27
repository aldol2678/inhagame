import * as pc from "playcanvas";
import { PLAYER_ORIGIN_Y } from "../player-dimensions.js";
import { KART_RIDER, kartPane, kartShape } from "./campus-kart-shape.js";
import { addVehicleMesh } from "./vehicle-mesh.js";
export function createCampusKart(parent, { rider = false } = {}) {
  const root = new pc.Entity(rider ? "Rider_CampusKart" : "Parked_CampusKart");
  parent.addChild(root);
  root.setLocalPosition(0, rider ? -PLAYER_ORIGIN_Y : 0, 0);
  root.enabled = false;
  addVehicleMesh(root, "kart", kartShape);
  addVehicleMesh(root, "kart_windscreen", kartPane, { glass: true });
  root.riderFit = KART_RIDER;
  return root;
}
