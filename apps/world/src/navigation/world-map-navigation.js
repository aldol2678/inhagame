export function createWorldNavigationControls({ navigation, navigationHud, navigationSpaceId, biryongRegionId, getPosition, isHudVisible, warn = (...args) => console.warn(...args) }) {
    const renderNavigationHud = () => {
        try {
            navigationHud?.render(navigation?.getSnapshot() ?? null, { visible: isHudVisible() });
        }
        catch (error) {
            warn("Navigation HUD render failed:", error);
        }
    };
    const setNavigationTarget = (target) => {
        if (!navigation || !target)
            return false;
        const snapshot = navigation.setDestination(target, { position: getPosition(), spaceId: navigationSpaceId() });
        return target.mapSourceId !== biryongRegionId || snapshot.status === "GUIDING";
    };
    return { renderNavigationHud, setNavigationTarget };
}
export function createFullMapNavigationAdapter({ navigation, hasCampusNavigation, navigationSpaceId, navigationProviderFor, setNavigationTarget }) {
    return navigation && hasCampusNavigation ? {
        snapshot: () => navigation.getSnapshot(),
        canNavigate: (mapSourceId) => mapSourceId === navigationSpaceId() && Boolean(navigationProviderFor(mapSourceId)),
        setPoi: (poi, mapSourceId) => mapSourceId === navigationSpaceId() &&
            setNavigationTarget(navigationProviderFor(mapSourceId)?.poiTarget(poi, mapSourceId)),
        setTarget: (target) => target?.mapSourceId === navigationSpaceId() && setNavigationTarget(target),
        resolveMapPoint: (point, mapSourceId) => mapSourceId === navigationSpaceId()
            ? navigationProviderFor(mapSourceId)?.mapPointTarget(point, mapSourceId) ?? { supported: false, reason: "INDOOR" }
            : { supported: false, reason: "INVALID" },
        clear: () => navigation.clearDestination("cancel"),
        onChange: (listener) => navigation.onChange(listener)
    } : null;
}
export function createFullMapAutoMoveControls({ getAutoMove, canUseAutoMove, showWorldStatus, navigationStarted }) {
    return {
        canAutoMove: () => canUseAutoMove(),
        onAutoMove: (snapshot) => {
            const playerAutoMove = getAutoMove();
            const state = playerAutoMove?.snapshot?.();
            const samePausedDestination = playerAutoMove?.paused && state?.destinationId === snapshot?.destination?.id;
            const started = samePausedDestination ? playerAutoMove.resume(snapshot) : playerAutoMove?.start(snapshot) === true;
            if (!started)
                showWorldStatus("자동이동 경로를 준비하지 못했어요");
            if (started)
                navigationStarted(snapshot?.destination);
            return started;
        },
        isAutoMoveActive: (selected) => {
            const state = getAutoMove()?.snapshot?.();
            if (!state?.active)
                return false;
            const id = selected?.mapPoint ? selected.target?.id
                : selected?.poiId ? `poi:${selected.poiId}` : null;
            return state.destinationId === id;
        },
        isAutoMovePaused: (selected) => {
            const playerAutoMove = getAutoMove();
            const state = playerAutoMove?.snapshot?.();
            if (!playerAutoMove?.paused)
                return false;
            const id = selected?.mapPoint ? selected.target?.id
                : selected?.poiId ? `poi:${selected.poiId}` : null;
            return state?.destinationId === id;
        }
    };
}
