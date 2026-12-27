// Wire contract between cloudflare-live-transport.js and the realtime Worker (apps/world/live-worker).
// Pure constants and one parser, imported by both sides so they cannot drift apart.
//
// client → room   { t: "pose", p }  { t: "act", p }  { t: "pres", equipment, npcTalk }  { t: "block", u }
// room → client   { t: "welcome", self, members, poses }  { t: "join", m }  { t: "leave", sid }
//                 { t: "pose", sid, p }  { t: "act", sid, p }  { t: "deny", id, why }
// `m` / `self` / `members[]` are Presence packets built by the server; `p` are protocol.js packets.

export const LIVE_PATH = "/api/world-live/zones/";
// Keep the original v1 endpoint and room ids for existing browsers. The winter
// path must be distinct even on an older Worker, which will refuse it.
export const WINTER_LIVE_PATH = "/api/world-live/channels/winter/zones/";
export const isWorldChannel = value => value === "normal" || value === "winter";

export function initialWorldChannel(search) {
  const values = new URLSearchParams(search).getAll("channel");
  return values.length === 1 && values[0] === "winter" ? "winter" : "normal";
}

export const LIVE_SUBPROTOCOL = "inhaworld-live-v1";
export const PING = "ping";
export const PONG = "pong";

export const CloseCode = Object.freeze({
  // Come back: a planned renewal, a silent connection, or a login service that did not answer.
  RENEW: 4000,
  STALE: 4001,
  UNAVAILABLE: 4002,
  ROOM_FULL: 4003,
  // Do not come back with the same login.
  UNAUTHENTICATED: 4401,
  NO_PROFILE: 4403,
  UNKNOWN_ZONE: 4404,
  TOO_MANY_TABS: 4409,
  FLOOD: 4429,
  WINTER_CLOSED: 4410,
  DISABLED: 4503
});
const { UNAUTHENTICATED, NO_PROFILE, TOO_MANY_TABS, FLOOD, DISABLED } = CloseCode;
export const FINAL_CLOSE_CODES = Object.freeze([UNAUTHENTICATED, NO_PROFILE, TOO_MANY_TABS, FLOOD, DISABLED]);

// A browser cannot add headers to a WebSocket and a URL ends up in logs and history, so the device
// session id travels as a second subprotocol. The server never echoes it.
const SESSION_PREFIX = "session.";
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isDeviceSessionId = (value) => typeof value === "string" && SESSION_ID.test(value);
export const sessionProtocols = (sessionId) => [LIVE_SUBPROTOCOL, SESSION_PREFIX + sessionId];
export function readSessionProtocol(header) {
  const offered = String(header ?? "").split(",").map((part) => part.trim());
  const id = offered.find((part) => part.startsWith(SESSION_PREFIX))?.slice(SESSION_PREFIX.length);
  return { supported: offered.includes(LIVE_SUBPROTOCOL), sessionId: isDeviceSessionId(id) ? id : null };
}
