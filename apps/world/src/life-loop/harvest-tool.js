// The basket, axe or pickaxe and the movement that goes with it. Local picture only: nothing is worn, owned or sent.
import { HUMAN_HEIGHT } from "../player-dimensions.js";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { axe, pickaxe } from "./harvest-shapes.js";
import { LIFE_NODE_KIND } from "./life-loop-places.js";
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

// Two strokes per hold. The weight comes down faster than the hand lifts again.
function strike(entity, seconds, still, size) {
  const cycle = (seconds % .8) / .8;
  const t = still ? .65 : cycle < .37 ? cycle / .37 : (1 - cycle) / .63;
  const hit = t * t * (3 - 2 * t), ease = still ? 1 : Math.min(1, seconds / .12);
  entity?.setLocalPosition((.25 - .1 * hit) * H, (.67 - .17 * hit) * H, (.21 + .21 * hit) * H);
  entity?.setLocalEulerAngles(-10 + 100 * hit, -8, -12 + 8 * hit);
  entity?.setLocalScale(size, size, size);
  return { ...REST, bodyPitch: (2 + 20 * hit) * ease, bodyYaw: (12 - 25 * hit) * ease, bodyY: -.04 * hit * ease,
    wingL: [-35 * ease, 0, 12 * ease], wingR: [(-126 + 58 * hit) * ease, 0, -14 * ease] };
}

export function createHarvestTool({ app, character, reducedMotion = () => false }) {
  const material = blockMaterial("life-loop-tool");
  let entity = null, seconds = 0, striking = false;
  const frame = () => character.getEquipmentAnchor?.("ACCESSORY")?.parent ?? null;
  function hide() { entity?.destroy(); entity = null; }
  return Object.freeze({
    show(kind) {
      hide();
      const parent = frame();
      seconds = 0;
      if (!parent) return false;
      const log = kind === LIFE_NODE_KIND.LOG, ore = kind === LIFE_NODE_KIND.ORE;
      striking = log || ore;
      const name = log ? "Life_Logging_Axe" : ore ? "Life_Mining_Pickaxe" : "Life_Gathering_Basket";
      const parts = log ? axe() : ore ? pickaxe() : basket(kind === LIFE_NODE_KIND.LEAF);
      entity = blockEntity({ app, name, parts, material, castShadows: true });
      parent.addChild(entity);
      return true;
    },
    /** Moves the tool and returns the body pose of this frame. */
    update(dt) {
      seconds += dt;
      const still = reducedMotion(), dip = still ? 0 : (1 - Math.cos(seconds * BEAT)) / 2, size = still ? 1 : Math.min(1, .3 + seconds * 5);
      if (striking) return strike(entity, seconds, still, size);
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
