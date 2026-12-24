// World composition for the existing local auto-move session. This layer owns
// wiring, not movement, navigation, NPC progression, or account state.
import { createAutoMoveHud } from "./auto-move-hud.js";
import { createPlayerAutoMove, bindAutoMoveManualCancellation, AUTO_MOVE_CANCEL_REASON, type AutoMoveIntent, type AutoMoveSnapshot } from "./player-auto-move.js";
import type { NavigationState, NavigationSnapshot } from "./navigation-state.js";
import type { Point } from "./route-solver.js";

export interface WorldAutoMoveOptions {
  navigation: NavigationState | null;
  navigationSpaceId(): string;
  campusSpaceId: string;
  getPosition(): Point;
  getElement(id: string): HTMLElement | null;
  windowTarget: Window;
  canUseAutoMove(): boolean;
  isMounted(): boolean;
  onGroundMount(): boolean;
  setAssist(intent: AutoMoveIntent): void;
  clearAssist(): void;
  observeAutoMove(state: AutoMoveSnapshot, event: string): void;
  observeNavigation(snapshot: NavigationSnapshot): void;
  showWorldStatus(message: string): void;
  shouldIgnoreEscape(): boolean;
}

export function createWorldAutoMove({
  navigation, navigationSpaceId, campusSpaceId, getPosition, getElement,
  windowTarget, canUseAutoMove, isMounted, onGroundMount, setAssist, clearAssist,
  observeAutoMove, observeNavigation, showWorldStatus, shouldIgnoreEscape
}: WorldAutoMoveOptions) {
  let playerAutoMove: ReturnType<typeof createPlayerAutoMove> | null = null;
  const autoMoveHud = getElement("auto-move-hud");
  const autoMoveHudTitle = getElement("auto-move-title");
  const autoMoveHudDetail = getElement("auto-move-detail");
  const autoMoveCancel = getElement("auto-move-cancel");
  const autoMoveResume = getElement("auto-move-resume");
  const renderPlayerAutoMoveHud = createAutoMoveHud({
    root: autoMoveHud, title: autoMoveHudTitle, detail: autoMoveHudDetail,
    cancelButton: autoMoveCancel, resumeButton: autoMoveResume,
    getState: () => playerAutoMove?.snapshot?.() ?? null,
    onGroundMount
  });
  const resumePlayerAutoMove = () => {
    if (!playerAutoMove?.paused || !navigation) return false;
    if (!canUseAutoMove()) {
      showWorldStatus(isMounted() && !onGroundMount()
        ? "비행 탈것 자동이동은 아직 지원하지 않아요"
        : "지금은 자동이동을 재개할 수 없어요");
      return false;
    }
    const snapshot = navigation.getSnapshot();
    const target = snapshot?.destination;
    if (!target) return false;
    navigation.setDestination(target, { position: getPosition(), spaceId: navigationSpaceId() });
    const resumed = playerAutoMove.resume(navigation.getSnapshot());
    if (!resumed) showWorldStatus("자동이동 경로를 다시 준비하지 못했어요");
    return resumed;
  };
  if (navigation) {
    playerAutoMove = createPlayerAutoMove({
      setAssist,
      clearAssist,
      requestReroute: target => {
        if (!navigation || !target) return false;
        navigation.setDestination(target, { position: getPosition(), spaceId: navigationSpaceId() });
        return true;
      }
    });
    playerAutoMove.onChange((state, event) => {
      renderPlayerAutoMoveHud();
      observeAutoMove(state, event);
      if (event === "reroute") showWorldStatus("길이 막혀 경로를 다시 찾고 있어요");
      else if (event === "pause") showWorldStatus("자동이동을 일시정지했어요");
      else if (event === "resume") showWorldStatus("현재 위치에서 자동이동을 재개했어요");
      else if (event === "cancel" && state.cancelReason === AUTO_MOVE_CANCEL_REASON.STUCK) {
        showWorldStatus("길이 막혀 자동이동을 멈췄어요");
      }
    });
    navigation.onChange(snapshot => {
      playerAutoMove?.syncNavigation(snapshot);
      if (snapshot.destination?.mapSourceId === campusSpaceId) observeNavigation(snapshot);
      renderPlayerAutoMoveHud();
    });
    const unbindAutoMoveManual = bindAutoMoveManualCancellation({
      autoMove: playerAutoMove,
      windowTarget,
      joystick: getElement("joystick"),
      jumpButton: getElement("jump"),
      descendButton: getElement("descend"),
      shouldIgnoreEscape
    });
    autoMoveCancel?.addEventListener("click", () => playerAutoMove?.pause(AUTO_MOVE_CANCEL_REASON.USER_CANCEL));
    autoMoveResume?.addEventListener("click", () => resumePlayerAutoMove());
    windowTarget.addEventListener("pagehide", event => { if (!event.persisted) unbindAutoMoveManual?.(); });
  }
  return playerAutoMove;
}
