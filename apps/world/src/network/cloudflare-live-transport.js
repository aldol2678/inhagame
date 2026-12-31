// NetworkTransport over the campus realtime Worker (apps/world/live-worker): one WebSocket for the
// Place Zone the player stands in. The server decides who we are from the device session id and
// builds every Presence, so the presence handed to joinPlaceZone is only checked, never sent.
//
// Members only. Guests keep LocalOnlyTransport. Every failure ends in a status event at most, so
// NetworkManager falls back to solo play by itself.

import { TransportStatus } from "./transport.js";
import { placeZoneTopic } from "./protocol.js";
import { CloseCode, FINAL_CLOSE_CODES, LIVE_PATH, WINTER_LIVE_PATH, isWorldChannel, PING, PONG, isDeviceSessionId, sessionProtocols } from "./live-wire.js";

export const LIVE_TRANSPORT_DEFAULTS = Object.freeze({
  // From opening the socket to the server's welcome, login check included.
  joinTimeoutMs: 10_000,
  pingMs: 40_000,
  pongTimeoutMs: 15_000,
  // Spreads reconnects when the server drops everyone at once.
  reconnectJitterMs: 800,
  // The server reads the block list at join and may remember it for a minute; blocks made here
  // within this time are repeated after every join.
  blockRepeatMs: 120_000
});

const FINAL = new Set(FINAL_CLOSE_CODES);
const REASONS = Object.fromEntries(Object.entries(CloseCode).map(([name, code]) => [code, name.toLowerCase()]));

function liveUrl(placeZoneId, location, channel) {
  placeZoneTopic(placeZoneId); // Only AREA_* campus zones ever become a URL.
  if (!isWorldChannel(channel)) throw new TypeError("Invalid campus channel");
  const path = channel === "winter" ? WINTER_LIVE_PATH : LIVE_PATH;
  const url = new URL(path + placeZoneId, location.href);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  return url.href;
}

export class CloudflareLiveTransport {
  constructor({
    getSessionId, getChannel = () => "normal", windowTarget = globalThis.window, WebSocketImpl = globalThis.WebSocket,
    now = () => Date.now(), random = Math.random, config = {}
  } = {}) {
    if (typeof getSessionId !== "function") throw new TypeError("CloudflareLiveTransport needs getSessionId");
    Object.assign(this, { getSessionId, getChannel, windowTarget, WebSocketImpl, now, random });
    this.config = { ...LIVE_TRANSPORT_DEFAULTS, ...config };
    this.handlers = { status: new Set(), presence: new Set(), pose: new Set(), action: new Set() };
    this.room = null; // { ws, placeZoneId, userId, welcomed, others: Set<sid>, equipment, npcTalk, timers }
    this.connected = false;
    this.connectTimer = null;
    this.attempts = 0;
    this.blocks = new Map(); // userId → blocked at
    // Set once the server gave a final no for this login; the owner may stop retrying.
    this.denied = null;
    this.stats = { opened: 0, posesSent: 0, posesSkippedAlone: 0, denied: 0 };
    this.onOffline = () => this.#lost("browser_offline");
    windowTarget?.addEventListener?.("offline", this.onOffline);
  }

  // World status() reads this.
  get liveChannelCount() { return this.room?.welcomed ? 1 : 0; }

  #emit(kind, event) {
    for (const handler of this.handlers[kind]) handler(event);
  }

  #subscribe(kind, handler) {
    this.handlers[kind].add(handler);
    return () => this.handlers[kind].delete(handler);
  }

  subscribeStatus(handler) { return this.#subscribe("status", handler); }
  subscribePresence(handler) { return this.#subscribe("presence", handler); }
  subscribePose(handler) { return this.#subscribe("pose", handler); }
  subscribeAction(handler) { return this.#subscribe("action", handler); }

  // There is no connection outside a room, so this only reports that a room may be joined. The
  // retry budget of NetworkManager is restored by the first presence sync, not by this.
  connect() {
    clearTimeout(this.connectTimer);
    const delay = this.attempts++ ? this.random() * this.config.reconnectJitterMs : 0;
    this.connectTimer = setTimeout(() => {
      if (this.denied || !isDeviceSessionId(this.getSessionId())) {
        this.#emit("status", { status: TransportStatus.ERROR, reason: this.denied ?? "signed_out" });
        return;
      }
      this.connected = true;
      this.#emit("status", { status: TransportStatus.CONNECTED });
    }, delay);
  }

  disconnect() {
    clearTimeout(this.connectTimer);
    this.connected = false;
    this.#closeRoom();
  }

  destroy() {
    this.disconnect();
    this.windowTarget?.removeEventListener?.("offline", this.onOffline);
    for (const set of Object.values(this.handlers)) set.clear();
  }

  #lost(reason) {
    this.#closeRoom();
    if (!this.connected) return;
    this.connected = false;
    this.#emit("status", { status: TransportStatus.DISCONNECTED, reason });
  }

  #closeRoom() {
    const { room } = this;
    if (!room) return;
    this.room = null;
    clearTimeout(room.joinTimer);
    clearTimeout(room.pongTimer);
    clearInterval(room.pingTimer);
    // Its own events are ignored from here on because this.room moved on.
    try { room.ws.close(1000, ""); } catch { /* already closed */ }
  }

  joinPlaceZone(placeZoneId, presence) {
    this.#closeRoom();
    const channel = this.getChannel();
    const ws = new this.WebSocketImpl(liveUrl(placeZoneId, this.windowTarget.location, channel), sessionProtocols(this.getSessionId()));
    this.stats.opened += 1;
    const room = this.room = {
      ws, placeZoneId, channel, userId: presence.userId, welcomed: false, others: new Set(),
      equipment: presence.equipment ?? null, npcTalk: presence.npcTalk ?? null,
      joinTimer: setTimeout(() => { if (this.room === room) this.#lost("join_timeout"); }, this.config.joinTimeoutMs),
      pingTimer: null, pongTimer: null
    };
    ws.onmessage = ({ data }) => { if (this.room === room) this.#receive(room, data); };
    ws.onclose = ({ code }) => {
      if (this.room !== room) return;
      const reason = REASONS[code] ?? "closed";
      if (FINAL.has(code)) this.denied = reason;
      this.#lost(reason);
      if (code === CloseCode.WINTER_CLOSED && channel === "winter") {
        this.windowTarget?.dispatchEvent?.(new Event("inhaworld-winter-closed"));
      }
    };
  }

  leavePlaceZone(placeZoneId) {
    if (this.room?.placeZoneId === placeZoneId) this.#closeRoom();
  }

  #receive(room, data) {
    clearTimeout(room.pongTimer);
    room.pongTimer = null;
    if (data === PONG) return;
    let message;
    try { message = JSON.parse(data); } catch { return; }
    const { placeZoneId } = room;
    if (message.t === "welcome") {
      // Another tab may have switched accounts a moment ago: never show the new account as a stranger.
      if (message.self?.userId !== room.userId) { this.denied = "account_changed"; this.#lost(this.denied); return; }
      clearTimeout(room.joinTimer);
      room.welcomed = true;
      if (room.channel === "winter") room.winter = { sid: message.self.sessionId, zone: placeZoneId };
      room.pingTimer = setInterval(() => this.#ping(room), this.config.pingMs);
      for (const member of message.members) room.others.add(member.sessionId);
      if (room.equipment || room.npcTalk) this.#send(room, { t: "pres", equipment: room.equipment, npcTalk: room.npcTalk });
      for (const [userId, at] of this.blocks) {
        if (this.now() - at < this.config.blockRepeatMs) this.#send(room, { t: "block", u: userId });
        else this.blocks.delete(userId);
      }
      this.#emit("presence", { type: "sync", placeZoneId, presences: [message.self, ...message.members] });
      for (const { sid, p } of message.poses) this.#emit("pose", { placeZoneId, sessionId: sid, packet: p });
    } else if (room.winter && message.t === "winter" && Array.isArray(message.objects)) {
      room.winter.scene = message;
      room.winter.received = this.now();
    } else if (room.winter && message.t === "campus-join") {
      if (message.seq > (room.winter.consent?.seq ?? 0)) room.winter.consent = message;
    } else if (room.winter && (message.t === "campus-shot" || message.t === "campus-impact")) {
      // A hidden tab can miss many render frames. Never replay a backlog on resume.
      const queue = room.winter.events ??= [];
      if (queue.length >= 48) queue.shift();
      queue.push({ ...message, received: this.now() });
    } else if (room.winter && message.t === "festival") {
      room.winter.festival = message;
      room.winter.festivalReceived = this.now();
    } else if (room.winter && message.t === "album") {
      room.winter.album = message;
    } else if (room.winter && message.t === "match") {
      room.winter.match = message;
      room.winter.matchReceived = this.now();
    } else if (room.winter && message.t === "winter-deny") {
      room.winter.denial = { text: message.reason, join: message.join, at: this.now(), op: message.op, seq: message.seq };
    } else if (message.t === "join") {
      room.others.add(message.m.sessionId);
      this.#emit("presence", { type: "join", placeZoneId, presences: [message.m] });
    } else if (message.t === "leave") {
      room.others.delete(message.sid);
      this.#emit("presence", { type: "leave", placeZoneId, presences: [{ sessionId: message.sid }] });
    } else if (message.t === "pose") {
      this.#emit("pose", { placeZoneId, sessionId: message.sid, packet: message.p });
    } else if (message.t === "act") {
      this.#emit("action", { placeZoneId, sessionId: message.sid, packet: message.p });
    } else if (message.t === "deny") {
      this.stats.denied += 1;
    }
  }

  // Answered at the edge without waking the room. Silence means the connection is gone even if
  // the browser has not noticed (a phone that changed networks).
  #ping(room) {
    if (!this.#send(room, PING) || room.pongTimer) return;
    room.pongTimer = setTimeout(() => { if (this.room === room) this.#lost("no_pong"); }, this.config.pongTimeoutMs);
  }

  #send(room, message) {
    if (!room?.welcomed || room.ws.readyState !== 1) return false;
    room.ws.send(typeof message === "string" ? message : JSON.stringify(message));
    return true;
  }

  #roomFor(placeZoneId) {
    return this.room?.placeZoneId === placeZoneId ? this.room : null;
  }

  publishPresence(placeZoneId, { equipment = null, npcTalk = null }) {
    const room = this.#roomFor(placeZoneId);
    if (!room) return;
    Object.assign(room, { equipment, npcTalk });
    this.#send(room, { t: "pres", equipment, npcTalk });
  }

  // References are scoped to one successful welcome. A stale click cannot
  // address a new room, even if the player returns to the same zone.
  get winter() { return this.room?.winter ?? null; }

  sendWinter(session, input) {
    if (!session || session !== this.winter || this.getChannel() !== "winter") return false;
    return this.#send(this.room, { ...input, t: "winter" });
  }

  // In winter the server also follows solo builders. Normal rooms can sleep.
  publishPose(placeZoneId, packet) {
    const room = this.#roomFor(placeZoneId);
    if (!room?.others.size && !room?.winter) { this.stats.posesSkippedAlone += 1; return; }
    if (this.#send(room, { t: "pose", p: packet })) this.stats.posesSent += 1;
  }

  publishAction(placeZoneId, packet) {
    const room = this.#roomFor(placeZoneId);
    if (room?.others.size || (room?.winter && packet.type === "teleport")) this.#send(room, { t: "act", p: packet });
  }

  // The local player blocked someone: stop their chat at the server now, not at the next join.
  blockUser(userId) {
    this.blocks.set(userId, this.now());
    if (this.room) this.#send(this.room, { t: "block", u: userId });
  }
}
