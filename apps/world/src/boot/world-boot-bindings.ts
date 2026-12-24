// Presentation-only orchestration. Keep the single main await, existing render gate
// and narrowly scoped diagnostics; no authority or gameplay state belongs here.
type Loading = {
  setPhase(phase: "ASSETS" | "RENDERING"): unknown;
  setEssentialReady(ready: boolean): unknown;
  setRenderReady(ready: boolean): unknown;
  finish(options: { degraded: boolean }): unknown;
  status(): { phase: string };
  fail(message: string, hint?: string): unknown;
};
type Recovery = { signal?: AbortSignal; progress(stage: "RENDERING"): unknown; fail(code: string): unknown; status(): unknown };
type Player<P> = { getLocalPosition(): P };
type Orbit<P> = { apply(position: P, eyeHeight: number): unknown; yaw: number; localVisualOccluded: boolean };
type Character = { ready: Promise<unknown>; modelState: string; eyeHeight: number; nameplateHeight: number; setCameraOccluded(value: boolean): unknown };
type Lobby = { active: boolean; update(dt: number): unknown };
type Streaming<P> = { update(dt: number, position: P): unknown; pending: readonly unknown[] };
type Rooms<P> = { enter(roomId: string): unknown; enterNested(roomId: string, options: { fromRoomId: string; returnPosition: P; returnYaw: number }): unknown; onChange(listener: (state: { roomId?: string | null }, event: string) => void): () => unknown };

export interface WorldInitialSceneOptions<P, R> {
  player: Player<P>;
  streaming: Streaming<P>;
  minimapReady(): unknown;
  minimap(): { update(options: { force: true }): unknown } | null | undefined;
  previews: { room: boolean; dorm: boolean; mcm: boolean; personal: boolean };
  mcmRoomId: string;
  rooms: Rooms<R>;
  personalReturn: { position: R; yaw: number };
  transitionCooldownMs: number;
  setTimeout(callback: () => unknown, delay: number): unknown;
  lobbyWorld: Lobby;
  places: { update(position: P): { id?: string } | null | undefined };
  tour: { update(position: P, zone: string | undefined, yaw: number): unknown };
  npcTestMode: boolean;
  orbit: Orbit<P>;
  character: Character;
  profile: { update(active: boolean, nameplateHeight: number): unknown };
}
export function prepareWorldInitialScene<P, R>(d: WorldInitialSceneOptions<P, R>) {
  d.streaming.update(1, d.player.getLocalPosition());
  d.minimapReady();
  d.minimap()?.update({ force: true });
  if (d.previews.room) d.rooms.enter("ROOM_CLUBHOUSE_01");
  if (d.previews.dorm) d.rooms.enter("ROOM_DORM1_LOBBY");
  if (d.previews.mcm) d.rooms.enter(d.mcmRoomId);
  if (d.previews.personal) {
    const off = d.rooms.onChange((state, event) => {
      if (event !== "enter" || state.roomId !== "ROOM_DORM1_LOBBY") return;
      off();
      d.setTimeout(() => d.rooms.enterNested("ROOM_PERSONAL_BASIC", {
        fromRoomId: "ROOM_DORM1_LOBBY",
        returnPosition: d.personalReturn.position,
        returnYaw: d.personalReturn.yaw
      }), d.transitionCooldownMs + 20);
    });
    d.rooms.enter("ROOM_DORM1_LOBBY");
  }
  if (d.lobbyWorld.active) {
    d.places.update(d.player.getLocalPosition());
    d.lobbyWorld.update(0);
  } else {
    if (!d.npcTestMode) d.tour.update(d.player.getLocalPosition(), d.places.update(d.player.getLocalPosition())?.id, d.orbit.yaw);
    else d.places.update(d.player.getLocalPosition());
    d.orbit.apply(d.player.getLocalPosition(), d.character.eyeHeight);
    d.character.setCameraOccluded(d.orbit.localVisualOccluded);
    d.profile.update(false, d.character.nameplateHeight);
  }
}

export interface WorldRenderGateOptions<P, A> {
  app: A;
  worldLoading: Loading | null | undefined;
  character: Character;
  isRequiredCharacterUnavailable(): boolean;
  lobbyWorld: Lobby;
  orbit: Orbit<P>;
  player: Player<P>;
  streaming: Streaming<P>;
  recovery(): Recovery | null | undefined;
}
export function createWorldRenderGate<P, A>(d: WorldRenderGateOptions<P, A>) {
  d.worldLoading?.setPhase("ASSETS");
  return {
    app: d.app,
    ready: d.character.ready.then(() => {
      if (d.isRequiredCharacterUnavailable()) {
        throw Object.assign(new Error("Required walking character model unavailable"), { code: "ASSET_LOAD_FAILED" });
      }
      d.worldLoading?.setEssentialReady(true);
      d.worldLoading?.setPhase("RENDERING");
      if (d.lobbyWorld.active) d.lobbyWorld.update(0);
      else d.orbit.apply(d.player.getLocalPosition(), d.character.eyeHeight);
    }),
    signal: d.recovery()?.signal,
    onProgress: () => d.recovery()?.progress("RENDERING"),
    isSceneReady: () => d.streaming.pending.length === 0
  };
}

type Menu = { setOpen(open: false, options: { focus: false }): unknown };
type Zone = { id?: string } | null | undefined;
type Online = { network?: { state?: string | null } | null } | null | undefined;
type PublicState = { renderer: string; quality: string; qualityPreference: string; worldId: "INTERIOR" | "BIRYONG" | "EDITOR" | "LOBBY" | "CAMPUS"; zoneId: string | null; network: string };
type DiagnosticInstall<A, D, O, F, T> = (opts: { app: A; device: D; online: O; inputFocus: F; opener: HTMLElement | null; publicZoneIds: string[]; readState(): PublicState; beforeOpen(): void; returnFocus(): HTMLElement | null }) => T;
export function installWorldPlayerDiagnostics<P, A, D, O extends Online, F, T>(d: {
  install: DiagnosticInstall<A, D, O, F, T>; app: A; device: D; online(): O; inputFocus: F;
  doc: Pick<Document, "getElementById">; navigator: Pick<Navigator, "onLine">;
  publicZoneIds(): string[]; rendererName: string; graphics: { tier: string; preference: string };
  rooms: { insideRoom: boolean }; biryongRealm(): { inBiryong?: boolean } | null | undefined;
  editorWorldStatus(): { state?: string } | null | undefined; lobbyWorld: { active: boolean };
  player: Player<P>; getBiryongRealmPlaceZone(position: P): Zone;
  places: { getCurrentPlaceZone(): Zone }; viewSettings: Menu; hudMenu: Menu; lobbyMenu: Menu;
}) {
  return d.install({
    app: d.app, device: d.device, online: d.online(), inputFocus: d.inputFocus,
    opener: d.doc.getElementById("open-runtime-diagnostics"), publicZoneIds: d.publicZoneIds(),
    readState: () => ({
      renderer: d.rendererName,
      quality: d.graphics.tier,
      qualityPreference: d.graphics.preference,
      worldId: d.rooms.insideRoom ? "INTERIOR" : d.biryongRealm()?.inBiryong ? "BIRYONG"
        : d.editorWorldStatus()?.state?.startsWith("ready") ? "EDITOR" : d.lobbyWorld.active ? "LOBBY" : "CAMPUS",
      zoneId: d.rooms.insideRoom ? null : (d.biryongRealm()?.inBiryong
        ? d.getBiryongRealmPlaceZone(d.player.getLocalPosition()) : d.places.getCurrentPlaceZone())?.id ?? null,
      network: d.navigator.onLine === false ? "OFFLINE" : d.online()?.network?.state ?? "OFFLINE"
    }),
    beforeOpen: () => {
      d.viewSettings.setOpen(false, { focus: false });
      d.hudMenu.setOpen(false, { focus: false });
      d.lobbyMenu.setOpen(false, { focus: false });
    },
    returnFocus: () => d.doc.getElementById(d.lobbyWorld.active ? "lobby-menu-toggle" : "hud-menu-toggle")
  });
}

type BootError = { code?: string } | null | undefined;
type FailureStatus = { renderer: "UNAVAILABLE"; activeZone: null; zones: null; position: null; loading: unknown; bootRecovery: unknown; error: string };
export interface WorldBootFailureOptions {
  GraphicsUnavailableError: abstract new (...args: never[]) => Error;
  recovery(): Recovery | null | undefined;
  worldLoading: (Loading & {status?: Loading["status"]}) | null | undefined;
  telemetry(): { track(event: "campus_boot_error", surface: "campus"): unknown } | null | undefined;
  entry(): { error(): unknown } | null | undefined;
  rendererEl: Pick<HTMLElement, "textContent">;
  zoneEl: Pick<HTMLElement, "textContent">;
  doc: { querySelector(selector: "#hud .hint"): HTMLElement | null };
  setDebugStatus(value: { getStatus(): FailureStatus }): unknown;
  logger: Pick<Console, "warn" | "error">;
}
export function reportWorldBootFailure(d: WorldBootFailureOptions, caught: unknown) {
  const error = caught as BootError;
  if (error?.code === "BOOT_CANCELLED") return;
  const unsupported = error instanceof d.GraphicsUnavailableError && error.code !== "GRAPHICS_INIT_TIMEOUT";
  // Deliberately preserve recovery reason priority and the existing Korean failure text.
  d.recovery()?.fail(["ASSET_LOAD_FAILED", "ASSET_LOADING_TIMEOUT", "INITIAL_RENDER_TIMEOUT", "GRAPHICS_INIT_TIMEOUT"].includes(error?.code as string) ? error!.code!
    : unsupported || d.worldLoading?.status().phase === "RENDERER" ? "GRAPHICS_INIT_FAILED"
    : d.worldLoading?.status().phase === "RENDERING" ? "INITIAL_RENDER_FAILED" : "BOOT_INIT_FAILED");
  d.worldLoading?.fail(
    unsupported ? "이 환경에서는 INHA WORLD 3D 렌더링을 사용할 수 없습니다." : "월드를 시작하지 못했습니다.",
    unsupported ? "브라우저와 그래픽 드라이버를 최신 상태로 업데이트한 뒤 다시 시도해 주세요." : undefined
  );
  d.telemetry()?.track("campus_boot_error", "campus");
  d.entry()?.error();
  d.rendererEl.textContent = "사용 불가";
  d.zoneEl.textContent = "초기화 실패";
  const hint = d.doc.querySelector("#hud .hint")!;
  hint.textContent = unsupported
    ? "이 환경에서는 INHA WORLD 3D 렌더링을 사용할 수 없습니다. 브라우저와 그래픽 드라이버를 최신 상태로 업데이트한 뒤 다시 시도해 주세요."
    : "3D 화면을 시작하지 못했습니다. 네트워크 연결을 확인해 주세요.";
  hint.setAttribute("role", "alert");
  hint.style.display = "block";
  hint.style.opacity = "1";
  hint.style.color = "#ffcece";
  hint.style.maxWidth = "320px";
  d.setDebugStatus({
    getStatus: () => ({
      renderer: "UNAVAILABLE",
      activeZone: null,
      zones: null,
      position: null,
      loading: d.worldLoading?.status?.() ?? null,
      bootRecovery: d.recovery()?.status() ?? null,
      error: String(error)
    })
  });
  if (unsupported) d.logger.warn("INHAGAME Campus WebGPU unavailable:", error);
  else d.logger.error("INHAGAME Campus initialization failed:", error);
}
