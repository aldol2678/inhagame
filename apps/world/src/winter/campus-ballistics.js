// Campus-local units and milliseconds. The room selects the hand from the
// last accepted pose. Clients only request a direction, never a start or hit.
import { solidSweepFraction } from "../main-gate-camera-collision.js";
import { HUMAN_HEIGHT, PLAYER_ORIGIN_Y } from "../player-dimensions.js";

export const THROW_SPEED = 14;
export const GRAVITY = 10;
export const FLIGHT_MS = 2000;
export const COOLDOWN_MS = 850;
export const BALL_RADIUS = .1;

export function handPosition({ x, y, z, yaw }) {
  const angle = yaw * Math.PI / 180;
  const forward = .17 * Math.sin(angle), side = .17 * Math.cos(angle);
  return { x: x + forward - side, y: y - PLAYER_ORIGIN_Y + .62, z: z + side + forward };
}

// Low arc through the point under the reticle. No search for players. Beyond
// ballistic range use the limiting elevation for that distance.
export function aimDirection(pose, target) {
  const hand = handPosition(pose);
  const x = target.x - hand.x, y = target.y - hand.y, z = target.z - hand.z;
  const range = Math.hypot(x, z);
  if (range < 1e-6) return { x: 0, y: y < 0 ? -1 : 1, z: 0 };
  const v2 = THROW_SPEED ** 2;
  const d = v2 ** 2 - GRAVITY * (GRAVITY * range ** 2 + 2 * y * v2);
  const rise = (v2 - Math.sqrt(Math.max(0, d))) / GRAVITY;
  const length = Math.hypot(range, rise);
  return { x: x / length, y: rise / length, z: z / length };
}

export function snowPosition({ origin, velocity }, elapsedMs) {
  const t = elapsedMs / 1000;
  return {
    x: origin.x + velocity.x * t,
    y: origin.y + velocity.y * t - .5 * GRAVITY * t ** 2,
    z: origin.z + velocity.z * t
  };
}

export function between(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

// The first contact fraction along a short segment. Always sweep solid
// outlines, including thin fences, even if the two endpoints are both clear.
export function firstCover(from, to, candidates, groundHeight, radius = BALL_RADIUS) {
  const a = [from.x, from.y, from.z], b = [to.x, to.y, to.z];
  let first = Infinity;
  for (const body of candidates) first = Math.min(first, solidSweepFraction(a, b, body, radius));
  const under = ({ x, y, z }) => y - radius <= groundHeight(x, z);
  if (under(from)) return 0;
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .15) || 1;
  for (let i = 1; i <= steps; i++) {
    let lo = (i - 1) / steps, hi = i / steps;
    if (lo >= first) break;
    if (!under(between(from, to, hi))) continue;
    for (let j = 0; j < 7; j++) {
      const mid = (lo + hi) / 2;
      if (under(between(from, to, mid))) hi = mid;
      else lo = mid;
    }
    return Math.min(first, hi);
  }
  return first;
}

// Segment vs a vertical cylinder expanded by the snow radius. A moving
// person can cross the arc or miss it. Ties always go to cover.
export function bodyFraction(from, to, pose) {
  const sled = pose.mount === "sled";
  const r = (sled ? .29 : .24) + BALL_RADIUS;
  const bottom = pose.y - PLAYER_ORIGIN_Y - BALL_RADIUS;
  const top = pose.y - PLAYER_ORIGIN_Y + (sled ? 1 : HUMAN_HEIGHT) + BALL_RADIUS;
  const x = from.x - pose.x, z = from.z - pose.z;
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const a = dx * dx + dz * dz, b = x * dx + z * dz, c = x * x + z * z - r * r;
  let enter = 0, leave = 1;
  if (a > 1e-12) {
    const d = b * b - a * c;
    if (d < 0) return Infinity;
    enter = Math.max(enter, (-b - Math.sqrt(d)) / a);
    leave = Math.min(leave, (-b + Math.sqrt(d)) / a);
  } else if (c > 0) return Infinity;
  if (Math.abs(dy) > 1e-9) {
    const start = (bottom - from.y) / dy, end = (top - from.y) / dy;
    enter = Math.max(enter, Math.min(start, end));
    leave = Math.min(leave, Math.max(start, end));
  } else if (from.y < bottom || from.y > top) return Infinity;
  return enter <= leave ? enter : Infinity;
}
