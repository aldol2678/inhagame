// Compares pose send rates with the real PosePublisher and SnapshotInterpolator.
//   node live-worker/tools/pose-rate-report.mjs
// One player moves half of the time (walk, run, ride, with turns and stops) for 20 minutes at 60 fps;
// the other side receives it over a jittery link (40–120 ms) and draws it at 60 fps.
// "off" = distance between the drawn avatar and where the player was at the drawn moment, in metres.

import { PosePublisher } from "../../src/network/pose-publisher.js";
import { SnapshotInterpolator } from "../../src/network/interpolation.js";
import { classifyAnim, encodePose } from "../../src/network/protocol.js";
import { METERS_PER_WORLD_UNIT } from "../../src/world-scale.js";

const FRAME = 1000 / 60;
const MINUTES = 20;
const SPEEDS = [7, 7, 12, 18]; // world units per second: walk, walk, run, ride

function random(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function truth() {
  const rand = random(7), frames = [];
  let x = 0, z = 0, heading = 0, speed = 0, turn = 0, until = 0, moving = false;
  for (let t = 0; t < MINUTES * 60_000; t += FRAME) {
    if (t >= until) {
      moving = !moving;
      until = t + 2000 + rand() * 6000;
      speed = moving ? SPEEDS[Math.floor(rand() * SPEEDS.length)] : 0;
      if (moving) heading += (rand() - 0.5) * 240;
    }
    if (moving && rand() < 0.01) turn = (rand() - 0.5) * 160; // degrees per second
    if (moving) heading += turn * FRAME / 1000;
    const rad = heading * Math.PI / 180, vx = Math.sin(rad) * speed, vz = Math.cos(rad) * speed;
    x += vx * FRAME / 1000; z += vz * FRAME / 1000;
    frames.push({ t, x, y: 0, z, yaw: heading, vx, vz, anim: classifyAnim({ moving, sprint: speed > 7 }) });
  }
  return frames;
}

function run(frames, minIntervalMs, delayMs) {
  const rand = random(11), publisher = new PosePublisher({ minIntervalMs }), view = new SnapshotInterpolator({ delayMs });
  const wire = [], errors = [];
  let sent = 0, lastArrival = 0, extrapolated = 0;
  frames.forEach((frame, index) => {
    if (publisher.evaluate(frame.t, frame)) {
      publisher.markSent(frame.t, frame);
      lastArrival = Math.max(lastArrival, frame.t + 40 + rand() * 80); // TCP keeps order
      wire.push({ at: lastArrival, pose: encodePose(sent++, frame) });
    }
    while (wire.length && wire[0].at <= frame.t) { const { at, pose } = wire.shift(); view.push(pose, at); }
    const drawn = view.sample(frame.t);
    const real = frames[index - Math.round((delayMs + 80) / FRAME)];
    if (!drawn || !real) return;
    if (drawn.mode !== "interpolate" && real.vx + real.vz !== 0) extrapolated += 1;
    if (real.vx || real.vz) errors.push(Math.hypot(drawn.x - real.x, drawn.z - real.z) * METERS_PER_WORLD_UNIT);
  });
  errors.sort((a, b) => a - b);
  const at = (q) => errors[Math.floor(errors.length * q)].toFixed(2);
  const perHour = sent * 60 / MINUTES;
  return { "max Hz": 1000 / minIntervalMs, "draw delay ms": delayMs, "msgs/player-hour": perHour,
    "requests/player-hour (÷20)": Math.round(perHour / 20), "player-hours per 1M requests": Math.round(1e6 / (perHour / 20)),
    "off p50 m": at(0.5), "off p95 m": at(0.95), "guessing %": (100 * extrapolated / errors.length).toFixed(1) };
}

const frames = truth();
console.table([[250, 200], [250, 350], [333, 200], [333, 450], [500, 200], [500, 600], [1000, 1150]].map(([interval, delay]) => run(frames, interval, delay)));
