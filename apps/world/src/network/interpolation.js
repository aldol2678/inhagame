// Snapshot interpolation for one remote player. Pure and clock-driven: the renderer samples it
// at any frame rate and gets the same answer for the same time.

import { Anim, Mount, normalizeYaw } from "./protocol.js";

// Regular public campus poses are at least 500 ms apart. Keep a small jitter
// buffer, then cover the remaining interval at ordinary lawn speeds.
export const SLED_DELAY_MS = 60;
export const SLED_MAX_AHEAD_MS = 440;
export const SLED_MAX_TRAVEL = 1.8;
export const SLED_SAMPLE_MAX_SPEED = 13.01;

function sledHorizon({ vx, vz }) {
  const speed = Math.hypot(vx, vz);
  // PosePublisher considers <= 0.5 stopped and may send no further pose.
  // Ignore impossible velocities above the controller's 13 plus wire rounding.
  if (speed <= .5 || speed > SLED_SAMPLE_MAX_SPEED) return 0;
  return Math.min(SLED_MAX_AHEAD_MS, SLED_MAX_TRAVEL * 1000 / speed);
}

export const INTERPOLATION_DEFAULTS = Object.freeze({
  // Render this far behind the newest snapshot (Notion target 150–250 ms).
  delayMs: 200,
  // A jump larger than this between consecutive snapshots snaps instead of sliding.
  // Normal 4 Hz steps top out near 4.5 m (18 m/s mounted flight).
  snapDistanceM: 10,
  // Past the newest snapshot, dead-reckon on its velocity for at most this long, then hold.
  maxExtrapolationMs: 250,
  maxSnapshots: 16
});

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Shortest-arc interpolation in degrees: 170 → -170 passes through 180, not 0.
export function lerpYaw(a, b, t) {
  return normalizeYaw(a + normalizeYaw(b - a) * t);
}

export class SnapshotInterpolator {
  constructor(config = {}) {
    this.config = { ...INTERPOLATION_DEFAULTS, ...config };
    this.sledMaxMs = config.maxExtrapolationMs ?? SLED_MAX_AHEAD_MS;
    this.buffer = [];
    this.snaps = 0;
  }

  get latest() {
    return this.buffer.at(-1) ?? null;
  }

  // `snapshot` is a validated pose; `atMs` is local receive time.
  push(snapshot, atMs) {
    const entry = { t: atMs, x: snapshot.x, y: snapshot.y, z: snapshot.z, yaw: snapshot.yaw,
      vx: snapshot.vx ?? 0, vz: snapshot.vz ?? 0, anim: snapshot.anim, mount: snapshot.mount ?? null };
    const last = this.latest;
    if (last && Math.hypot(entry.x - last.x, entry.y - last.y, entry.z - last.z) > this.config.snapDistanceM) {
      this.#snapTo(entry);
      return "snap";
    }
    // Receive times are monotonic per player; equal times keep arrival order.
    if (last && entry.t < last.t) entry.t = last.t;
    // Don't blend on-foot poses across a board or dismount, or replay a
    // ride when the longer walking buffer resumes. Keep the v1 timeline
    // intact for direct FLY-to-FLY switches between different vehicles.
    if (entry.mount === Mount.SLED) {
      const horizon = sledHorizon(entry);
      entry.horizonMs = Math.min(this.sledMaxMs, horizon);
      if (last?.anim !== Anim.FLY || !horizon) this.buffer.length = 0;
    } else if (last?.mount === Mount.SLED && entry.anim !== Anim.FLY) {
      this.buffer.length = 0;
      // Idle may include the last frame's displacement at the moment of dismount.
      if (entry.anim === Anim.IDLE) entry.horizonMs = 0;
    }
    this.buffer.push(entry);
    if (this.buffer.length > this.config.maxSnapshots) this.buffer.shift();
    return "buffered";
  }

  // Explicit teleport, respawn or place-zone entry: no sliding from the old spot.
  teleport(snapshot, atMs) {
    this.#snapTo({ t: atMs, x: snapshot.x, y: snapshot.y, z: snapshot.z, yaw: snapshot.yaw,
      vx: 0, vz: 0, anim: snapshot.anim ?? this.latest?.anim,
      mount: snapshot.anim ? snapshot.mount ?? null : this.latest?.mount ?? null });
  }

  #snapTo(entry) {
    if (entry.mount === Mount.SLED) entry.horizonMs = 0;
    this.buffer = [entry];
    this.snaps += 1;
  }

  #renderAt(nowMs) {
    const { delayMs } = this.config;
    return nowMs - (this.latest?.mount === Mount.SLED ? Math.min(delayMs, SLED_DELAY_MS) : delayMs);
  }

  sample(nowMs) {
    const { buffer, config } = this;
    if (!buffer.length) return null;
    const renderAt = this.#renderAt(nowMs);
    const first = buffer[0];
    if (renderAt <= first.t) return this.#state(first, 0, "hold");

    for (let i = buffer.length - 1; i > 0; i -= 1) {
      const a = buffer[i - 1];
      const b = buffer[i];
      if (renderAt >= a.t && renderAt <= b.t) {
        const t = b.t === a.t ? 1 : (renderAt - a.t) / (b.t - a.t);
        return {
          x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
          yaw: lerpYaw(a.yaw, b.yaw, t),
          // anim and mount always come from the same snapshot, so they never disagree.
          anim: t < 0.5 ? a.anim : b.anim,
          mount: t < 0.5 ? a.mount : b.mount,
          mode: "interpolate"
        };
      }
    }

    const last = this.latest;
    const aheadMs = Math.min(renderAt - last.t, last.horizonMs ?? config.maxExtrapolationMs);
    return this.#state(last, aheadMs, aheadMs < renderAt - last.t ? "hold" : "extrapolate");
  }

  #state(entry, aheadMs, mode) {
    const s = aheadMs / 1000;
    return { x: entry.x + entry.vx * s, y: entry.y, z: entry.z + entry.vz * s, yaw: entry.yaw, anim: entry.anim, mount: entry.mount ?? null, mode };
  }

  // Drop snapshots the render cursor has fully passed, keeping one anchor behind it.
  prune(nowMs) {
    const renderAt = this.#renderAt(nowMs);
    while (this.buffer.length > 2 && this.buffer[1].t <= renderAt) this.buffer.shift();
  }
}
