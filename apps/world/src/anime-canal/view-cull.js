// Which instanced objects the camera can see, and how much detail each deserves.
// Plain numbers in, plain index lists out.

const LEVEL = () => 0;

/** Reads the camera once per frame. `aspect` is width / height; `raise(x, z)` is how much higher the ground is drawn there. */
export function viewOf(camera, aspect, raise = LEVEL) {
  const lens = camera.camera, half = Math.tan(lens.fov * Math.PI / 360);
  const horizontal = lens.horizontalFov === true;
  return {
    eye: camera.getPosition(), forward: camera.forward, right: camera.right, up: camera.up,
    tanX: horizontal ? half : half * aspect, tanY: horizontal ? half / aspect : half, raise
  };
}

const TURN = 5 * Math.PI / 180, STEP = 1.5;
const copy = ({ x, y, z }) => ({ x, y, z }), dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

/**
 * Looks a little further than the edge of the picture, so the lists of visible
 * things hold until the camera has turned or moved by that much.
 */
export function createSight() {
  let last = null;
  return {
    /** The widened view when it is time to look again, otherwise null. */
    look(view) {
      const { eye, forward, up, tanX, tanY } = view;
      if (last && Math.hypot(eye.x - last.eye.x, eye.y - last.eye.y, eye.z - last.eye.z) < STEP && dot(forward, last.forward) > Math.cos(TURN) && dot(up, last.up) > Math.cos(TURN)
        && tanX === last.tanX && tanY === last.tanY) return null;
      last = { eye: copy(eye), forward: copy(forward), up: copy(up), tanX, tanY };
      return { ...view, tanX: Math.tan(Math.atan(tanX) + TURN), tanY: Math.tan(Math.atan(tanY) + TURN), spare: STEP };
    },
    forget() { last = null; }
  };
}

/**
 * Sorts what is in sight into lists by distance, each from front to back: up to
 * limits[0], up to limits[1], ..., beyond the last. Things smaller than `least`
 * times their distance are left out.
 * @param {{x:number,y:number,z:number,radius:number}[]} spheres render-space bounds
 * @returns {number[][]} indices, one list more than there are limits
 */
export function pickLevels(spheres, { eye, forward, right, up, tanX, tanY, raise = LEVEL, spare = 0 }, limits = [], least = 0) {
  const lists = [...limits, Infinity].map(() => []), away = new Float32Array(spheres.length), sideX = Math.hypot(1, tanX), sideY = Math.hypot(1, tanY);
  for (let i = 0; i < spheres.length; i++) {
    const { x, y, z, radius } = spheres[i], reach = radius + spare;
    const dx = x - eye.x, dy = y + raise(x, -z) - eye.y, dz = z - eye.z, depth = dx * forward.x + dy * forward.y + dz * forward.z;
    if (depth < -reach) continue;
    if (Math.abs(dx * right.x + dy * right.y + dz * right.z) > depth * tanX + reach * sideX) continue;
    if (Math.abs(dx * up.x + dy * up.y + dz * up.z) > depth * tanY + reach * sideY) continue;
    away[i] = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (radius < away[i] * least) continue;
    let level = 0;
    while (level < limits.length && away[i] > limits[level]) level++;
    lists[level].push(i);
  }
  for (const list of lists) list.sort((a, b) => away[a] - away[b]);
  return lists;
}
