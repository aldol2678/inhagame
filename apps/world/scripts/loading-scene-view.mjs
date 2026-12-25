// Where things of the World stand in the loading picture: one camera, the first of the main gate opening.
//
// The picture, Induck's way over the crossing and the name on each building all come from here, so none of it is
// placed by eye. scripts/capture-loading-scene.mjs takes the pictures; tests/loading-gate-scene.test.mjs holds
// the style sheet to these numbers.
import { MAIN_GATE_REVEAL_V01 } from '../src/cinematic/main-gate-reveal.js';
import { MAIN_GATE_SPAWN } from '../src/campus-spawn.js';
import { HUMAN_HEIGHT } from '../src/player-dimensions.js';

/** Wide for everything but an upright phone. `width` and `height` are the pixels of the file. */
export const LOADING_PICTURES = Object.freeze({
  wide: Object.freeze({ file: 'loading-gate-wide.webp', width: 1600, height: 900 }),
  tall: Object.freeze({ file: 'loading-gate-tall.webp', width: 780, height: 1688 })
});
export const LOADING_WALK = Object.freeze({ file: 'loading-induck-walk.webp', frames: 6, width: 176, height: 224 });

/** Over the crossing in front of the gate (gate-plan.js), from the paved island to the place where the game begins. */
const PAVEMENT = Object.freeze({ x: -7.2, z: -94.7 });
export const wayPoint = part => ({
  x: PAVEMENT.x + (MAIN_GATE_SPAWN.x - PAVEMENT.x) * part, y: 0,
  z: PAVEMENT.z + (MAIN_GATE_SPAWN.z - PAVEMENT.z) * part
});

/** The eye of a camera: gameplay coordinates in, parts of the picture (0 to 1, from the top left) out. */
export function lens({ pos, look, fov }, aspect) {
  const length = Math.hypot(look.x - pos.x, look.y - pos.y, look.z - pos.z);
  const a = { x: (look.x - pos.x) / length, y: (look.y - pos.y) / length, z: (look.z - pos.z) / length };
  const flat = Math.hypot(a.x, a.z), reach = Math.tan(fov * Math.PI / 360);
  return point => {
    const x = point.x - pos.x, y = point.y - pos.y, z = point.z - pos.z, far = x * a.x + y * a.y + z * a.z;
    const right = (x * a.z - z * a.x) / flat, up = y * flat - (x * a.x + z * a.z) * a.y / flat;
    return { x: .5 + right / far / reach / aspect / 2, y: .5 - up / far / reach / 2, far };
  };
}

/** The camera behind a picture. */
export function pictureView(name) {
  const { width, height } = LOADING_PICTURES[name], aspect = width / height, pose = MAIN_GATE_REVEAL_V01.poseAt(0, { aspect });
  return { pose, aspect, project: lens(pose, aspect) };
}

/** How tall Induck stands at a point of the way, as a part of the picture's height. */
export function heightAt(project, point) {
  return project(point).y - project({ ...point, y: point.y + HUMAN_HEIGHT }).y;
}
