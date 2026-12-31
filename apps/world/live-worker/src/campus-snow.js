// Ephemeral winter play. No marks, rewards, participant list or storage writes.
// Positions are the same visual claims as ordinary walking. A pose can never
// confer anything more than a snow puff on a consenting, visible avatar.
import { station4Plan, stationSolids } from "../../src/anime-canal/station-plan.js";
import { addedSolids, keptSolids, raisedWalk } from "../../src/anime-canal/solids.js";
import { OBSTACLES } from "../../src/campus-layout.js";
import { insideCanal, overPondWater } from "../../src/landmark-detail-layout.js";
import { SLED_DELAY_MS, SLED_SAMPLE_MAX_SPEED, SnapshotInterpolator } from "../../src/network/interpolation.js";
import { getPlaceZoneAt } from "../../src/place-zone-registry.js";
import { PLAYER_ORIGIN_Y } from "../../src/player-dimensions.js";
import { ownGroundHeight } from "../../src/roadview-layout.js";
import { cameraObstaclesNear } from "../../src/world-collision.js";
import {
  COOLDOWN_MS, FLIGHT_MS, THROW_SPEED, between, bodyFraction, firstCover, handPosition, snowPosition
} from "../../src/winter/campus-ballistics.js";

const STEP_MS = 40;
const MAX_FLIGHTS = 16;
const MAX_POSE_AGE = 8000;
const MAX_RIDE_GAP = 750; // Public 500 ms send interval plus frame/network jitter.
const ON_FOOT = new Set(["idle", "walk", "run"]);
const BAD_INPUT = "눈싸움 조작을 다시 확인해 주세요.";
const BAD_POSITION = "같은 겨울 구역의 야외 지면에서 다시 시도해 주세요.";

// Pin the actual collision layout at opt-in. A spectator using a different
// layout must never add a wall to the trajectory. Old clients lack this flag.
const layouts = new Map();
const anime = raisedWalk({ feet: () => -Infinity });
function layout(look = "legacy") {
  if (layouts.has(look)) return layouts.get(look);
  let solids = OBSTACLES, ground = ownGroundHeight;
  if (look === "legacy") {
    solids = [...OBSTACLES, ...addedSolids()];
    ground = (x, z) => Math.max(ownGroundHeight(x, z), anime(x, z) ?? -Infinity);
  } else if (look !== "today") {
    const hills = look === "anime";
    const raised = hills ? anime : raisedWalk({ hills });
    solids = [...keptSolids(OBSTACLES, { hills }), ...addedSolids({ hills }), ...stationSolids(station4Plan())];
    ground = (x, z) => raised(x, z) ?? ownGroundHeight(x, z);
  }
  const value = { solids, ground };
  layouts.set(look, value);
  return value;
}

function coverAlong(shot, look) {
  const { solids, ground } = layout(look);
  const end = snowPosition(shot, FLIGHT_MS), start = shot.origin;
  const reach = Math.hypot(end.x - start.x, end.z - start.z) / 2 + 1;
  return { cover: cameraObstaclesNear(between(start, end, .5), reach, solids), ground };
}

// A rendered rider can be just ahead of the last accepted position. Require
// sight of both positions and never extend a trajectory through cover.
function shielded(point, centre, reported, look, cover, ground) {
  if (firstCover(point, centre, cover, ground, 0) <= 1) return true;
  if (!reported) return false;
  const radius = Math.hypot(point.x - reported.x, point.z - reported.z) + 1;
  const near = cameraObstaclesNear(point, radius, layout(look).solids);
  return firstCover(point, reported, near, ground, 0) <= 1 ||
    firstCover(centre, reported, near, ground, 0) <= 1;
}

// A player behind cover in their own layout stays safe. Only test this
// alternative path for a potential hit, never on behalf of bystanders.
function sheltered(flight, look, at, point, centre, reported) {
  const { shot, chest } = flight;
  const { cover, ground } = coverAlong(shot, look);
  let prev = shot.origin;
  if (firstCover(chest, prev, cover, ground) <= 1) return true;
  for (let t = STEP_MS; t < at; t += STEP_MS) {
    const next = snowPosition(shot, t);
    if (firstCover(prev, next, cover, ground) <= 1) return true;
    prev = next;
  }
  return firstCover(prev, point, cover, ground) <= 1 ||
    shielded(point, centre, reported, look, cover, ground);
}
const checked = new WeakMap();
function zoneAtFeet(pose) {
  if (checked.has(pose)) return checked.get(pose);
  const { x, y, z } = pose;
  const zone = !overPondWater(x, z) && !insideCanal(x, z) && getPlaceZoneAt(pose)?.id;
  const feet = y - PLAYER_ORIGIN_Y;
  const onGround = zone && (Math.abs(feet - ownGroundHeight(x, z)) < .28 ||
    Math.abs(feet - (anime(x, z) ?? -Infinity)) < .28);
  checked.set(pose, onGround ? zone : null);
  return checked.get(pose);
}

function validDirection(d) {
  return d && [d.x, d.y, d.z].every(Number.isFinite) &&
    Object.keys(d).length === 3 && Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < .001;
}

function visible(a, b) {
  return b.winter && a.zone === b.zone && (a.sid === b.sid ||
    (a.userId !== b.userId && !a.blocks.includes(b.userId) && !b.blocks.includes(a.userId)));
}

// Match RemotePlayerManager's one visible avatar per user within THIS room.
// Another session in a different zone/channel cannot supersede this one.
function latestSessions(members) {
  const latest = new Map();
  for (const member of members.values()) {
    const key = member.userId;
    const other = latest.get(key);
    if (!other || member.joinedAt > other.joinedAt ||
        (member.joinedAt === other.joinedAt && member.sid > other.sid)) latest.set(key, member);
  }
  return latest;
}

function validPose(member, now) {
  return member.pose && member.poseAt >= now - MAX_POSE_AGE && zoneAtFeet(member.pose) === member.zone;
}

// Keep only the receiver's bounded sample window. Keys are immutable accepted
// poses. Teleport, dismount, hibernation and socket replacement all start fresh.
const rides = new WeakMap();
function ride(member) {
  let track = rides.get(member.pose);
  if (!track || track.consent !== member.consent) {
    track = { consent: member.consent, path: new SnapshotInterpolator() };
    track.path.push(member.pose, member.poseAt);
    rides.set(member.pose, track);
  }
  return track;
}

// Sweep in the rider's frame, keeping the original projectile in world space
// for ordering, cover and the network impact. No enlarged or trailing hit box.
function riderContact(path, from, to, start, end) {
  // Split at velocity changes, including a reversal and the prediction limit.
  // If history reset during this step, never sweep across the discontinuity.
  let at = Math.max(start, path.buffer[0].t);
  const stop = path.latest.t + SLED_DELAY_MS + path.latest.horizonMs;
  while (at < end) {
    let until = stop > at ? Math.min(stop, end) : end;
    for (let i = path.buffer.length - 1; i >= 0; i--) {
      const change = path.buffer[i].t + SLED_DELAY_MS;
      if (change <= at) break;
      until = Math.min(until, change);
    }
    const lo = (at - start) / (end - start), hi = (until - start) / (end - start);
    const a = path.sample(at), b = path.sample(until);
    const ball = hi === 1 ? to : between(from, to, hi);
    const relative = { x: ball.x + a.x - b.x, y: ball.y + a.y - b.y, z: ball.z + a.z - b.z };
    const t = bodyFraction(lo ? between(from, to, lo) : from, relative, a);
    if (t <= 1) return lo + (hi - lo) * t;
    at = until;
  }
  return Infinity;
}

export class CampusSnow {
  constructor({ members, now, randomId, schedule, save, send, busy, rehearsal }) {
    Object.assign(this, { members, now, randomId, schedule, save, send, busy, rehearsal });
    this.flights = new Set();
    this.cooldowns = new Map();
  }

  // Called only after sequence/rate validation. Never interpolate a stale
  // interval, a discontinuity, or positions from another area or opt-in.
  observePose(member, pose, now) {
    if (!member.consent || pose.mount !== "sled" || member.pose?.mount !== "sled") return;
    const dt = now - member.poseAt;
    if (!(dt > 0 && dt <= MAX_RIDE_GAP) ||
        Math.hypot(pose.x - member.pose.x, pose.z - member.pose.z) > SLED_SAMPLE_MAX_SPEED * dt / 1000 + .15 ||
        zoneAtFeet(member.pose) !== member.zone || zoneAtFeet(pose) !== member.zone) return;
    const track = ride(member);
    track.path.push(pose, now);
    rides.set(pose, track);
  }

  command(ws, member, message, now) {
    const { op, seq, enabled, dir } = message;
    const withLook = op === "campus-join" && enabled === true && Object.hasOwn(message, "look");
    if (withLook && !["today", "anime", "anime-flat"].includes(message.look)) return BAD_INPUT;
    if (!Number.isSafeInteger(seq) || seq <= (member.campusSeq ?? 0) ||
        Object.keys(message).length !== (withLook ? 5 : 4)) return BAD_INPUT;
    if (enabled !== false && latestSessions(this.members).get(member.userId) !== member) {
      return "이 구역에서 가장 최근에 연 탭으로 참여해 주세요.";
    }
    if (op === "campus-join") {
      if (typeof enabled !== "boolean") return BAD_INPUT;
      if (enabled && now >= this.rehearsal?.cutoff) return "새 눈싸움 참여가 마감됐어요.";
      if (enabled && (this.busy(member, now) || !member.pose || zoneAtFeet(member.pose) !== member.zone ||
        !(ON_FOOT.has(member.pose.anim) || member.pose.mount === "sled"))) return BAD_POSITION;
      // Prepare the static geometry once before the first throw clock starts.
      const look = withLook ? message.look : "legacy";
      if (enabled) layout(look);
      this.save(ws, { ...member, campusSeq: seq, consent: enabled ? seq : null, snowLook: look });
      this.send(ws, { t: "campus-join", enabled, seq, now, ...(withLook ? { look } : {}) });
      return;
    }
    if (!validDirection(dir)) return BAD_INPUT;
    if (!member.consent || this.busy(member, now) || !ON_FOOT.has(member.pose?.anim)) {
      return "맨손으로 걸을 때 눈싸움을 켜고 던져 주세요.";
    }
    if (!validPose(member, now)) return BAD_POSITION;
    // Per account, including a socket replaced mid-cooldown. No idle timer.
    for (const [user, until] of this.cooldowns) if (now >= until) this.cooldowns.delete(user);
    if (this.flights.size >= MAX_FLIGHTS || this.cooldowns.has(member.userId)) {
      return "잠시 후 다시 던져 주세요.";
    }

    const { sid, pose } = member;
    const origin = handPosition(pose);
    const velocity = { x: dir.x * THROW_SPEED, y: dir.y * THROW_SPEED, z: dir.z * THROW_SPEED };
    const shot = { t: "campus-shot", id: this.randomId(), sid, seq, origin, velocity, now };
    this.cooldowns.set(member.userId, now + COOLDOWN_MS);
    this.save(ws, { ...member, campusSeq: seq });
    // Snapshot recipients, not targets. Recheck blocks, consent and current
    // position at impact. New arrivals never see half a flight or its replay.
    const audience = new Map();
    const text = JSON.stringify(shot);
    for (const [socket, other] of this.members) if (visible(member, other)) {
      audience.set(socket, other.consent);
      this.send(socket, text);
    }
    const look = member.snowLook ?? "legacy";
    const { cover, ground } = coverAlong(shot, look);
    const chest = { x: pose.x, y: origin.y, z: pose.z };
    const flight = { shot, audience, look, cover, ground, chest, ws, age: 0 };
    // A shoulder-side camera can see around the wall; the arm cannot.
    const contact = firstCover(chest, origin, cover, ground);
    if (contact <= 1) return this.#burst(flight, between(chest, origin, contact), null, now);
    this.flights.add(flight);
    this.#queue();
  }

  #burst(flight, at, target, now) {
    this.flights.delete(flight);
    const { id, sid } = flight.shot;
    const sender = this.members.get(flight.ws);
    if (!sender) return;
    const impact = { t: "campus-impact", id, sid, at, hit: target?.sid ?? null, now };
    const text = JSON.stringify(impact);
    for (const ws of flight.audience.keys()) {
      const viewer = this.members.get(ws);
      if (!viewer || !visible(sender, viewer)) continue;
      this.send(ws, target && !visible(target, viewer) ? { ...impact, hit: null } : text);
    }
  }

  #advance(flight, now, latest) {
    const { shot, ws, cover, ground, audience } = flight;
    const shooter = this.members.get(ws);
    const play = shooter.consent && shooter.consent === audience.get(ws) &&
      latest.get(shooter.userId) === shooter && validPose(shooter, now) && !this.busy(shooter, now);
    const until = Math.min(FLIGHT_MS, now - shot.now);
    // Split delayed callbacks. Traverse each segment exactly once, testing
    // cover before bodies. Only one time of contact wins, never a homing hit.
    let from = snowPosition(shot, flight.age);
    while (flight.age < until) {
      const next = Math.min(until, flight.age + STEP_MS);
      const to = snowPosition(shot, next);
      let first = firstCover(from, to, cover, ground), target = null;
      if (play) for (const [socket, consent] of audience) {
        const other = this.members.get(socket);
        if (!other || !consent || socket === ws || latest.get(other.userId) !== other ||
            other.consent !== consent || !visible(shooter, other) ||
            !validPose(other, now) || !(ON_FOOT.has(other.pose.anim) || other.pose.mount === "sled") ||
            this.busy(other, now)) continue;
        const path = other.pose.mount === "sled" ? ride(other).path : null;
        const t = path ? riderContact(path, from, to, shot.now + flight.age, shot.now + next)
          : bodyFraction(from, to, other.pose);
        if (t < first) {
          const elapsed = flight.age + t * (next - flight.age);
          const point = between(from, to, t);
          const pose = path ? path.sample(shot.now + elapsed) : other.pose;
          const moved = pose.x !== other.pose.x || pose.z !== other.pose.z;
          if (moved && zoneAtFeet(pose) !== other.zone) continue;
          const centre = { x: pose.x, y: point.y, z: pose.z };
          const reported = moved ? { x: other.pose.x, y: point.y, z: other.pose.z } : null;
          if (shielded(point, centre, reported, flight.look, cover, ground)) continue;
          const look = other.snowLook ?? "legacy";
          if (look !== flight.look && sheltered(flight, look, elapsed, point, centre, reported)) continue;
          first = t;
          target = other;
        }
      }
      if (first <= 1) {
        const at = shot.now + Math.round(flight.age + first * (next - flight.age));
        return this.#burst(flight, between(from, to, first), target, at);
      }
      flight.age = next;
      from = to;
    }
    if (flight.age === FLIGHT_MS) this.#burst(flight, from, null, shot.now + FLIGHT_MS);
  }

  #queue() {
    if (this.cancel || !this.schedule || !this.flights.size) return;
    this.cancel = this.schedule(() => { this.cancel = null; this.tick(); }, STEP_MS);
  }

  tick() {
    const now = this.now();
    if (now >= this.rehearsal?.end) return this.stop();
    const latest = latestSessions(this.members);
    for (const flight of this.flights) this.#advance(flight, now, latest);
    this.#queue();
  }

  leave(ws) {
    for (const flight of this.flights) {
      flight.audience.delete(ws);
      if (flight.ws === ws) this.#burst(flight, snowPosition(flight.shot, flight.age), null, this.now());
    }
    if (!this.flights.size) this.stop();
  }

  stop() {
    this.cancel?.();
    this.cancel = null;
    this.flights.clear();
  }
}
