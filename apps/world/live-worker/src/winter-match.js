// A match lives only while its timer is active. Closing the Worker aborts it.
// The queue, reconnect grace, consent and clock are shared by all arena modes.
import { advanceFight, arrangeFight, fightResult, throwSnowball } from "./snowball-fight.js";
import { advanceRace, arrangeRace, raceResult } from "./sled-race.js";

const OPS = new Set(["join", "leave", "start", "move", "throw"]);
const FIGHT = { arrange: arrangeFight, advance: advanceFight, result: fightResult };
const RACE = { arrange: arrangeRace, advance: advanceRace, result: raceResult };
export const isMatchCommand = op => OPS.has(op);
export const MATCH_LIMITS = Object.freeze({
  players: 8, waiting: 90_000, countdown: 3000, playing: 60_000, result: 10_000, grace: 8000
});
const round = x => Math.round(x * 1000) / 1000;

export class WinterMatch {
  constructor({ now, randomId, broadcast, schedule, rehearsal }) {
    Object.assign(this, { now, randomId, broadcast, schedule, rehearsal });
    this.#reset();
  }

  #reset() {
    this.cancel?.();
    this.cancel = null;
    this.players = [];
    this.shots = [];
    this.phase = "idle";
    this.mode = null;
    this.teamScores = { red: 0, blue: 0 };
    this.result = "";
  }

  snapshot(now) {
    if (this.phase === "idle") return { t: "match", phase: "idle" };
    return {
      t: "match", mode: this.mode, phase: this.phase, now, until: this.until,
      result: this.result, teamScores: { ...this.teamScores },
      players: this.players.map(p => {
        const { sid, name, team, x, z, score, hitUntil, offlineUntil, throwAt } = p;
        const visible = { sid, name, team, x: round(x), z: round(z), score, hitUntil, offlineUntil, throwAt };
        if (this.mode === "sled") Object.assign(visible, {
          vx: round(p.vx), vz: round(p.vz), checkpoint: p.checkpoint, finishMs: p.finishMs, rank: p.rank
        });
        return visible;
      }),
      shots: this.shots.map(({ id, x, y, z }) => ({ id, x: round(x), y: round(y), z: round(z) }))
    };
  }

  #publish(now) {
    this.broadcast(this.snapshot(now));
    if (this.phase === "idle" || !this.schedule) return;
    // Waiting and results still display a countdown on the server clock.
    let next = Math.min(this.until, now + 1000);
    if (this.phase === "playing") next = Math.min(next, now + 100);
    if (this.phase === "countdown") next = Math.min(next, now + 250);
    for (const p of this.players) if (p.offlineUntil > now) next = Math.min(next, p.offlineUntil);
    // Repeated inputs must never push a scheduled physics step back.
    if (this.cancel && this.scheduledAt <= next) return;
    this.cancel?.();
    this.scheduledAt = next;
    this.cancel = this.schedule(() => {
      this.cancel = null;
      this.tick();
    }, Math.max(1, next - now));
  }

  #phase(phase, now) {
    this.phase = phase;
    this.at = now;
    if (phase === "playing") this.startedAt = now;
    this.until = now + MATCH_LIMITS[phase];
  }

  #finish(now) {
    this.#phase("result", now);
    this.result = this.rules.result(this);
    this.shots = [];
    for (const p of this.players) p.input = null;
  }

  #remove(player, now) {
    // Leaving after crossing the finish does not erase the recorded placing.
    if (player.finishMs != null) {
      player.left = true;
      player.offlineUntil = 0;
      return;
    }
    this.players = this.players.filter(p => p !== player);
    this.shots = this.shots.filter(b => b.owner !== player.sid);
    if (!this.players.length) return this.#reset();
    if (this.phase === "waiting") return this.rules.arrange(this);
    if (this.phase === "result") return;
    if (this.phase === "playing" && this.mode === "sled") {
      if (this.players.every(p => p.finishMs !== null)) this.#finish(now);
      return;
    }
    if (this.players.length < 2 || (this.mode === "team" && this.players.every(p => p.team === this.players[0].team))) {
      if (this.phase === "countdown") {
        this.#phase("waiting", now);
        this.rules.arrange(this);
      } else this.#finish(now);
    }
  }

  #advance(now) {
    if (this.phase === "idle") return;
    // A delayed timer or disconnect cannot finish an abandoned match.
    if (this.rehearsal && (now >= this.rehearsal.end ||
        (now >= this.rehearsal.cutoff && this.phase === "waiting"))) return this.#reset();
    if (this.phase === "countdown" && now >= this.until) this.#phase("playing", this.until);
    if (this.phase === "playing") {
      const won = this.rules.advance(this, this.at, Math.min(now, this.until));
      this.at = now;
      if (won || now >= this.until) this.#finish(now);
    }
    if (now >= this.until) return this.#reset();
    if (this.phase === "result") return;
    for (const p of this.players) if (p.offlineUntil && p.offlineUntil <= now) this.#remove(p, now);
  }

  tick() {
    if (this.phase === "idle") return;
    const now = this.now();
    this.#advance(now);
    this.#publish(now);
  }

  stop() {
    if (this.phase === "idle") return;
    this.#reset();
    this.#publish(this.now());
  }

  disconnect(sid, now) {
    const p = this.players.find(p => p.sid === sid);
    if (!p || this.phase === "result") return;
    this.#advance(now);
    if (this.phase === "idle") return this.#publish(now);
    if (p.finishMs != null || this.phase === "result") return;
    p.offlineUntil = now + MATCH_LIMITS.grace;
    if (this.mode === "sled") p.vx = p.vz = 0;
    p.input = null;
    this.shots = this.shots.filter(b => b.owner !== sid);
    this.#publish(now);
  }

  playing(sid) {
    return this.phase !== "result" && this.players.some(p => p.sid === sid && !p.offlineUntil && !p.left);
  }

  #join({ sid, userId, displayName }, mode, now) {
    if (mode !== "solo" && mode !== "team" && mode !== "sled") return "경기 방식을 골라 주세요.";
    if (this.mode && mode !== this.mode) return "현재 모집 중인 경기 방식을 선택해 주세요.";
    const existing = this.players.find(p => p.userId === userId);
    if (existing && this.phase !== "result") {
      if (!existing.offlineUntil) return "이미 이 계정으로 참가하고 있어요.";
      existing.sid = sid;
      existing.offlineUntil = 0;
      return;
    }
    if (this.phase === "idle") {
      this.mode = mode;
      this.rules = mode === "sled" ? RACE : FIGHT;
      this.#phase("waiting", now);
    }
    if (this.phase !== "waiting") return "경기가 끝나면 다음 경기에 참여할 수 있어요.";
    if (this.players.length >= MATCH_LIMITS.players) return "경기장이 가득 찼어요.";
    this.players.push({ sid, userId, name: displayName, team: null, score: 0, hitUntil: 0, throwAt: 0, offlineUntil: 0 });
    this.rules.arrange(this);
  }

  command(member, { op, mode, x, z }, now) {
    const before = this.phase;
    this.#advance(now);
    if (this.phase !== before) this.#publish(now);
    if (this.rehearsal && (now >= this.rehearsal.end ||
        (now >= this.rehearsal.cutoff && (op === "join" || op === "start")))) {
      return "겨울 놀이터 신규 참여가 마감됐어요.";
    }
    const p = this.players.find(p => p.sid === member.sid);
    if (op === "leave") {
      if (!p) return;
      this.#remove(p, now);
    } else if (op === "join") {
      const reason = this.#join(member, mode, now);
      if (reason) return reason;
    } else if (!p || p.offlineUntil) {
      return "참가 동의 후 조작할 수 있어요.";
    } else if (op === "start") {
      if (this.phase !== "waiting" || this.players.length < 2 || this.players.some(p => p.offlineUntil)) {
        return "두 명 이상 모이고 모두 접속하면 시작할 수 있어요.";
      }
      this.#phase("countdown", now);
    } else if (this.phase !== "playing") {
      return "경기가 진행 중일 때만 조작할 수 있어요.";
    } else if (op === "move") {
      if (p.finishMs != null) return;
      if (![x, z].every(v => Number.isFinite(v) && Math.abs(v) <= 1)) return "이동 방향을 다시 입력해 주세요.";
      const length = Math.max(1, Math.hypot(x, z));
      p.input = { x: x / length, z: z / length, until: now + 400 };
      return; // batched on the next tick
    } else if (op === "throw") {
      if (this.mode === "sled") return "눈싸움 경기에서만 던질 수 있어요.";
      const reason = throwSnowball(this, p, now);
      if (reason) return reason;
    }
    this.#publish(now);
  }
}
