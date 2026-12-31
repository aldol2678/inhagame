// A separate 12 × 10 arena. Never read a campus pose, action id, claimed hit or
// client timestamp. The room supplies the current time and bounded input axes.
const SPEED = 4.8;
const LAUNCH_SPEED = 13;
const GRAVITY = 11;
const COOLDOWN_MS = 850;
const HIT_PROTECTION_MS = 650;
const TARGET = 5;
const clamp = (v, half) => Math.max(-half, Math.min(half, v));
const opponents = (a, b) => a !== b && !b.offlineUntil && (!a.team || a.team !== b.team);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function arrangeFight({ mode, players }) {
  players.forEach((p, index) => {
    if (mode === "team") {
      p.team = index % 2 ? "blue" : "red";
      p.x = index % 2 ? 4 : -4;
      const count = Math.ceil((players.length - index % 2) / 2);
      p.z = (Math.floor(index / 2) - (count - 1) / 2) * 2;
    } else {
      const angle = index * 2 * Math.PI / players.length;
      p.x = -4 * Math.cos(angle);
      p.z = 3.4 * Math.sin(angle);
    }
  });
}

export function throwSnowball({ players, shots, randomId }, player, now) {
  if (player.throwAt > now) return "다음 눈덩이를 뭉치고 있어요.";
  const target = players.filter(p => opponents(player, p)).sort((a, b) => distance(player, a) - distance(player, b))[0];
  if (!target) return "상대가 다시 접속할 때까지 기다려 주세요.";
  // Fixed aim at launch. Moving after the throw can evade the projectile.
  const flight = Math.max(distance(player, target) / LAUNCH_SPEED, 0.04);
  shots.push({
    id: randomId(), owner: player.sid, x: player.x, y: 0.9, z: player.z,
    vx: (target.x - player.x) / flight, vz: (target.z - player.z) / flight,
    vy: GRAVITY * flight / 2, expires: now + 1500
  });
  player.throwAt = now + COOLDOWN_MS;
}

function step({ players, shots, teamScores }, from, to) {
  const dt = (to - from) / 1000;
  for (const p of players) {
    if (!p.input) continue;
    const seconds = Math.max(0, Math.min(p.input.until, to) - from) / 1000;
    p.x = clamp(p.x + p.input.x * SPEED * seconds, 6);
    p.z = clamp(p.z + p.input.z * SPEED * seconds, 5);
    if (p.input.until <= to) p.input = null;
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const ball = shots[i];
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    ball.y += ball.vy * dt - GRAVITY * dt * dt / 2;
    ball.vy -= GRAVITY * dt;
    const shooter = players.find(p => p.sid === ball.owner);
    if (!shooter || ball.y <= 0 || Math.abs(ball.x) > 6.5 || Math.abs(ball.z) > 5.5 || to >= ball.expires) {
      shots.splice(i, 1);
      continue;
    }
    // A capsule with a 0.32 radius and 1.2 height, expanded by the ball radius.
    const vertical = Math.max(0, 0.32 - ball.y, ball.y - 0.88);
    const hit = players.find(p => opponents(shooter, p) && Math.hypot(distance(ball, p), vertical) <= 0.45);
    if (!hit) continue;
    shots.splice(i, 1);
    if (hit.hitUntil > to) continue;
    hit.hitUntil = to + HIT_PROTECTION_MS;
    shooter.score++;
    if (shooter.team) teamScores[shooter.team]++;
    if ((shooter.team ? teamScores[shooter.team] : shooter.score) >= TARGET) return true;
  }
  return false;
}

export function advanceFight(game, from, until) {
  // Substep collisions even if the Worker wakes late. No input lasts longer
  // than 400ms and an airborne ball cannot live longer than 1500ms.
  const end = Math.min(until, from + 1500);
  for (let t = from; t < end; t += 20) {
    if (step(game, t, Math.min(t + 20, end))) return true;
  }
  return false;
}

export function fightResult({ mode, players, teamScores: { red, blue } }) {
  if (mode === "team") {
    const loneTeam = players.every(p => p.team === players[0].team);
    const winner = loneTeam ? players[0].team : red === blue ? null : red > blue ? "red" : "blue";
    return (winner === "red" ? "빨강 팀 승리" : winner === "blue" ? "파랑 팀 승리" : "무승부") + " · " + red + " 대 " + blue;
  }
  const [first, second] = players.slice().sort((a, b) => b.score - a.score);
  return (first.score === second?.score ? "무승부" : first.name + " 승리") + " · " + first.score + "점";
}
