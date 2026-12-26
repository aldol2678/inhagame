// PlayCanvas presentation for the parked stadium helicopter.
import * as pc from "playcanvas";
import { HELICOPTER_MAIN_ROTOR, HELICOPTER_TAIL_ROTOR, helicopterPane, helicopterShape, rotorBladesShape, tailRotorShape } from "./campus-helicopter-shape.js";
import { setCampusHelicopterPropRoot } from "./campus-helicopter-world.js";
import { addVehicleMesh } from "./vehicle-mesh.js";

export function buildCampusHelicopter(root) {
  const holder = new pc.Entity("stadium_campus_helicopter_root");
  root.addChild(holder);
  // Nothing turns while it is parked, so the rotors are part of the one mesh.
  addVehicleMesh(holder, "stadium_campus_helicopter", () => {
    const shape = helicopterShape();
    for (const turn of [45, 135]) rotorBladesShape(shape, { y: HELICOPTER_MAIN_ROTOR.y, turn });
    return tailRotorShape(shape, HELICOPTER_TAIL_ROTOR);
  });
  addVehicleMesh(holder, "helicopter_canopy", helicopterPane, { glass: true });
  setCampusHelicopterPropRoot(holder);
  return holder;
}
