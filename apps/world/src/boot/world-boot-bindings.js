export function prepareWorldInitialScene(d) {
    d.streaming.update(1, d.player.getLocalPosition());
    d.minimapReady();
    d.minimap()?.update({ force: true });
    if (d.previews.room)
        d.rooms.enter("ROOM_CLUBHOUSE_01");
    if (d.previews.dorm)
        d.rooms.enter("ROOM_DORM1_LOBBY");
    if (d.previews.mcm)
        d.rooms.enter(d.mcmRoomId);
    if (d.previews.personal) {
        const off = d.rooms.onChange((state, event) => {
            if (event !== "enter" || state.roomId !== "ROOM_DORM1_LOBBY")
                return;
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
    }
    else {
        if (!d.npcTestMode)
            d.tour.update(d.player.getLocalPosition(), d.places.update(d.player.getLocalPosition())?.id, d.orbit.yaw);
        else
            d.places.update(d.player.getLocalPosition());
        d.orbit.apply(d.player.getLocalPosition(), d.character.eyeHeight);
        d.character.setCameraOccluded(d.orbit.localVisualOccluded);
        d.profile.update(false, d.character.nameplateHeight);
    }
}
export function createWorldRenderGate(d) {
    d.worldLoading?.setPhase("ASSETS");
    return {
        app: d.app,
        ready: d.character.ready.then(() => {
            if (d.isRequiredCharacterUnavailable()) {
                throw Object.assign(new Error("Required walking character model unavailable"), { code: "ASSET_LOAD_FAILED" });
            }
            d.worldLoading?.setEssentialReady(true);
            d.worldLoading?.setPhase("RENDERING");
            if (d.lobbyWorld.active)
                d.lobbyWorld.update(0);
            else
                d.orbit.apply(d.player.getLocalPosition(), d.character.eyeHeight);
        }),
        signal: d.recovery()?.signal,
        onProgress: () => d.recovery()?.progress("RENDERING"),
        isSceneReady: () => d.streaming.pending.length === 0
    };
}
export function installWorldPlayerDiagnostics(d) {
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
export function reportWorldBootFailure(d, caught) {
    const error = caught;
    if (error?.code === "BOOT_CANCELLED")
        return;
    const unsupported = error instanceof d.GraphicsUnavailableError && error.code !== "GRAPHICS_INIT_TIMEOUT";
    // Deliberately preserve recovery reason priority and the existing Korean failure text.
    d.recovery()?.fail(["ASSET_LOAD_FAILED", "ASSET_LOADING_TIMEOUT", "INITIAL_RENDER_TIMEOUT", "GRAPHICS_INIT_TIMEOUT"].includes(error?.code) ? error.code
        : unsupported || d.worldLoading?.status().phase === "RENDERER" ? "GRAPHICS_INIT_FAILED"
            : d.worldLoading?.status().phase === "RENDERING" ? "INITIAL_RENDER_FAILED" : "BOOT_INIT_FAILED");
    d.worldLoading?.fail(unsupported ? "이 환경에서는 INHA WORLD 3D 렌더링을 사용할 수 없습니다." : "월드를 시작하지 못했습니다.", unsupported ? "브라우저와 그래픽 드라이버를 최신 상태로 업데이트한 뒤 다시 시도해 주세요." : undefined);
    d.telemetry()?.track("campus_boot_error", "campus");
    d.entry()?.error();
    d.rendererEl.textContent = "사용 불가";
    d.zoneEl.textContent = "초기화 실패";
    const hint = d.doc.querySelector("#hud .hint");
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
    if (unsupported)
        d.logger.warn("INHAGAME Campus WebGPU unavailable:", error);
    else
        d.logger.error("INHAGAME Campus initialization failed:", error);
}
