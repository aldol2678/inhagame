import { verifyIdentity } from '../../live-worker/src/identity.js';
import { CloseCode, isDeviceSessionId } from '../../src/network/live-wire.js';
import { HELP } from '../../npc-factory/npc-chat-policy.mjs';
import { modelRequest, parseChat, readReply } from './dialogue.js';
export { NpcAiQuota } from './quota.js';

const origin = 'https://inhagame.app';
const maxBytes = 12_288;
const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const fail = (status, error) => json(status, { error });
const unavailable = () => fail(503, 'NPC_AI_UNAVAILABLE');
const hidden = () => fail(404, 'DISABLED');

// The Content-Length header may be missing. Limit the actual bytes before JSON decoding.
async function readBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBytes) return null;
  const chunks = new Uint8Array(maxBytes);
  let size = 0;
  for await (const chunk of request.body) {
    if (size + chunk.byteLength > maxBytes) return null;
    chunks.set(chunk, size);
    size += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(chunks.subarray(0, size)));
}

const failedAuth = new Map();
async function authorize(request, env) {
  const sid = request.headers.get('X-Session-Id');
  const ip = request.headers.get('CF-Connecting-IP');
  const recent = (failedAuth.get(ip) ?? []).filter(at => at > Date.now() - 60_000);
  if (ip && recent.length >= 12) return fail(429, 'PILOT_CALL_LIMIT');
  const result = isDeviceSessionId(sid) ? await verifyIdentity(env, origin, sid) : null;
  if (result?.code === CloseCode.UNAVAILABLE) return unavailable();
  if (!result?.ok || result.identity.userId !== env.NPC_AI_PILOT_PROFILE_ID) {
    if (ip) {
      if (failedAuth.size >= 500) failedAuth.delete(failedAuth.keys().next().value);
      failedAuth.set(ip, [...recent, Date.now()]);
    }
    return fail(401, 'PILOT_AUTH_REQUIRED');
  }
  return result.identity.userId;
}

async function generate(chat, key) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
    headers: { 'content-type': 'application/json', 'anthropic-version': '2026-10-21', 'x-api-key': key },
    body: JSON.stringify(modelRequest(chat))
  });
  if (!response.ok) return null;
  const data = await response.json();
  if (data.usage) {
    const usage = {};
    for (const k of ['input_tokens','output_tokens','cache_creation_input_tokens','cache_read_input_tokens']) {
      if (Number.isSafeInteger(data.usage[k])) usage[k] = data.usage[k];
    }
    console.info('npc usage', usage);
  }
  return readReply(data);
}

async function handle(request, env) {
  if (request.url !== origin + '/api/npc-ai' || env.NPC_AI_ENABLED !== '1' ||
      !env.ANTHROPIC_API_KEY?.trim() || !env.NPC_AI_PILOT_PROFILE_ID?.trim()) return hidden();
  // Preserve the anonymous boot probe. The panel also checks eligibility before showing the input.
  const probe = request.method === 'GET';
  if (probe && !request.headers.has('X-Session-Id')) return json(200, { enabled: true });
  if (!probe && request.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  if (!probe && request.headers.get('Origin') !== origin) return fail(403, 'INVALID_ORIGIN');
  if (!probe && request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return fail(415, 'INVALID_CONTENT_TYPE');
  }
  const profile = await authorize(request, env);
  if (typeof profile !== 'string') return profile;
  if (probe) return json(200, { enabled: true });
  const body = await readBody(request).catch(() => null);
  const chat = parseChat(body, Date.now());
  if (!chat) return fail(400, 'INVALID_INPUT');
  if (chat.safety) return json(200, { safety: 'crisis_notice', notice: HELP });
  if (request.signal.aborted) return unavailable();
  const ns = env.NPC_AI_QUOTA;
  const quota = ns.get(ns.idFromName('npc-ai-quota'), { locationHint: 'apac' });
  const result = await quota.claim(profile);
  if (['PILOT_GLOBAL_DAILY_LIMIT','PILOT_USER_DAILY_LIMIT','PILOT_CALL_LIMIT'].includes(result)) return fail(429, result);
  if (result !== 'OK') return unavailable();
  const reply = await generate(chat, env.ANTHROPIC_API_KEY);
  return reply ? json(200, { npc_id: chat.id, ...reply }) : unavailable();
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch { return unavailable(); }
  }
};
