import { HUMAN_HEIGHT, PLAYER_ORIGIN_Y, WALK_SHAPE } from '../player-dimensions.js';
import { cameraObstaclesNear, canOccupy, moveAroundObstacles } from '../world-collision.js';
import { insideCanal, overPondWater } from '../landmark-detail-layout.js';
import { studentCampusGroundHeight } from '../student-center-runtime.js';
import { groundLift } from '../roadview-layout.js';

// A circle enclosing both runner tips even while turning. It also encloses a standing walker.
export const SLED_SHAPE = Object.freeze({
  radius: .62, footOffset: PLAYER_ORIGIN_Y, headOffset: HUMAN_HEIGHT + .18 - PLAYER_ORIGIN_Y
});
const DEG = 180 / Math.PI;
const SPEED_LIMIT = 13;
const MAX_GRADE = .32;
const SAMPLE = .38;
const DRAG = .68;
const GRAVITY = 28;
const BRAKE = 23;

function dry(x, z) {
  return !overPondWater(x, z) && !insideCanal(x, z) && studentCampusGroundHeight(x, z) === null;
}

function fits(p, shape, space, obstacles) {
  const { minX, maxX, minZ, maxZ } = space.bounds;
  return p.x >= minX + shape.radius && p.x <= maxX - shape.radius &&
    p.z >= minZ + shape.radius && p.z <= maxZ - shape.radius &&
    dry(p.x, p.z) && canOccupy(p, shape, obstacles);
}

export function canLeaveSled(p, space) {
  return Math.abs(p.y - PLAYER_ORIGIN_Y - space.groundHeight(p.x, p.z)) < .04 &&
    fits(p, WALK_SHAPE, space, space.obstacles);
}

export function canBoardSled(p, space) {
  if (!canLeaveSled(p, space) || !fits(p, SLED_SHAPE, space, space.obstacles)) return false;
  // Check the support around the pivot too: a person can stand on the very lip of a bank.
  for (let i = 0; i < 8; i++) {
    const x = p.x + Math.sin(i * Math.PI / 4) * .5, z = p.z + Math.cos(i * Math.PI / 4) * .5;
    const rise = space.groundHeight(x, z) - (p.y - PLAYER_ORIGIN_Y);
    if (!dry(x, z) || !Number.isFinite(rise) || Math.abs(rise) > .5 * MAX_GRADE) return false;
  }
  return true;
}

function grade(p, x, z, height) {
  const ax = p.x - x * SAMPLE, az = p.z - z * SAMPLE;
  const bx = p.x + x * SAMPLE, bz = p.z + z * SAMPLE;
  const h = p.y - PLAYER_ORIGIN_Y + groundLift(p.x, p.z);
  const back = (h - height(ax, az) - groundLift(ax, az)) / SAMPLE;
  const front = (height(bx, bz) + groundLift(bx, bz) - h) / SAMPLE;
  // A stair lip or unsupported edge cannot supply kinetic energy.
  if (!(Math.abs(back) <= MAX_GRADE && Math.abs(front) <= MAX_GRADE) || Math.abs(back - front) > .14) return 0;
  return (front + back) / 2;
}

// Use the same frame, terrain and sweeps as the walking controller. No separate simulation clock.
// x/z are camera-relative inputs already rotated into the shared campus frame.
export function stepSled(state, position, { x, z, brake, boost }, dt, space) {
  let p = position, { speed, yaw } = state;
  const elapsed = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, .1));
  const count = Math.ceil(elapsed * 60), step = count ? elapsed / count : 0;
  const push = Math.min(1, Math.hypot(x, z)), target = Math.atan2(x, z) * DEG;
  const candidates = cameraObstaclesNear(p, elapsed * SPEED_LIMIT + SLED_SHAPE.radius, space.obstacles);
  for (let i = 0; i < count; i++) {
    const error = ((target - yaw + 540) % 360) - 180;
    if (push > .04) {
      const turn = step * (280 - speed * 12);
      yaw = speed < .2 ? target : yaw + Math.max(-turn, Math.min(turn, error));
      yaw = ((yaw + 540) % 360) - 180;
    }
    const dx = Math.sin(yaw / DEG), dz = Math.cos(yaw / DEG);
    const slope = grade(p, dx, dz, space.groundHeight);
    const pull = -GRAVITY * slope / (1 + slope * slope);
    const aligned = Math.max(0, x * dx + z * dz);
    // Pushing has a cadence limit; coasting downhill can exceed it. Never force speed down to that limit.
    const kick = brake ? 0 : Math.min(10 * aligned, Math.max(0, (boost ? 8 : 5.5) - speed) * 5);
    const drag = DRAG + .015 * speed * speed + (brake ? BRAKE : 0);
    speed = Math.min(SPEED_LIMIT, Math.max(0, speed + (pull + kick - drag) * step));
    if (!speed) continue;

    const distance = speed * step;
    const moved = moveAroundObstacles(p, dx * distance, dz * distance, candidates, SLED_SHAPE);
    const next = space.constrain(p, moved);
    const sx = next.x - p.x, sz = next.z - p.z, length = Math.hypot(sx, sz);
    const q = { x: next.x, z: next.z, y: PLAYER_ORIGIN_Y + space.groundHeight(next.x, next.z) };
    // Validate the new height against walls too. The horizontal sweep is at the start height.
    if (length < 1e-6 || !(Math.abs(q.y - p.y) <= MAX_GRADE * length + .005) ||
        !fits(q, SLED_SHAPE, space, candidates) || !dry(q.x + dx * .35, q.z + dz * .35)) {
      speed = 0;
      break;
    }
    p = q;
    if (length < distance - 1e-6) {
      // Keep only the slide accepted by the sweep; no stored acceleration against a facade.
      speed = length / step;
      yaw = Math.atan2(sx, sz) * DEG;
    }
  }
  return { position: p, motion: { speed, yaw, vx: speed * Math.sin(yaw / DEG), vz: speed * Math.cos(yaw / DEG) } };
}
