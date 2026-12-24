// Who is connecting, decided only by the existing API Worker (AUTH service binding).
// Nothing the browser claims about its name or user id is read anywhere in this Worker.

import { isValidId, normalizeDisplayName } from "../../src/network/protocol.js";
import { CloseCode } from "../../src/network/live-wire.js";

export const IDENTITY_CACHE_MS = 60_000;
const IDENTITY_CACHE_MAX = 500;
const AUTH_TIMEOUT_MS = 6000;
// Attachments hold at most 16,384 bytes; 250 user ids leave room for the rest.
export const MAX_BLOCKS = 250;

const deny = (code) => ({ ok: false, code });

async function read(env, origin, path, sessionId) {
  const response = await env.AUTH.fetch(new Request(origin + path, {
    headers: { "X-Session-Id": sessionId }, signal: AbortSignal.timeout(AUTH_TIMEOUT_MS)
  }));
  let body = null;
  try { body = await response.json(); } catch { /* the status decides */ }
  return { status: response.status, body };
}

// { ok: true, identity: { userId, displayName, blocks } } or { ok: false, code }.
// Any answer that is not a clear yes refuses the connection, including an unreadable block list.
export async function verifyIdentity(env, origin, sessionId) {
  try {
    const me = await read(env, origin, "/api/auth/firebase/me", sessionId);
    if (me.status === 401 || me.status === 403) return deny(CloseCode.UNAUTHENTICATED);
    if (me.status !== 200 || !me.body) return deny(CloseCode.UNAVAILABLE);
    if (me.body?.guest !== false) return deny(CloseCode.UNAUTHENTICATED);
    const userId = me.body.profileUserId;
    if (!isValidId(userId)) return deny(CloseCode.UNAVAILABLE);
    // The profile read is also the ban check: a banned member has no readable profile.
    const [profile, social] = await Promise.all([
      read(env, origin, "/api/world-profile", sessionId), read(env, origin, "/api/world-social", sessionId)
    ]);
    if ([profile.status, social.status].some((status) => status === 409 || status === 403)) return deny(CloseCode.NO_PROFILE);
    if ([profile.status, social.status].includes(401)) return deny(CloseCode.UNAUTHENTICATED);
    const blocked = social.body?.blocked;
    if (profile.status !== 200 || social.status !== 200 || !profile.body?.profile || !Array.isArray(blocked)) {
      return deny(CloseCode.UNAVAILABLE);
    }
    return {
      ok: true,
      identity: {
        userId,
        displayName: normalizeDisplayName(profile.body.profile.nickname),
        blocks: blocked.map((entry) => entry?.userId).filter(isValidId).slice(0, MAX_BLOCKS)
      }
    };
  } catch {
    return deny(CloseCode.UNAVAILABLE);
  }
}

// Walking across campus joins a new room every so often. Remembering a yes for a minute, in this
// isolate's memory only, keeps that from asking the account database three times per zone.
export class IdentityCache {
  constructor({ now = () => Date.now(), ttlMs = IDENTITY_CACHE_MS, max = IDENTITY_CACHE_MAX } = {}) {
    Object.assign(this, { now, ttlMs, max, entries: new Map() });
  }

  async get(env, origin, sessionId) {
    const hit = this.entries.get(sessionId);
    if (hit && this.now() - hit.at < this.ttlMs) return hit.result;
    this.entries.delete(sessionId);
    const result = await verifyIdentity(env, origin, sessionId);
    if (result.ok) {
      this.entries.set(sessionId, { at: this.now(), result });
      if (this.entries.size > this.max) this.entries.delete(this.entries.keys().next().value);
    }
    return result;
  }
}
