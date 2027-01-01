export const WORLD_LOADING_PHASES = Object.freeze({
  BOOT: Object.freeze({ progress: 6, message: "인하월드를 여는 중…" }),
  RENDERER: Object.freeze({ progress: 18, message: "그래픽 장치를 준비하고 있어요" }),
  WORLD: Object.freeze({ progress: 36, message: "캠퍼스 지형을 준비하고 있어요" }),
  CHARACTER: Object.freeze({ progress: 54, message: "인덕이를 불러오고 있어요" }),
  STREAMING: Object.freeze({ progress: 76, message: "캠퍼스 시설을 배치하고 있어요" }),
  ONLINE: Object.freeze({ progress: 90, message: "온라인 연결을 확인하고 있어요" }),
  ASSETS: Object.freeze({ progress: 94, message: "캐릭터 모델을 마저 준비하고 있어요" }),
  RENDERING: Object.freeze({ progress: 98, message: "첫 화면을 렌더링하고 있어요" }),
  SCENERY: Object.freeze({ progress: 99, message: "캠퍼스 풍경을 그리고 있어요" }),
  READY: Object.freeze({ progress: 100, message: "정문을 열고 있어요" })
});

export function createWorldLoading({
  root,
  messageElement,
  detailElement,
  barElement,
  percentElement,
  continueButton,
  interactionRoot,
  recovery = globalThis.__INHA_WORLD_BOOT_RECOVERY__,
  slowAfterMs = 6500,
  fadeMs = 240,
  clock = { now: () => Date.now() },
  timers = {
    setTimeout: globalThis.setTimeout?.bind(globalThis),
    clearTimeout: globalThis.clearTimeout?.bind(globalThis)
  }
} = {}) {
  if (!root) return null;
  const startedAt = clock.now();
  let phase = "BOOT";
  let essentialReady = false;
  let renderReady = false;
  let slow = false;
  let finished = false;
  let failed = false;
  let cancelled = false;
  let reserved = 0;      // the end of the bar that belongs to the scenery, as a part of the whole
  let scenery = 0;       // how much of the scenery is done, from 0 to 1
  let shown = 0;
  if (interactionRoot) interactionRoot.inert = true;

  // The bar never runs back, also when the end of it is reserved after the first phases.
  const percent = () => {
    const { progress } = WORLD_LOADING_PHASES[phase] ?? WORLD_LOADING_PHASES.BOOT;
    const value = !reserved || finished ? progress
      : phase === "SCENERY" ? 100 * (1 - reserved) + (99 - 100 * (1 - reserved)) * scenery : progress * (1 - reserved);
    return shown = Math.max(shown, Math.round(value));
  };

  const render = () => {
    if (failed || cancelled) return;
    const spec = WORLD_LOADING_PHASES[phase] ?? WORLD_LOADING_PHASES.BOOT;
    const progress = percent();
    root.dataset.phase = phase;
    root.dataset.state = finished ? "DONE" : slow ? "SLOW" : "LOADING";
    const journey = root.querySelector?.(".induck-journey-map");
    journey?.style?.setProperty("--journey-progress", `${progress}%`);
    for (const sign of journey?.querySelectorAll?.("[data-journey-at]") ?? []) {
      sign.dataset.reached = String(progress >= Number(sign.dataset.journeyAt));
    }
    if (messageElement) messageElement.textContent = spec.message;
    if (barElement) {
      barElement.style.width = `${progress}%`;
      barElement.setAttribute?.("aria-valuenow", String(progress));
      barElement.parentElement?.setAttribute?.("aria-valuenow", String(progress));
    }
    if (percentElement) percentElement.textContent = `${progress}%`;
    if (detailElement) detailElement.textContent = phase === "SCENERY"
      ? "풍경이 다 그려지면 접속 화면이 열립니다."
      : slow ? "조금 오래 걸리고 있어요. 화면이 준비될 때까지 로딩을 계속합니다."
      : "캐릭터와 첫 화면 렌더링이 끝나면 접속 화면이 열립니다.";
    if (continueButton) continueButton.hidden = true;
    recovery?.refresh();
  };

  const slowTimer = timers.setTimeout?.(() => {
    if (finished || failed || cancelled) return;
    slow = true;
    render();
  }, slowAfterMs);

  const setPhase = (next) => {
    if (finished || failed || cancelled || next === "READY" || !WORLD_LOADING_PHASES[next]) return false;
    const currentProgress = WORLD_LOADING_PHASES[phase]?.progress ?? 0;
    if (WORLD_LOADING_PHASES[next].progress < currentProgress) return false;
    const changed = phase !== next;
    phase = next;
    if (changed) recovery?.progress(next);
    render();
    return true;
  };

  // Called before the phases that take long: the last part of the bar is for the scenery.
  const reserve = part => { if (!finished && !failed && !cancelled) reserved = Math.max(0, Math.min(.9, part)); };

  // Every percent the scenery gains is a sign of life for the boot recovery, too.
  const advance = part => {
    if (finished || failed || cancelled || phase !== "SCENERY" || !(part > scenery)) return false;
    const before = shown;
    scenery = Math.min(1, part);
    if (percent() !== before) recovery?.progress(phase);
    render();
    return true;
  };

  const setEssentialReady = (value = true) => {
    if (failed || cancelled || finished) return false;
    essentialReady = value === true;
    render();
    return essentialReady;
  };

  const setRenderReady = (value = true) => { if (failed || cancelled || finished) return false; renderReady = value === true; return renderReady; };

  const finish = ({ degraded = false } = {}) => {
    if (failed || cancelled || finished || !essentialReady || !renderReady) return false;
    const hadLoadingFocus = root.contains?.(root.ownerDocument?.activeElement);
    finished = true;
    phase = "READY";
    recovery?.complete();
    timers.clearTimeout?.(slowTimer);
    render();
    if (detailElement) detailElement.textContent = degraded
      ? "일부 부가 기능 없이 먼저 시작합니다."
      : "준비 완료";
    if (continueButton) continueButton.hidden = true;
    if (interactionRoot) {
      interactionRoot.inert = false;
      if (hadLoadingFocus) interactionRoot.focus?.({ preventScroll: true });
    }
    root.classList.add("is-leaving");
    timers.setTimeout?.(() => { root.hidden = true; }, fadeMs);
    return true;
  };

  const fail = (message = "월드를 시작하지 못했습니다.", detail = "브라우저 그래픽 지원과 네트워크 연결을 확인해 주세요.") => {
    if (finished || failed || cancelled) return false;
    failed = true;
    timers.clearTimeout?.(slowTimer);
    slow = false;
    finished = false;
    root.dataset.state = "ERROR";
    if (messageElement) messageElement.textContent = message;
    if (detailElement) detailElement.textContent = detail;
    if (continueButton) continueButton.hidden = true;
    return true;
  };

  render();
  return {
    setPhase,
    reserve,
    advance,
    setEssentialReady,
    setRenderReady,
    finish,
    fail,
    cancel() {
      if (finished || cancelled) return false;
      cancelled = true;
      timers.clearTimeout?.(slowTimer);
      return true;
    },
    refresh: render,
    status: () => ({
      phase,
      essentialReady,
      renderReady,
      scenery,
      slow,
      finished,
      failed,
      cancelled,
      elapsedMs: Math.max(0, clock.now() - startedAt)
    })
  };
}

// Wait for actual scene frames after critical assets settle, not just JS initialization.
// postrender precedes PlayCanvas frameEnd, so drain WebGPU in a microtask after submission.
export function waitForWorldRender({
  app,
  ready = Promise.resolve(),
  isSceneReady = () => true,
  renderedFrames = 3,
  timeoutMs = 60000,
  onProgress = () => {},
  signal,
  requestFrame = globalThis.requestAnimationFrame?.bind(globalThis),
  cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis),
  timers = globalThis
} = {}) {
  return new Promise((resolve, reject) => {
    let assetsReady = false;
    let frames = 0;
    let draining = false;
    let settled = false;
    let paintFrame;
    let timeout;
    const abortError = () => Object.assign(new Error("World boot cancelled"), { name: "AbortError", code: "BOOT_CANCELLED" });
    const onAbort = () => finish(abortError());
    // Every picture drawn while the graphics queue is drained is one more the next upload has to
    // wait for, and the opaque loader hides them all. The world itself goes on; only its drawing
    // waits. Both flags are put back in the same frame: the quality settings write them, too.
    let kept = null;
    const skipPicture = () => { kept = [app.autoRender, app.renderNextFrame]; app.autoRender = app.renderNextFrame = false; };
    const putBack = () => { if (kept) [app.autoRender, app.renderNextFrame] = kept; kept = null; };
    const drawAgain = () => { app.off("framerender", skipPicture); app.off("frameend", putBack); putBack(); };
    const cleanup = () => {
      timers.clearTimeout(timeout);
      app.off("postrender", onRender);
      drawAgain();
      signal?.removeEventListener("abort", onAbort);
      if (paintFrame !== undefined) cancelFrame?.(paintFrame);
    };
    const finish = error => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve({ renderedFrames: frames });
    };
    const onRender = () => {
      if (settled || draining || !assetsReady) return;
      try {
        if (!isSceneReady()) { frames = 0; return; }
        onProgress();
        if (settled) return;
        if (++frames < renderedFrames) return;
        draining = true;
        Promise.resolve().then(async () => {
          if (settled) return;
          app.on("framerender", skipPicture);
          app.on("frameend", putBack);
          await app.graphicsDevice?.wgpu?.queue?.onSubmittedWorkDone?.();
          // Leave a browser paint opportunity while the opaque loader is still present.
          if (settled) return;
          drawAgain();
          paintFrame = requestFrame(() => {
            if (settled) return;
            paintFrame = requestFrame(() => finish());
          });
        }).catch(finish);
      } catch (error) { finish(error); }
    };
    // Keep the existing bounded 60s asset + initial-render gate. The independent
    // 15s idle hint is nonfatal; a deadline is diagnosed as a timeout, not a proven
    // missing asset or unsupported device. No arbitrary progress/READY bypass.
    timeout = timers.setTimeout(() => finish(Object.assign(new Error("Initial world rendering timed out"), {
      code: assetsReady ? "INITIAL_RENDER_TIMEOUT" : "ASSET_LOADING_TIMEOUT"
    })), timeoutMs);
    app.on("postrender", onRender);
    Promise.resolve(ready).then(() => { if (!settled) assetsReady = true; }, finish);
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
}

/**
 * Keeps the loading screen up while the campus behind it gets its scenery. That
 * world is ready to be played without it, so this never fails and never takes
 * for ever: it ends with "there" when `scenery` has settled either way or all of
 * it is reported done, and with "late" when nothing of it has moved for `stillMs`,
 * or after `limitMs`. Only time in which the page is looked at and runs is
 * counted; a phone that was put away meanwhile finds the loading screen as it
 * left it.
 */
export function waitForScenery({
  scenery,
  loading = getWorldLoading(),
  stillMs = 10000,
  limitMs = 30000,
  beatMs = 250,
  signal,
  doc = globalThis.document,
  clock = globalThis.performance,
  timers = globalThis
} = {}) {
  if (!scenery || !loading?.setPhase("SCENERY")) return Promise.resolve("none");
  return new Promise(resolve => {
    let last = clock.now(), waited = 0, still = 0, done = 0;
    const end = answer => {
      timers.clearInterval(beat);
      signal?.removeEventListener("abort", leave);
      resolve(answer);
    };
    const leave = () => end("left");
    const beat = timers.setInterval(() => {
      const now = clock.now(), passed = doc?.hidden ? 0 : Math.min(now - last, 4 * beatMs), part = loading.status().scenery;
      last = now;
      waited += passed;
      still = part === done ? still + passed : 0;
      done = part;
      if (part >= 1) end("there");
      else if (waited >= limitMs || still >= stillMs) end("late");
    }, beatMs);
    Promise.resolve(scenery).then(() => end("there"), () => end("there"));
    signal?.addEventListener("abort", leave, { once: true });
    if (signal?.aborted) leave();
  });
}

export function getWorldLoading() {
  return globalThis.__INHA_WORLD_LOADING__ ?? null;
}

export function installWorldBootDiagnostics({ target = globalThis, loading = getWorldLoading() } = {}) {
  if (target.__INHA_WORLD_BOOT_RECOVERY__) {
    target.__INHA_WORLD_BOOT_RECOVERY__.attach(loading);
    return target.__INHA_WORLD_BOOT_RECOVERY__;
  }
  if (!target?.addEventListener || !loading) return () => {};
  let bootEntered = false;
  const safeText = value => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 180);
  const report = (kind, value) => {
    if (bootEntered) return;
    const message = safeText(value?.message ?? value?.reason?.message ?? value?.reason ?? value);
    loading.fail(
      "초기 로딩 중 오류가 발생했습니다.",
      `진단: ${kind}${message ? ` · ${message}` : ""} · 새로고침 후에도 반복되면 이 문구를 알려주세요.`
    );
  };
  const onError = event => report("BOOT_SCRIPT_ERROR", event?.error ?? event?.message);
  target.addEventListener("error", onError);
  return {
    markBootEntered() { bootEntered = true; },
    destroy() {
      target.removeEventListener("error", onError);
    }
  };
}

if (typeof document !== "undefined") {
  globalThis.__INHA_WORLD_LOADING__ = createWorldLoading({
    root: document.getElementById("world-loading"),
    messageElement: document.getElementById("world-loading-message"),
    detailElement: document.getElementById("world-loading-detail"),
    barElement: document.getElementById("world-loading-bar"),
    percentElement: document.getElementById("world-loading-percent"),
    continueButton: document.getElementById("world-loading-continue"),
    interactionRoot: document.getElementById("world-lobby")
  });
  globalThis.__INHA_WORLD_BOOT_DIAGNOSTICS__ = installWorldBootDiagnostics();
}
