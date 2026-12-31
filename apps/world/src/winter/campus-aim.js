import { cameraObstaclesNear } from '../world-collision.js';
import { roadviewGroundHeight } from '../roadview-layout.js';
import { PLAYER_ORIGIN_Y } from '../player-dimensions.js';
import { aimDirection, firstCover } from './campus-ballistics.js';

// Resolve depth only on the sight line. No steering towards a target, lead,
// or target identity on the wire. The room sweeps from the hand independently.
export function cameraAim(orbit, pose, remotes) {
  const { camera, canvas } = orbit;
  const eye = camera.getPosition();
  const from = { x: eye.x, y: eye.y, z: -eye.z };
  const ray = camera.camera.screenToWorld(canvas.clientWidth * .5, canvas.clientHeight * .38, 1);
  const dx = ray.x - from.x, dy = ray.y - from.y, dz = -ray.z - from.z;
  const point = t => ({ x: from.x + dx*t, y: from.y + dy*t, z: from.z + dz*t });
  const length = Math.hypot(dx, dy, dz);
  const reach = (12 + Math.hypot(pose.x - from.x, pose.z - from.z)) / length;
  let depth = reach;
  const candidates = cameraObstaclesNear(from, reach * length);
  const limit = firstCover(from, point(reach), candidates, roadviewGroundHeight, 0);
  if (limit < 1) depth = reach * limit;
  for (const { pose: body } of remotes) {
    if (!body) continue;
    const t = ((body.x-from.x)*dx + (body.z-from.z)*dz) / (dx*dx + dz*dz);
    if (!(t > 0 && t < depth)) continue;
    const hit = point(t), height = hit.y - body.y + PLAYER_ORIGIN_Y;
    if (height >= 0 && height <= .9 && Math.hypot(body.x-hit.x, body.z-hit.z) < .24) depth = t;
  }
  return aimDirection(pose, point(depth));
}
