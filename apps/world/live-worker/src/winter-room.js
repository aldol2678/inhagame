// One winter Place Zone. Only validated poses and room-issued socket ids reach here.
// Snow is scenery: none of its positions constitute a score, reward or race result.
import { PLAYER_ORIGIN_Y } from "../../src/player-dimensions.js";

export const WINTER_LIMITS = Object.freeze({
  objects: 24, perAuthor: 6, reach: 2.5, ballMs: 5 * 60_000, snowmanMs: 30 * 60_000,
  minRadius: 0.13, maxRadius: 0.42
});
const STORAGE_KEY = "winter:sculptures:v1";
const STYLES = new Set(["berry", "pine", "sky"]);
const FEET = new Set(["idle", "walk", "run"]);
const round = value => Math.round(value * 1000) / 1000;

function position({ x, y, z, yaw }) {
  const angle = yaw * Math.PI / 180;
  return {
    x: round(x + Math.sin(angle) * 0.75), y: round(y - PLAYER_ORIGIN_Y),
    z: round(z + Math.cos(angle) * 0.75), yaw
  };
}

function nearby(pose, item) {
  return item && Math.hypot(pose.x - item.x, pose.y - PLAYER_ORIGIN_Y - item.y, pose.z - item.z) <= WINTER_LIMITS.reach;
}

function release(item, now) {
  item.holder = item.mode = item.carrier = item.anchor = null;
  item.expiresAt = now + WINTER_LIMITS.ballMs;
}

function hold(item, member, now) {
  Object.assign(item, position(member.pose), {
    holder: member.sid, mode: "carry", carrier: member.userId,
    anchor: { x: member.pose.x, z: member.pose.z, at: now },
    expiresAt: now + WINTER_LIMITS.ballMs
  });
}

export class WinterRoom {
  constructor({ store, randomId, broadcast }) {
    Object.assign(this, { store, randomId, broadcast });
    // SQLite-backed synchronous KV keeps the read/modify/write path serial. The
    // bounded snapshot belongs to this room, never to individual attachments.
    this.objects = store?.get(STORAGE_KEY) ?? [];
  }

  snapshot(now) {
    return {
      t: "winter", now, campus: 1, campusLook: 1,
      objects: this.objects.filter(item => item.expiresAt > now).map(({ id, kind, x, y, z, yaw, radius, holder, mode, style, expiresAt }) =>
        ({ id, kind, x, y, z, yaw, radius, holder, mode, style, expiresAt }))
    };
  }

  #commit(now) {
    if (this.objects.length) this.store?.put(STORAGE_KEY, this.objects);
    else this.store?.delete(STORAGE_KEY);
    this.broadcast(this.snapshot(now));
  }

  // The alarm also runs in an empty room. On wake, release any orphaned grips
  // (e.g. after a runtime restart that discarded all WebSockets).
  sweep(now, liveIds) {
    const count = this.objects.length;
    this.objects = this.objects.filter(item => item.expiresAt > now);
    let changed = this.objects.length !== count;
    if (liveIds) for (const item of this.objects) {
      if (item.holder && !liveIds.has(item.holder)) {
        release(item, now);
        changed = true;
      }
    }
    if (changed) this.#commit(now);
  }

  release(sid, now) {
    const item = this.objects.find(o => o.holder === sid);
    if (!item) return;
    if (item.expiresAt <= now) return this.sweep(now);
    release(item, now);
    this.#commit(now);
  }

  move(sid, pose, now) {
    const item = this.objects.find(o => o.holder === sid);
    if (!item) return;
    if (item.expiresAt <= now) return this.sweep(now);
    if (pose.anim === "air") return; // no growth or placement above the ground
    if (!FEET.has(pose.anim)) return this.release(sid, now);
    const { x, z, at } = item.anchor;
    const distance = Math.hypot(pose.x - x, pose.z - z);
    // Measure actual displacement, not wheel turns, yaw or declared velocity.
    // Bound growth by sprint speed and release at the last spot on a large warp.
    const maxStep = 12 * Math.min(1.5, Math.max(0, now - at) / 1000);
    if (distance > Math.max(8, maxStep + 2)) return this.release(sid, now);
    if (!distance && pose.yaw === item.yaw) return;
    if (item.mode === "roll") {
      item.radius = Math.min(WINTER_LIMITS.maxRadius, round(item.radius + Math.min(distance, maxStep) * 0.022));
    }
    Object.assign(item, position(pose), {
      anchor: { x: pose.x, z: pose.z, at: now },
      expiresAt: now + WINTER_LIMITS.ballMs
    });
    this.#commit(now);
  }

  consume(sid, now) {
    this.sweep(now);
    const index = this.objects.findIndex(o => o.holder === sid);
    if (index < 0) return null;
    const [ball] = this.objects.splice(index, 1);
    this.#commit(now);
    return ball;
  }

  command(member, { op, id, style }, now, aurora = false, starlight = false) {
    this.sweep(now);
    const { pose, userId, sid } = member;
    const held = this.objects.find(o => o.holder === sid);
    const target = this.objects.find(o => o.id === id);
    if (op === "drop" && held) return this.release(sid, now);
    if (!pose || !FEET.has(pose.anim)) return "땅에 발을 디딘 뒤 다시 시도해 주세요.";
    if (op === "pack" || op === "take") {
      if (this.objects.some(o => o.carrier === userId)) return "먼저 들고 있는 눈덩이를 내려놓아 주세요.";
      if (op === "pack") {
        if (this.objects.length >= WINTER_LIMITS.objects) return "이 구역은 눈으로 가득 찼어요. 기존 눈덩이를 써 보세요.";
        if (this.objects.filter(o => o.author === userId).length >= WINTER_LIMITS.perAuthor) {
          return "이 구역에서 만들 수 있는 눈의 수를 채웠어요. 기존 눈덩이를 써 보세요.";
        }
        const ball = { id: this.randomId(), kind: "ball", author: userId, radius: WINTER_LIMITS.minRadius, style: null };
        hold(ball, member, now);
        this.objects.push(ball);
      } else {
        if (target?.kind !== "ball" || target.holder || !nearby(pose, target)) return "가까운 바닥의 눈덩이를 골라 주세요.";
        hold(target, member, now);
      }
    } else if (op === "roll" || op === "carry") {
      if (!held) return "먼저 눈덩이를 집어 주세요.";
      if (held.mode === op) return;
      held.mode = op;
      held.anchor.at = now;
    } else if (op === "stack") {
      if (!held || target?.kind !== "ball" || target.holder || !nearby(pose, target)) {
        return "눈덩이를 들고 바닥의 다른 눈덩이 가까이 가 주세요.";
      }
      this.objects.splice(this.objects.indexOf(held), 1);
      Object.assign(target, {
        kind: "snowman", radius: Math.max(0.23, held.radius, target.radius),
        yaw: round(Math.atan2(pose.x - target.x, pose.z - target.z) * 180 / Math.PI),
        expiresAt: now + WINTER_LIMITS.snowmanMs
      });
    } else if (op === "decorate") {
      if (target?.kind !== "snowman" || !nearby(pose, target)) return "꾸밀 눈사람 가까이 가 주세요.";
      if (style === "aurora" && !aurora) return "축제 도감에서 오로라 장식을 먼저 받아 주세요.";
      if (style === "starlight" && !starlight) return "대형 눈사람을 함께 완성하면 받을 수 있어요.";
      if (!STYLES.has(style) && style !== "aurora" && style !== "starlight") return "장식을 다시 골라 주세요.";
      if (target.style === style) return;
      target.style = style;
    } else {
      return "지금은 그 동작을 할 수 없어요.";
    }
    this.#commit(now);
  }
}
