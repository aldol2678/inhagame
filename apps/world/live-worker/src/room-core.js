// One Place Zone room: who is here, and what each member may send to whom. Runtime-free, so Node
// tests drive it with fake sockets; worker.js supplies the real ones.
//
// The server decides sender, name, join time and session id. Position is still client-declared
// visual state (protocol.js): never use it for rewards or results. Chat text is relayed and
// forgotten; nothing here stores or logs it.

import { ActionType, buildPresence, isValidId, poseForWire, sanitizeEquipment, validateAction, validatePose } from "../../src/network/protocol.js";
import { sanitizeNpcTalk } from "../../src/network/npc-talk-presence.js";
import { chatHasBannedWord } from "../../src/online/chat-moderation.js";
import { CHAT_RATE_LIMIT_COUNT, CHAT_RATE_LIMIT_WINDOW_MS, CHAT_REPEAT_LIMIT, CHAT_REPEAT_WINDOW_MS, distanceMeters } from "../../src/online/local-chat.js";
import { CloseCode } from "../../src/network/live-wire.js";
import { MAX_BLOCKS } from "./identity.js";
import { CampusSnow } from "./campus-snow.js";
import { WinterRoom } from "./winter-room.js";
import { isMatchCommand, WinterMatch } from "./winter-match.js";
import { WinterFestival } from "./winter-festival.js";

export const MAX_ROOM_SOCKETS = 80;
export const MAX_USER_SOCKETS = 4;
export const MAX_MESSAGE_CHARS = 4096;
// Login, ban and blocks are read again when a connection is renewed.
export const MAX_CONNECTION_MS = 30 * 60_000;
// Clients ping every 40 s; a hidden tab may be slowed to once a minute.
export const STALE_MS = 150_000;
export const SWEEP_INTERVAL_MS = 10 * 60_000;
const LAZY_SWEEP_MS = 30_000;
// Chat goes out only between two positions the room itself has received, at most this far apart.
// Those can be half a second old, so the circle is wider than the 15 m the receiving client shows.
export const CHAT_DELIVERY_RADIUS_M = 30;
// The position written in a chat only places the bubble. Further than this from the sender's
// visible avatar, the avatar's position is used instead.
export const CHAT_POSITION_SLACK_M = 12;

const LIMITS = Object.freeze({
  // Messages of any kind; going over closes the connection.
  all: { count: 200, windowMs: 10_000 },
  pose: { count: 12, windowMs: 2000 },
  action: { count: 12, windowMs: 5000 },
  winter: { count: 12, windowMs: 5000 },
  move: { count: 20, windowMs: 2000 },
  presence: { count: 10, windowMs: 10_000 }
});

class RateWindow {
  constructor() { this.at = []; }
  take(now, { count, windowMs }) {
    while (this.at.length && now - this.at[0] >= windowMs) this.at.shift();
    if (this.at.length >= count) return false;
    this.at.push(now);
    return true;
  }
}

export class ZoneRoomCore {
  constructor({ sockets, lastPingAt = () => 0, now = () => Date.now(), randomId = () => crypto.randomUUID(), winterStore, schedule, rehearsal }) {
    Object.assign(this, { sockets, lastPingAt, now, randomId, winterStore, schedule, rehearsal });
    // Rebuilt from the attachments after hibernation. Rate windows may be lost then, which is fine:
    // a room only sleeps after 10 s of silence and no window that matters is longer.
    this.members = new Map();
    this.rates = new WeakMap();
    this.chatRates = new Map(); // userId → { sent: RateWindow, recent: [{ key, at }] }, across tabs
    this.sweptAt = 0;
    for (const ws of sockets()) {
      const member = ws.deserializeAttachment?.();
      if (member && !member.gone) this.members.set(ws, member);
    }
    if ([...this.members.values()].some(m => m.winter)) {
      this.#loadWinter();
      this.#checkRehearsal(this.now());
    }
  }

  #loadWinter() {
    if (this.winter) return;
    // Both shared objects and matches need confirmation on the sender's own screen.
    const broadcast = message => {
      const text = JSON.stringify(message);
      for (const [ws, member] of this.members) if (member.winter) this.#send(ws, text);
    };
    this.winter = new WinterRoom({ store: this.winterStore, randomId: this.randomId, broadcast });
    this.match = new WinterMatch({ now: this.now, rehearsal: this.rehearsal, schedule: this.schedule, randomId: this.randomId, broadcast });
    this.campus = new CampusSnow({
      members: this.members, now: this.now, schedule: this.schedule, randomId: this.randomId, rehearsal: this.rehearsal,
      save: (ws, member) => this.#save(ws, member),
      send: (ws, message) => this.#send(ws, message),
      busy: ({ sid }, now) => this.match.playing(sid) ||
        this.winter.objects.some(o => o.holder === sid && o.expiresAt > now)
    });
    this.festival = new WinterFestival({
      store: this.winterStore, now: this.now, schedule: this.schedule, randomId: this.randomId, broadcast,
      occupied: () => this.members.size > 0,
      privateSend: (userId, message) => {
        for (const [ws, member] of this.members) {
          if (member.winter && member.userId === userId) this.#send(ws, message);
        }
      }
    });
  }

  // Refuse at both the edge and here: an auth lookup can straddle cutoff.
  // The existing room alarm wakes idle sockets. A late message is checked
  // synchronously, before touching the match, sculpture or festival store.
  #checkRehearsal(now) {
    if (!this.winter || !this.rehearsal) return;
    const { cutoff, end } = this.rehearsal;
    if (now >= end) this.closeAll(CloseCode.WINTER_CLOSED);
    else if (now >= cutoff && this.match.phase === "waiting") this.match.stop();
  }

  get alarmDelay() {
    if (this.winter && this.members.size && this.rehearsal) {
      const { cutoff, end } = this.rehearsal;
      const now = this.now();
      return Math.max(1, Math.min(30_000, (now < cutoff ? cutoff : end) - now));
    }
    if (this.winter && (this.members.size || this.winter.objects.length)) return 30_000;
    if (this.festival?.giant) return Math.max(1, this.festival.giant.expiresAt - this.now());
    return this.members.size ? SWEEP_INTERVAL_MS : null;
  }

  #save(ws, member) {
    this.members.set(ws, member);
    ws.serializeAttachment(member);
  }

  #presence(member) {
    return buildPresence({
      sessionId: member.sid, userId: member.userId, displayName: member.displayName, placeZoneId: member.zone,
      joinedAt: member.joinedAt, equipment: member.equipment, npcTalk: member.npcTalk
    });
  }

  #send(ws, message) {
    try { ws.send(typeof message === "string" ? message : JSON.stringify(message)); } catch { /* its close event follows */ }
  }

  // Everyone but the sender's own tabs (`accepts` narrows further). Serialized once.
  #broadcast(sender, message, accepts = null) {
    const text = JSON.stringify(message);
    for (const [ws, member] of this.members) {
      if (member.userId !== sender.userId && (!accepts || accepts(member))) this.#send(ws, text);
    }
  }

  join(ws, { zone, userId, displayName, blocks, winter = false }) {
    const now = this.now();
    if (winter && this.rehearsal && now >= this.rehearsal.cutoff) {
      ws.close(CloseCode.WINTER_CLOSED, "");
      return;
    }
    if (winter) this.#loadWinter();
    this.sweep();
    const mine = [...this.members].filter(([, member]) => member.userId === userId).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
    // The newest tab wins, so a dropped connection can never lock its owner out.
    for (const [old] of mine.slice(0, Math.max(0, mine.length - MAX_USER_SOCKETS + 1))) this.#close(old, CloseCode.TOO_MANY_TABS);
    if (this.members.size >= MAX_ROOM_SOCKETS) { ws.close(CloseCode.ROOM_FULL, ""); return; }
    const others = [...this.members.values()].filter((member) => member.userId !== userId);
    const member = { sid: this.randomId(), zone, userId, displayName, blocks, joinedAt: now, equipment: null, npcTalk: null, pose: null };
    if (winter) member.winter = true;
    this.#save(ws, member);
    this.#send(ws, {
      t: "welcome", self: this.#presence(member), members: others.map((other) => this.#presence(other)),
      poses: others.filter((other) => other.pose).map((other) => ({ sid: other.sid, p: poseForWire(other.pose) }))
    });
    if (winter) {
      this.#send(ws, this.winter.snapshot(now));
      this.festival.refresh(now);
      this.#send(ws, this.festival.snapshot(now));
      this.#send(ws, this.festival.album(userId));
      if (this.match.phase !== "idle") this.#send(ws, this.match.snapshot(now));
    }
    this.#broadcast(member, { t: "join", m: this.#presence(member) });
  }

  left(ws) {
    const member = this.members.get(ws);
    if (!member) return;
    if (member.winter) this.campus.leave(ws);
    this.members.delete(ws);
    this.rates.delete(ws);
    if (![...this.members.values()].some((other) => other.userId === member.userId)) {
      this.chatRates.delete(member.userId);
      this.festival?.forget(member.userId);
    }
    // A closing socket can still be listed when the room wakes up again.
    try { ws.serializeAttachment({ gone: true }); } catch { /* already gone */ }
    this.#broadcast(member, { t: "leave", sid: member.sid });
    if (member.winter) {
      this.winter.release(member.sid, this.now());
      this.match.disconnect(member.sid, this.now());
      this.festival.refresh(this.now());
    }
  }

  #close(ws, code) {
    this.left(ws);
    try { ws.close(code, ""); } catch { /* already closing */ }
  }

  // Closes connections that are too old or silent. Returns how many remain.
  sweep({ alarm = false } = {}) {
    const now = this.sweptAt = this.now();
    this.#checkRehearsal(now);
    for (const [ws, member] of [...this.members]) {
      const heardAt = Math.max(member.joinedAt, this.lastPingAt(ws), this.rates.get(ws)?.heardAt ?? 0);
      if (now - heardAt > STALE_MS) this.#close(ws, CloseCode.STALE);
      else if (now - member.joinedAt >= MAX_CONNECTION_MS) this.#close(ws, CloseCode.RENEW);
    }
    this.#forgetOldChat(now);
    // An empty room waking for its alarm has no socket attachments left.
    if (alarm && !this.members.size && this.winterStore && !this.winter) {
      this.#loadWinter();
      if (!this.winter.objects.length && !this.festival.giant) this.winter = null;
    }
    this.winter?.sweep(now, new Set([...this.members.values()].map(m => m.sid)));
    this.festival?.refresh(now);
    return this.members.size;
  }

  closeAll(code) {
    this.match?.stop();
    this.campus?.stop();
    for (const ws of [...this.members.keys()]) this.#close(ws, code);
  }

  #ratesOf(ws) {
    let rates = this.rates.get(ws);
    if (!rates) this.rates.set(ws, rates = { all: new RateWindow(), pose: new RateWindow(), action: new RateWindow(), presence: new RateWindow(), heardAt: 0 });
    return rates;
  }

  message(ws, raw) {
    const member = this.members.get(ws);
    if (!member) return;
    const now = this.now();
    if (member.winter && this.rehearsal) {
      this.#checkRehearsal(now);
      if (!this.members.has(ws)) return;
    }
    const rates = this.#ratesOf(ws);
    rates.heardAt = now;
    if (!rates.all.take(now, LIMITS.all) || typeof raw !== "string" || raw.length > MAX_MESSAGE_CHARS) {
      this.#close(ws, CloseCode.FLOOD);
      return;
    }
    // The room is awake anyway: clear silent avatars without waiting for the alarm.
    if (now - this.sweptAt > LAZY_SWEEP_MS) {
      this.sweep();
      if (!this.members.has(ws)) return;
    }
    let message = null;
    try { message = JSON.parse(raw); } catch { return; }
    if (message?.t === "pose") this.#pose(ws, member, message.p, now, rates);
    else if (message?.t === "act") this.#action(ws, member, message.p, now, rates);
    else if (message?.t === "winter" && member.winter) {
      const key = message.op === "move" ? "move" : "winter";
      const campus = message.op === "campus-join" || message.op === "campus-throw";
      // Opt-out, like leaving a match, must work even at the command limit.
      const leaving = message.op === "leave" || (message.op === "campus-join" && message.enabled === false);
      const allowed = leaving || (rates[key] ??= new RateWindow()).take(now, LIMITS[key]);
      const reason = !allowed ? "잠시 후 다시 시도해 주세요." :
        campus ? this.campus.command(ws, member, message, now) : this.#winterCommand(member, message, now);
      if (reason) this.#send(ws, { t: "winter-deny", reason, join: message.op === "join",
        ...(campus ? { op: message.op, seq: Number.isSafeInteger(message.seq) ? message.seq : null } : {}) });
    } else if (message?.t === "pres" && rates.presence.take(now, LIMITS.presence)) {
      this.#save(ws, { ...member, equipment: sanitizeEquipment(message.equipment), npcTalk: sanitizeNpcTalk(message.npcTalk) });
      this.#broadcast(member, { t: "join", m: this.#presence(this.members.get(ws)) });
    } else if (message?.t === "block" && isValidId(message.u) && !member.blocks.includes(message.u)) {
      // Only mutes traffic between the sender and that user, in this connection.
      this.#save(ws, { ...member, blocks: [message.u, ...member.blocks].slice(0, MAX_BLOCKS) });
    }
  }

  #winterCommand(member, message, now) {
    if (isMatchCommand(message.op)) {
      if (message.op === "join" && this.winter.objects.some(o => o.holder === member.sid && o.expiresAt > now)) {
        return "먼저 눈덩이를 내려놓아 주세요.";
      }
      return this.match.command(member, message, now);
    }
    if (this.match.playing(member.sid)) return "경기를 나간 뒤 눈을 뭉쳐 주세요.";
    if (message.op === "donate" || message.op === "collect" || message.op === "claim") {
      return this.festival.command(member, message, now, this.winter);
    }
    const album = message.op === "decorate" ? this.festival.album(member.userId) : null;
    return this.winter.command(member, message, now, album?.claimed, album?.starlight);
  }

  #pose(ws, member, packet, now, rates) {
    const result = validatePose(packet);
    if (!result.ok || !rates.pose.take(now, LIMITS.pose)) return;
    // Do not let delayed pre-dismount packets replace the snapshot for a reconnect.
    if (member.pose && result.pose.seq <= member.pose.seq) return;
    if (!member.winter && result.pose.mount === "sled") return;
    if (member.winter) this.campus.observePose(member, result.pose, now);
    this.#save(ws, { ...member, pose: result.pose, poseAt: now });
    this.#broadcast(member, { t: "pose", sid: member.sid, p: poseForWire(result.pose) });
    if (member.winter) this.winter.move(member.sid, result.pose, now);
  }

  #action(ws, member, packet, now, rates) {
    const result = validateAction(packet);
    if (!result.ok) return;
    const { action } = result;
    if (action.type === ActionType.CHAT) { this.#chat(ws, member, action, now); return; }
    if (!rates.action.take(now, LIMITS.action)) return;
    if (action.type === ActionType.TELEPORT && member.pose) {
      if (member.winter) this.winter.release(member.sid, now);
      const { x, y, z, yaw } = action.payload;
      this.#save(ws, { ...member, poseAt: now, pose: { ...member.pose, x, y, z, yaw, vx: 0, vz: 0 } });
    }
    this.#broadcast(member, { t: "act", sid: member.sid, p: action },
      action.type === ActionType.EMOTE ? (other) => !this.#blocked(member, other) : null);
  }

  // Either side blocking is enough; neither side is told.
  #blocked(a, b) {
    return a.blocks.includes(b.userId) || b.blocks.includes(a.userId);
  }

  #chat(ws, member, action, now) {
    const { text } = action.payload;
    const why = chatHasBannedWord(text) ? "moderated" : this.#chatLimit(member.userId, text, now);
    if (why) { this.#send(ws, { t: "deny", id: action.id, why }); return; }
    const { pose } = member;
    if (!pose) { this.#send(ws, { t: "deny", id: action.id, why: "no_position" }); return; }
    const at = distanceMeters(pose, action.payload) > CHAT_POSITION_SLACK_M ? pose : action.payload;
    const relayed = { ...action, payload: { text, x: at.x, y: at.y, z: at.z } };
    this.#broadcast(member, { t: "act", sid: member.sid, p: relayed }, (other) =>
      !this.#blocked(member, other) && other.pose && distanceMeters(other.pose, pose) <= CHAT_DELIVERY_RADIUS_M);
  }

  #forgetOldChat(now) {
    for (const [id, entry] of this.chatRates) {
      entry.recent = entry.recent.filter((sent) => now - sent.at < CHAT_REPEAT_WINDOW_MS);
      if (!entry.recent.length) this.chatRates.delete(id);
    }
  }

  // Same limits as ChatComposer, counted per account so a second tab or a modified client gains nothing.
  #chatLimit(userId, text, now) {
    this.#forgetOldChat(now);
    const entry = this.chatRates.get(userId) ?? { sent: new RateWindow(), recent: [] };
    const key = text.toLocaleLowerCase("ko");
    if (entry.recent.filter((sent) => sent.key === key).length >= CHAT_REPEAT_LIMIT) return "repeated";
    if (!entry.sent.take(now, { count: CHAT_RATE_LIMIT_COUNT, windowMs: CHAT_RATE_LIMIT_WINDOW_MS })) return "rate_limited";
    entry.recent.push({ key, at: now });
    this.chatRates.set(userId, entry);
    return null;
  }
}
