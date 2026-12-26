// The gathering basket and the movement that goes with it. Local picture only: nothing is worn, owned or sent.
import { HUMAN_HEIGHT } from "../player-dimensions.js";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { basket } from "./life-loop-shapes.js";

const H = HUMAN_HEIGHT, BEAT = 7.4; // radians a second: a dip about every .85 s
const REST = Object.freeze({ bodyY: 0, bodyPitch: 0, bodyYaw: 0, bodyRoll: 0, wingL: Object.freeze([0, 0, 0]), wingR: Object.freeze([0, 0, 0]), legL: 0, legR: 0 });

/** The body while gathering, added to the standing pose (degrees). */
export function gatherPose(seconds, { still = false } = {}) {
  if (still) return { ...REST, bodyPitch: 14, wingL: [-46, 0, 6], wingR: [-46, 0, -6] };
  const ease = Math.min(1, seconds / .18), dip = (1 - Math.cos(seconds * BEAT)) / 2;
  return { ...REST, bodyY: -.02 * dip * ease, bodyPitch: (9 + 15 * dip) * ease, bodyYaw: Math.sin(seconds * BEAT / 2) * 6 * ease,
    wingL: [-46 * ease, 0, 8 * ease], wingR: [(-34 - 44 * dip) * ease, 0, -8 * ease] };
}

export function createHarvestTool({ app, character, reducedMotion = () => false }) {
  const material = blockMaterial("life-loop-basket");
  let entity = null, seconds = 0;
  const frame = () => character.getEquipmentAnchor?.("ACCESSORY")?.parent ?? null;
  function hide() { entity?.destroy(); entity = null; }
  return Object.freeze({
    show(leaf) {
      hide();
      const parent = frame();
      seconds = 0;
      if (!parent) return false;
      entity = blockEntity({ app, name: "Life_Gathering_Basket", parts: basket(leaf), material, castShadows: true });
      parent.addChild(entity);
      return true;
    },
    /** Moves the basket and returns the body pose of this frame. */
    update(dt) {
      seconds += dt;
      const still = reducedMotion(), dip = still ? 0 : (1 - Math.cos(seconds * BEAT)) / 2, size = still ? 1 : Math.min(1, .3 + seconds * 5);
      entity?.setLocalPosition(.1 * H, (.33 - .12 * dip) * H, (.33 + .04 * dip) * H);
      entity?.setLocalEulerAngles(-6 + 26 * dip, 0, still ? 0 : Math.sin(seconds * BEAT) * 7);
      entity?.setLocalScale(size, size, size);
      return gatherPose(seconds, { still });
    },
    hide,
    get shown() { return entity !== null; },
    dispose() { hide(); material.destroy(); }
  });
}
