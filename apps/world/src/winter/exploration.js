import { PLAYER_ORIGIN_Y } from '../player-dimensions.js';

// Client guide and room use the same 3D reach. The room supplies its own
// last accepted pose and live crystal, never fields from the pickup request.
export const REACH = 1.65;
export const distanceTo = (p, c) => p
  ? Math.hypot(p.x - c.x, p.y - PLAYER_ORIGIN_Y - c.y, p.z - c.z) : Infinity;

// Movement and network poses use campus-local +Z for forward. The renderer
// mirrors that axis, so project against the controller yaw in local space.
export function bearing(p, c, yaw = 0) {
  if (!p) return '❄';
  const angle = Math.atan2(c.x - p.x, c.z - p.z) + yaw;
  const sector = Math.round(angle * 4 / Math.PI);
  return '↑↗→↘↓↙←↖'[((sector % 8) + 8) % 8];
}
