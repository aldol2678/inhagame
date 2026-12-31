// The whole thing on one local origin, without any account or network: the public campus build, this
// Worker in the real runtime (workerd), and an answer for each API path the online layer reads.
// Accounts are synthetic and live in memory. Needs `npm ci` in live-worker/.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { mergeBiryongSnapshots } from "../../src/biryong/biryong-state.js";

const worker = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".wasm": "application/wasm" };

const FRONT = `export default { fetch(request, env) {
  const { pathname } = new URL(request.url);
  return (pathname.startsWith("/api/world-live/") ? env.LIVE : pathname.startsWith("/api/") ? env.API : env.SITE).fetch(request);
} }`;

export async function startLocalStack({ port = 0, site = false, liveEnabled = "1", legacyRoot } = {}) {
  const scratch = mkdtempSync(join(tmpdir(), "inha-live-stack-"));
  // Bundled by the deploy command itself, so the shipped config is what gets checked.
  execFileSync(process.execPath, [join(worker, "node_modules/wrangler/bin/wrangler.js"), "deploy", "--dry-run", "--outdir", join(scratch, "worker")],
    { cwd: worker, stdio: "pipe", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
  const root = join(scratch, "site");
  if (site) execFileSync(process.execPath, [join(worker, "../scripts/build-cloudflare-live.mjs"), root], { stdio: "pipe" });

  const accounts = new Map(); // device session id → { userId, nickname, banned?, blocked? }
  const biryong = new Map(); // Progress belongs to the synthetic account, even across several devices.
  const calls = [];
  const state = { apiDown: false };
  const json = (body, status = 200) => Response.json(body, { status });
  const api = async (request) => {
    const { pathname } = new URL(request.url);
    calls.push(pathname);
    if (state.apiDown) return json({ error: "DOWN" }, 503);
    const account = accounts.get(request.headers.get("X-Session-Id"));
    if (pathname === "/api/auth/firebase/me") return account ? json({ guest: account.guest === true, profileUserId: account.userId }) : json({ error: "AUTH_REQUIRED" }, 401);
    if (pathname === "/api/world-time") return json({ now: Date.now() });
    if (!["/api/world-profile", "/api/world-social", "/api/world-biryong-progress"].includes(pathname)) return json({ error: "NOT_FOUND" }, 404);
    if (!account) return json({ error: "AUTH_REQUIRED" }, 401);
    if (account.banned || !account.nickname) return json({ error: "PROFILE_REQUIRED" }, 409);
    if (pathname === "/api/world-biryong-progress") {
      if (request.method === "GET") return json(biryong.get(account.userId) ?? null);
      if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
      const { progress } = await request.json().catch(() => null) ?? {};
      if (!progress || typeof progress !== "object" || Array.isArray(progress)) return json({ error: "BAD_PROGRESS" }, 400);
      const merged = mergeBiryongSnapshots(biryong.get(account.userId), progress);
      biryong.set(account.userId, merged);
      return json(merged);
    }
    if (pathname === "/api/world-profile") return json({ profile: { nickname: account.nickname }, achievements: [] });
    return json({ friends: [], incoming: [], outgoing: [], blocked: (account.blocked ?? []).map((userId) => ({ userId })) });
  };
  const serve = (request) => {
    let path = normalize(decodeURIComponent(new URL(request.url).pathname));
    if (path.endsWith("/")) path += "index.html";
    // In compatibility runs only the static site varies between browser
    // contexts. Both releases use the same identity service and live Worker.
    const legacy = legacyRoot && /(?:^|;\s*)campus-legacy=1(?:;|$)/.test(request.headers.get("cookie") ?? "");
    const file = join(legacy ? legacyRoot : root, path);
    try {
      if (!statSync(file).isFile()) throw new Error("not a file");
      return new Response(readFileSync(file), { headers: { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" } });
    } catch { return new Response("not found", { status: 404 }); }
  };

  const common = { modules: true, compatibilityDate: "2026-12-01" };
  const options = {
    port, host: "127.0.0.1",
    workers: [
      { ...common, name: "front", script: FRONT, serviceBindings: { LIVE: "live", API: api, SITE: serve } },
      { ...common, name: "live", script: readFileSync(join(scratch, "worker/worker.js"), "utf8"), bindings: { LIVE_ENABLED: liveEnabled },
        serviceBindings: { AUTH: api }, durableObjects: { ROOMS: { className: "ZoneRoom", useSQLite: true } } }
    ]
  };
  const mf = new Miniflare(convertV4MiniflareOptions(options));
  const origin = (await mf.ready).origin;
  return {
    origin, accounts, calls, state,
    // Stops the runtime and starts it again on the same port: every connection drops.
    async setLive(liveEnabled, rehearsal = "") {
      options.workers[1].bindings.LIVE_ENABLED = liveEnabled;
      options.workers[1].bindings.WINTER_REHEARSAL = rehearsal;
      await mf.setOptions(convertV4MiniflareOptions({ ...options, port: Number(new URL(origin).port) }));
    },
    async stop() { await mf.dispose(); rmSync(scratch, { recursive: true, force: true }); }
  };
}
