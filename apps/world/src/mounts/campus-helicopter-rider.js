// Local/remote helicopter presentation attached to the player root.
// Flight authority lives in PlayerController; this module only presents body bank and spinning rotors.
import * as pc from "playcanvas";
import { PLAYER_ORIGIN_Y } from "../player-dimensions.js";
import { HELICOPTER_MAIN_ROTOR, HELICOPTER_PIVOT, HELICOPTER_RIDER, HELICOPTER_TAIL_ROTOR, helicopterPane, helicopterShape, rotorBladesShape, tailRotorShape } from "./campus-helicopter-shape.js";
import { addVehicleMesh } from "./vehicle-mesh.js";

export function attachRiderHelicopter(player) {
  const root = new pc.Entity("Rider_CampusHelicopter");
  player.addChild(root);
  root.setLocalPosition(0, -PLAYER_ORIGIN_Y, 0);
  root.enabled = false;

  // The body hangs in a holder, so it leans round the pilot and not round the ground under it.
  const body = new pc.Entity("helicopter_body");
  root.addChild(body);
  const { y: pivotY, z: pivotZ } = HELICOPTER_PIVOT;
  body.setLocalPosition(0, pivotY, pivotZ);
  const hang = (entity, { x = 0, y = 0, z = 0 } = {}) => { entity.setLocalPosition(x, y - pivotY, z - pivotZ); return entity; };
  hang(addVehicleMesh(body, "helicopter", helicopterShape));
  hang(addVehicleMesh(body, "helicopter_canopy", helicopterPane, { glass: true }));
  const mainRotor = hang(new pc.Entity("main_rotor"), HELICOPTER_MAIN_ROTOR);
  body.addChild(mainRotor);
  for (const turn of [0, 90]) addVehicleMesh(mainRotor, "rotor_blades", () => rotorBladesShape()).setLocalEulerAngles(0, turn, 0);
  const tailRotor = hang(addVehicleMesh(body, "tail_rotor", () => tailRotorShape()), HELICOPTER_TAIL_ROTOR);
  root.riderFit = HELICOPTER_RIDER;

  let mainAngle = 0;
  let tailAngle = 0;
  return {
    root,
    update(dt, { active = false, pitch = 0, roll = 0 } = {}) {
      root.enabled = active === true;
      if (!root.enabled) return;
      const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05));
      mainAngle = (mainAngle + step * 900) % 360;
      tailAngle = (tailAngle + step * 1350) % 360;
      mainRotor.setLocalEulerAngles(0, mainAngle, 0);
      tailRotor.setLocalEulerAngles(tailAngle, 0, 0);
      body.setLocalEulerAngles(Number.isFinite(pitch) ? pitch : 0, 0, Number.isFinite(roll) ? -roll : 0);
    }
  };
}
