import { MAIN_GATE_SPAWN } from "../campus-spawn.js";

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const smooth = value => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mixPoint = (a, b, t) => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t)
});

const JOURNEY_REVEAL_SECONDS = 2.4;
const PORTRAIT_ASPECT_MAX = 0.78;
const PORTRAIT_ASPECT_FULL = 0.48;
const portraitFactor = aspect => {
  if (!Number.isFinite(aspect) || aspect >= PORTRAIT_ASPECT_MAX) return 0;
  return clamp01((PORTRAIT_ASPECT_MAX - aspect) / (PORTRAIT_ASPECT_MAX - PORTRAIT_ASPECT_FULL));
};
const portraitFrame = (pose, time, aspect) => {
  const portrait = portraitFactor(aspect);
  if (portrait <= 0) return pose;
  const progress = clamp01(time / JOURNEY_REVEAL_SECONDS);
  // Portrait screens expose much more vertical FOV. Tilt down progressively so the campus
  // occupies the upper half instead of leaving a large sky slab, while keeping x/z path parity.
  const lookDown = lerp(0.65, 0.85, progress) * portrait;
  const fovTighten = lerp(1.2, 1.8, progress) * portrait;
  return {
    pos: { ...pose.pos },
    look: { ...pose.look, y: pose.look.y - lookDown },
    fov: pose.fov - fovTighten
  };
};

// The first frame is the picture of the loading screen: the same camera took it, in the World itself
// (scripts/loading-scene-view.mjs). From there it is a short walk up to Induck, no trip to distant scenery. The
// director blends back to the real gameplay camera (including collision correction) at the end. Whoever moves the
// first frame takes the pictures again: node apps/world/scripts/capture-loading-scene.mjs
const at = (x, y, z) => Object.freeze({ x: MAIN_GATE_SPAWN.x + x, y, z: MAIN_GATE_SPAWN.z + z });
const SHOT_A = Object.freeze({
  from: Object.freeze({ pos: at(-1.6, 2.8, -7.2), look: at(-.55, 2.45, 2.8), fov: 56 }),
  to: Object.freeze({ pos: at(-1.25, 3.25, -6.1), look: at(.1, 2.6, 3.2), fov: 59 })
});
const SHOT_B = Object.freeze({
  from: SHOT_A.to,
  to: Object.freeze({ pos: at(-.5, 2.8, -4.7), look: at(.5, 2.1, 4.6), fov: 62 })
});

export const MAIN_GATE_REVEAL_V01 = Object.freeze({
  id: "MAIN_GATE_REVEAL_V01",
  duration: JOURNEY_REVEAL_SECONDS,
  blendSeconds: 0.48,
  streamingLeadSeconds: 0.8,
  skippable: true,
  poseAt(time = 0, { aspect = null } = {}) {
    const t = Math.max(0, Math.min(JOURNEY_REVEAL_SECONDS, Number(time) || 0));
    let pose;
    if (t <= 1.1) {
      const q = smooth(t / 1.1);
      pose = {
        pos: mixPoint(SHOT_A.from.pos, SHOT_A.to.pos, q),
        look: mixPoint(SHOT_A.from.look, SHOT_A.to.look, q),
        fov: lerp(SHOT_A.from.fov, SHOT_A.to.fov, q)
      };
    } else {
      const q = smooth((t - 1.1) / (JOURNEY_REVEAL_SECONDS - 1.1));
      pose = {
        pos: mixPoint(SHOT_B.from.pos, SHOT_B.to.pos, q),
        look: mixPoint(SHOT_B.from.look, SHOT_B.to.look, q),
        fov: lerp(SHOT_B.from.fov, SHOT_B.to.fov, q)
      };
    }
    return portraitFrame(pose, t, aspect);
  }
});
