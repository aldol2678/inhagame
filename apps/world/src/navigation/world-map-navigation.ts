// World guidance and Full Map adapter composition. Region, position, input and
// quest authority remain in World; this module does not alter movement rules.
import type { Destination, DestinationInput, GuidanceListener, NavigationSnapshot, NavigationState } from "./navigation-state.js";
import type { NavigationHud } from "./navigation-hud.js";
import type { Point } from "./route-solver.js";
import type { createPlayerAutoMove } from "./player-auto-move.js";

export type MapPointResolution =
  | Readonly<{supported:false;reason:"INVALID"|"INDOOR"|"BLOCKED"|"OFF_NETWORK"}>
  | Readonly<{supported:true;reason:null;walkwayDistance:number;target:DestinationInput}>;
export type MapPoi = Readonly<Partial<Point> & {poiId?:string|null;title?:string|null}>;
export interface WorldNavigationProvider {
  poiTarget(poi: MapPoi | null | undefined, mapSourceId: string): DestinationInput | null;
  mapPointTarget(point: Point | null | undefined, mapSourceId: string): MapPointResolution;
}
export function createWorldNavigationControls({
  navigation, navigationHud, navigationSpaceId, biryongRegionId, getPosition, isHudVisible,
  warn = (...args: unknown[]) => console.warn(...args)
}: {
  navigation: NavigationState | null;
  navigationHud: NavigationHud | null;
  navigationSpaceId(): string;
  biryongRegionId: string;
  getPosition(): Point;
  isHudVisible(): boolean;
  warn?(...args: unknown[]): void;
}) {
  const renderNavigationHud = () => {
    try {
      navigationHud?.render(navigation?.getSnapshot() ?? null, { visible: isHudVisible() });
    } catch (error) { warn("Navigation HUD render failed:", error); }
  };
  const setNavigationTarget = (target: DestinationInput | null | undefined) => {
    if (!navigation || !target) return false;
    const snapshot = navigation.setDestination(target, { position: getPosition(), spaceId: navigationSpaceId() });
    return target.mapSourceId !== biryongRegionId || snapshot.status === "GUIDING";
  };
  return { renderNavigationHud, setNavigationTarget };
}

export function createFullMapNavigationAdapter({
  navigation, hasCampusNavigation, navigationSpaceId, navigationProviderFor, setNavigationTarget
}: {
  navigation: NavigationState | null;
  hasCampusNavigation: boolean;
  navigationSpaceId(): string;
  navigationProviderFor(mapSourceId: string): WorldNavigationProvider | null | undefined;
  setNavigationTarget(target: DestinationInput | null | undefined): boolean;
}) {
  return navigation && hasCampusNavigation ? {
    snapshot: () => navigation.getSnapshot(),
    canNavigate: (mapSourceId: string) => mapSourceId === navigationSpaceId() && Boolean(navigationProviderFor(mapSourceId)),
    setPoi: (poi: MapPoi | null | undefined, mapSourceId: string) => mapSourceId === navigationSpaceId() &&
      setNavigationTarget(navigationProviderFor(mapSourceId)?.poiTarget(poi, mapSourceId)),
    setTarget: (target: DestinationInput | null | undefined) => target?.mapSourceId === navigationSpaceId() && setNavigationTarget(target),
    resolveMapPoint: (point: Point | null | undefined, mapSourceId: string): MapPointResolution => mapSourceId === navigationSpaceId()
      ? navigationProviderFor(mapSourceId)?.mapPointTarget(point, mapSourceId) ?? { supported: false, reason: "INDOOR" }
      : { supported: false, reason: "INVALID" },
    clear: () => navigation.clearDestination("cancel"),
    onChange: (listener: GuidanceListener) => navigation.onChange(listener)
  } : null;
}

type Selection = {mapPoint?: boolean; target?: {id?: string | null} | null; poiId?: string | null} | null | undefined;
type AutoMove = ReturnType<typeof createPlayerAutoMove>;
export function createFullMapAutoMoveControls({
  getAutoMove, canUseAutoMove, showWorldStatus, navigationStarted
}: {
  getAutoMove(): AutoMove | null;
  canUseAutoMove(): boolean;
  showWorldStatus(message: string): void;
  navigationStarted(destination: Destination | null | undefined): void;
}) {
  return {
    canAutoMove: () => canUseAutoMove(),
    onAutoMove: (snapshot: NavigationSnapshot | null | undefined) => {
      const playerAutoMove = getAutoMove();
      const state = playerAutoMove?.snapshot?.();
      const samePausedDestination = playerAutoMove?.paused && state?.destinationId === snapshot?.destination?.id;
      const started = samePausedDestination ? playerAutoMove!.resume(snapshot) : playerAutoMove?.start(snapshot) === true;
      if (!started) showWorldStatus("자동이동 경로를 준비하지 못했어요");
      if (started) navigationStarted(snapshot?.destination);
      return started;
    },
    isAutoMoveActive: (selected: Selection) => {
      const state = getAutoMove()?.snapshot?.();
      if (!state?.active) return false;
      const id = selected?.mapPoint ? selected.target?.id
        : selected?.poiId ? `poi:${selected.poiId}` : null;
      return state.destinationId === id;
    },
    isAutoMovePaused: (selected: Selection) => {
      const playerAutoMove = getAutoMove();
      const state = playerAutoMove?.snapshot?.();
      if (!playerAutoMove?.paused) return false;
      const id = selected?.mapPoint ? selected.target?.id
        : selected?.poiId ? `poi:${selected.poiId}` : null;
      return state?.destinationId === id;
    }
  };
}
