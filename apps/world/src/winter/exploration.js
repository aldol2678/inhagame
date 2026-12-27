import { PLAYER_ORIGIN_Y } from '../player-dimensions.js';

// Client guide and room use the same 3D reach. The room supplies its own
// last accepted pose and live crystal, never fields from the pickup request.
export const REACH = 1.65;
export const distanceTo = (p, c) => p
  ? Math.hypot(p.x - c.x, p.y - PLAYER_ORIGIN_Y - c.y, p.z - c.z) : Infinity;

export function bearing(p, c, forward) {
  if (!forward || !p) return '❄';
  const x = c.x - p.x, z = c.z - p.z;
  const angle = Math.atan2(-forward.z * x + forward.x * z, forward.x * x + forward.z * z);
  return '↑↗→↘↓↙←↖'[(Math.round(angle * 4 / Math.PI) + 8) % 8];
}
