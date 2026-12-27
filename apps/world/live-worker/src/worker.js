// INHA WORLD realtime entry: check the connection, then hand it to the room of its Place Zone.
//   GET /api/world-live/zones/<AREA_ID>   WebSocket upgrade

import { DurableObject } from "cloudflare:workers";
import { CloseCode, LIVE_PATH, WINTER_LIVE_PATH, LIVE_SUBPROTOCOL, PING, PONG, readSessionProtocol } from "../../src/network/live-wire.js";
import { IdentityCache } from "./identity.js";
import { ZoneRoomCore } from "./room-core.js";
import { SCHEDULE_PATH, winterSchedule } from "../../src/winter/rehearsal.js";
import { isLiveZone } from "./zones.js";

const identities = new IdentityCache();
const protocolHeader = { "Sec-WebSocket-Protocol": LIVE_SUBPROTOCOL };

// A browser cannot read the HTTP status of a refused upgrade, so refusals after the basic request
// checks open the socket and close it with a code the client understands.
function refuse(code) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.close(code, "");
  return new Response(null, { status: 101, webSocket: client, headers: protocolHeader });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const schedule = winterSchedule(env.WINTER_REHEARSAL);
    if (request.method === "GET" && url.pathname === SCHEDULE_PATH && !url.search) {
      return Response.json({ now: Date.now(), schedule: schedule ? env.WINTER_REHEARSAL : null },
        { headers: { "Cache-Control": "no-store" } });
    }
    const winter = url.pathname.startsWith(WINTER_LIVE_PATH);
    const prefix = winter ? WINTER_LIVE_PATH : LIVE_PATH;
    const zone = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : null;
    if (zone === null || url.search) return new Response(null, { status: 404 });
    if (request.method !== "GET" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response(null, { status: 426, headers: { Upgrade: "websocket" } });
    }
    // Another site's page must not open a socket here. Browsers always send Origin on an upgrade.
    let originHost = null;
    try { originHost = new URL(request.headers.get("Origin")).host; } catch { /* missing or malformed */ }
    if (originHost !== url.host) return new Response(null, { status: 403 });
    const { supported, sessionId } = readSessionProtocol(request.headers.get("Sec-WebSocket-Protocol"));
    if (!supported) return new Response(null, { status: 400 });

    if (env.LIVE_ENABLED !== "1") return refuse(CloseCode.DISABLED);
    if (!isLiveZone(zone)) return refuse(CloseCode.UNKNOWN_ZONE);
    if (!sessionId) return refuse(CloseCode.UNAUTHENTICATED);
    if (winter && schedule && Date.now() >= schedule.cutoff) return refuse(CloseCode.WINTER_CLOSED);
    const verified = await identities.get(env, url.origin, sessionId);
    if (!verified.ok) return refuse(verified.code);

    // Rooms are reachable only through this binding, so the room trusts this header.
    // Partition membership, snapshots and broadcasts before accepting a socket.
    // The canonical zone inside the room remains AREA_* for protocol v1.
    const roomId = winter ? "winter:" + zone : zone;
    const room = env.ROOMS.get(env.ROOMS.idFromName(roomId), { locationHint: "apac" });
    return room.fetch("https://room.internal/join", {
      headers: { Upgrade: "websocket", "X-Live-Join": encodeURIComponent(JSON.stringify({ zone, winter, ...verified.identity })) }
    });
  }
};

// One room per channel and Place Zone. Winter sculptures, event albums and the
// sweep alarm outlive the sockets. No chat or pose history is stored.
export class ZoneRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.core = new ZoneRoomCore({
      sockets: () => ctx.getWebSockets(),
      winterStore: ctx.storage.kv,
      rehearsal: winterSchedule(env.WINTER_REHEARSAL),
      schedule(callback, delay) {
        const timer = setTimeout(callback, delay);
        return () => clearTimeout(timer);
      },
      lastPingAt: (ws) => ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0
    });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    // A changed setting starts the room anew; its hibernated sockets are still connected then.
    if (env.LIVE_ENABLED !== "1") this.core.closeAll(CloseCode.DISABLED);
  }

  async fetch(request) {
    const join = JSON.parse(decodeURIComponent(request.headers.get("X-Live-Join")));
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.core.join(server, join);
    // A giant in an otherwise empty room may have a much later expiry alarm.
    const alarm = await this.ctx.storage.getAlarm();
    const delay = this.core.alarmDelay;
    if (delay !== null && (alarm === null || alarm > Date.now() + delay)) await this.ctx.storage.setAlarm(Date.now() + delay);
    return new Response(null, { status: 101, webSocket: client, headers: protocolHeader });
  }

  webSocketMessage(ws, message) { this.core.message(ws, message); }
  webSocketClose(ws) {
    this.core.left(ws);
    // Hibernatable sockets may still owe a close frame when a player changes
    // channel or zone. Do not echo a client-supplied reason or a reserved code.
    try { ws.close(1000, ""); } catch { /* runtime already closed it */ }
  }
  webSocketError(ws) { this.core.left(ws); }

  async alarm() {
    this.core.sweep({ alarm: true });
    if (this.core.alarmDelay !== null) await this.ctx.storage.setAlarm(Date.now() + this.core.alarmDelay);
  }
}
