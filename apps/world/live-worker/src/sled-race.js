// Simulation in the race scene only. The server owns position, velocity, gate
// order and the course clock. Campus poses and timestamps never enter it.
import { COURSE, onIce } from "../../src/winter/course.js";

export function arrangeRace({ players }) {
  // The sleds are 1.03 units wide. Both two-player lanes require steering
  // through the first gate, while a full grid still fits inside the banks.
  const center = players.length === 2 ? 0 : (players.length - 1) / 2;
  players.forEach((p, i) => Object.assign(p, {
    x: (i - center) * 1.22, z: 0,
    vx: 0, vz: 0, checkpoint: 0, finishMs: null, rank: null
  }));
}

// Integrate constant drive and linear drag. Ice resists both forward and
// lateral motion less, so a released stick lets the sled slide sideways.
function velocity(v, drive, drag, dt) {
  const terminal = drive / drag;
  return terminal + (v - terminal) * Math.exp(-drag * dt);
}

function step(p, from, to, start) {
  const dt = (to - from) / 1000;
  const ice = onIce(p.z);
  const { x = 0, z = 0 } = p.input ?? {};
  const vx = velocity(p.vx, x * (ice ? 11 : 24), ice ? 1.2 : 4.6, dt);
  const vz = velocity(p.vz, 4 + z * (z < 0 ? 19 : 5.5), ice ? 0.18 : 0.65, dt);
  const prevX = p.x, prevZ = p.z;
  p.vx = Math.max(-7, Math.min(7, vx));
  p.vz = Math.max(0, Math.min(11, vz));
  p.x += p.vx * dt;
  if (Math.abs(p.x) > COURSE.halfWidth) {
    p.x = Math.sign(p.x) * COURSE.halfWidth;
    p.vx = 0;
  }
  const gate = COURSE.gates[p.checkpoint];
  if (gate && p.z >= gate.z - 0.04 && Math.abs(p.x - gate.x) > COURSE.gateRadius) {
    p.vz = 0;
    return;
  }
  p.z += p.vz * dt;
  if (gate && p.z >= gate.z) {
    const crossingX = prevX + (p.x - prevX) * (gate.z - prevZ) / (p.z - prevZ);
    if (Math.abs(crossingX - gate.x) > COURSE.gateRadius) {
      p.z = gate.z - 0.04;
      p.vz = 0;
      return;
    }
    p.checkpoint++;
  }
  if (p.z >= COURSE.finish && p.checkpoint === COURSE.gates.length) {
    const fraction = (COURSE.finish - prevZ) / (p.z - prevZ);
    p.finishMs = Math.round(from - start + fraction * (to - from));
    p.z = COURSE.finish;
    p.vx = p.vz = 0;
    p.input = null;
  }
}

export function advanceRace(game, from, until) {
  // Simulate everyone through each substep before comparing finish times. A
  // tie at millisecond resolution gives both the same rank, independent of join order.
  for (let t = from; t < Math.min(until, game.until); t += 20) {
    const end = Math.min(t + 20, until, game.until);
    let crossed = false;
    for (const p of game.players) {
      if (p.finishMs !== null || p.offlineUntil) continue;
      if (p.input && p.input.until < end) {
        if (p.input.until > t) step(p, t, p.input.until, game.startedAt);
        if (p.finishMs === null) {
          const remaining = Math.max(t, p.input.until);
          p.input = null;
          step(p, remaining, end, game.startedAt);
        }
      } else step(p, t, end, game.startedAt);
      if (p.finishMs !== null) crossed = true;
    }
    if (!crossed) continue;
    const finished = game.players.filter(p => p.finishMs !== null);
    for (const p of finished) {
      p.rank = 1 + finished.filter(other => other.finishMs < p.finishMs).length;
      game.until = Math.min(game.until, game.startedAt + p.finishMs + 12_000);
    }
    if (finished.length === game.players.length) return true;
  }
  return false;
}

export function raceResult({ players }) {
  const first = players.filter(p => p.rank === 1);
  if (!first.length) return "완주자 없이 경주 종료";
  const title = first.length > 1 ? "공동 1위 " : "1위 ";
  return title + first.map(p => p.name).join(", ") + " · " + (first[0].finishMs / 1000).toFixed(3) + "초";
}
