// Test doubles shared by the realtime tests: a room with fake sockets, and a browser-like
// WebSocket whose other end is that room. Synthetic ids and names only.

import { ZoneRoomCore } from "../src/room-core.js";
import { PING, PONG, WINTER_LIVE_PATH, readSessionProtocol } from "../../src/network/live-wire.js";
import { encodeAction, encodePose } from "../../src/network/protocol.js";

export const ZONE = "AREA_MAIN_HALL";
export const sessionIdOf = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const pose = (seq, x = 0, z = 0) => encodePose(seq, { x, y: 1, z, yaw: 0, anim: "idle" });
export const chat = (id, text, x = 0, z = 0) => encodeAction(id, "chat", { text, x, y: 1, z });

export class RoomSocket {
  constructor(clock) { Object.assign(this, { clock, sent: [], closed: null, attachment: null, pingAt: 0 }); }
  send(text) { if (this.closed !== null) throw new Error("closed"); this.sent.push(JSON.parse(text)); this.onsend?.(text); }
  close(code) { if (this.closed === null) { this.closed = code; this.onclosed?.(code); } }
  serializeAttachment(value) { this.attachment = structuredClone(value); }
  deserializeAttachment() { return structuredClone(this.attachment); }
  of(type) { return this.sent.filter((message) => message.t === type); }
}

export class TestRoom {
  constructor({ clock = { t: 1_000_000 }, zone = ZONE, winter = false, rehearsal } = {}) {
    const data = new Map();
    const winterStore = {
      get: key => structuredClone(data.get(key)),
      put: (key, value) => data.set(key, structuredClone(value)),
      delete: key => data.delete(key)
    };
    Object.assign(this, { clock, zone, winter, rehearsal, winterStore, sockets: [], ids: 0 });
    this.wake();
  }
  // A fresh object over the same sockets: what hibernation does.
  wake() {
    this.core = new ZoneRoomCore({
      sockets: () => this.sockets.filter((ws) => ws.closed === null), lastPingAt: (ws) => ws.pingAt,
      winterStore: this.winterStore, rehearsal: this.rehearsal,
      now: () => this.clock.t, randomId: () => `sid-${++this.ids}`
    });
  }
  join(userId, { displayName = userId, blocks = [], ws = new RoomSocket(this.clock) } = {}) {
    this.sockets.push(ws);
    this.core.join(ws, { zone: this.zone, winter: this.winter, userId, displayName, blocks });
    return ws;
  }
  // Everyone given sends a first position, as a real client does right after joining.
  place(...sockets) { for (const ws of sockets) this.say(ws, { t: "pose", p: pose(1) }); }
  say(ws, message) { this.core.message(ws, typeof message === "string" ? message : JSON.stringify(message)); }
}

// `rooms(zone)` → TestRoom, `login(sessionId)` → identity | close code. `down` refuses every socket.
export function createFakeNetwork({ clock = { t: 1_000_000 }, login } = {}) {
  const rooms = new Map();
  const net = {
    clock, rooms, down: false, silent: false, opened: [],
    room: (zone, key = zone) => rooms.get(key) ?? rooms.set(key, new TestRoom({ clock, zone, winter: key.startsWith("winter:") })).get(key)
  };
  net.WebSocket = class {
    constructor(url, protocols) {
      Object.assign(this, { url, protocols, readyState: 0, server: null });
      net.opened.push(this);
      setTimeout(() => {
        if (this.readyState !== 0) return;
        if (net.down) { this.#closed(1006); return; }
        this.readyState = 1;
        const identity = login(readSessionProtocol(protocols.join(", ")).sessionId);
        if (typeof identity === "number") { this.#closed(identity); return; }
        const ws = this.server = new RoomSocket(clock);
        ws.onsend = (text) => setTimeout(() => { if (this.readyState === 1 && !net.silent) this.onmessage?.({ data: text }); }, 1);
        ws.onclosed = (code) => setTimeout(() => this.#closed(code), 1);
        const zone = url.split("/").at(-1);
        this.room = net.room(zone, new URL(url).pathname.startsWith(WINTER_LIVE_PATH) ? "winter:" + zone : zone);
        this.room.join(identity.userId, { ...identity, ws });
      }, 1);
    }
    #closed(code) { if (this.readyState === 3) return; this.readyState = 3; this.onclose?.({ code }); }
    send(data) {
      if (net.silent) return;
      if (data === PING) { this.server.pingAt = clock.t; setTimeout(() => this.onmessage?.({ data: PONG }), 1); return; }
      const { server } = this;
      setTimeout(() => { if (server.closed === null) this.room.say(server, data); }, 1);
    }
    close(code) {
      const { server } = this;
      this.readyState = 3;
      if (!server || server.closed !== null) return;
      server.closed = code;
      this.room.core.left(server);
    }
  };
  return net;
}
