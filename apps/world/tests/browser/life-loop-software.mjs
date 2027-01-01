import { worldTimePayload } from "../../npc-factory/npc-world-time-contract.mjs";
import { observeWorldTimeRequests } from "./world-time-request-evidence.mjs";

// Linux containers without a display can opt into Mesa's surfaceless EGL.
// No browser or engine flags change for a regular smoke.
export const chromiumArgs = process.env.LIFE_LOOP_MESA
  ? ["--use-gl=angle", "--use-angle=gl-egl", "--disable-accelerated-2d-canvas", "--disable-gpu-compositing", "--ignore-gpu-blocklist", "--disable-gpu-watchdog"]
  : [];

// Optional pacing for CPU-rendered CI. Keep the world's own clock, update loop,
// streaming, collision checks and three required postrenders. Only submit fewer
// frames to the GPU between pictures. No dependency on the trial or its ledger.
export async function paceSoftwareRenderer(context, origin) {
  if (!process.env.LIFE_LOOP_LOW) return;
  // On CPU-only runs hundreds of asset routes can block even a loopback
  // request past the NPC clock's 3s deadline. Fulfill just that GET in-page
  // with the dev server's contract and actual wall time. No simulation clock,
  // deadline adjustments or discarded network errors. Normal runs use HTTP.
  if (process.env.LIFE_LOOP_LOW === "timer" && !process.env.LIFE_LOOP_HTTP_CLOCK) {
    await context.addInitScript(({ origin, contract }) => {
      const fetch = window.fetch;
      window.fetch = async function (input, options) {
        const url = new URL(input instanceof Request ? input.url : input, location.href);
        if (url.href !== origin + "/api/world-time" || (options?.method ?? input?.method ?? "GET") !== "GET")
          return fetch.call(this, input, options);
        (options?.signal ?? input?.signal)?.throwIfAborted();
        return Response.json({ ...contract, serverNowMs: Date.now() }, { headers: { "Cache-Control": "no-store" } });
      };
    }, { origin, contract: worldTimePayload() });
  }
  await context.addInitScript(observeWorldTimeRequests, { origin });
  await context.addInitScript(timer => {
    if (location.pathname !== "/campus/") return;
    try {
      localStorage.setItem("inha-world-graphics-quality-v1", "very_low");
      localStorage.setItem("inhagame-campus-view-distance-v1", "SHORT");
    } catch { /* storage denial test */ }
    window.addEventListener("DOMContentLoaded", async () => {
      const pc = await import("playcanvas");
      const install = () => {
        const app = pc.Application.getApplication("application");
        if (!app?.graphicsDevice) { setTimeout(install, 50); return; }
        let frames = 0;
        window.__LIFE_LOW__ = true;
        // No virtual time. On machines with a software compositor the page's
        // vsync can take seconds. Sample the same input and monotonic clock
        // on a wall-clock timer, leaving the engine's own tick intact.
        if (timer) app.requestAnimationFrame = () => {
          setTimeout(() => { if (app.graphicsDevice) app.tick(performance.now()); }, 40);
        };
        app.on("framerender", () => {
          const stage = window.__INHAGAME_ANIME_CANAL__?.status().stage;
          const preparing = stage === "loading" || stage === "making";
          if (!window.__LIFE_PHOTO__ && (preparing || window.__WALK__ || window.__LIFE_IDLE__ || ++frames % 8)) {
            app.autoRender = false;
            app.renderNextFrame = false;
          }
        });
      };
      install();
    }, { once: true });
  }, process.env.LIFE_LOOP_LOW === "timer");
}
