// World transition composition only; scene mutation, admission policy, authority and
// rollback remain in the existing room/Biryong transition controllers and adapters.
import { AUTO_MOVE_CANCEL_REASON } from "../navigation/player-auto-move.js";
import type { WorldLifePanelOptions } from "../life/world-life-panels.js";

type Focus = { acquire(): unknown; release(): unknown };
type HideEvent = { persisted: boolean };
type Peers = Pick<WorldLifePanelOptions, "inventoryPanel" | "shopPanel" | "mobilityBook" | "wardrobePanel" |
  "dailyQuizPanel" | "attendancePanel" | "lifeSkillBookPanel" | "fishingPanel" | "questJournal" |
  "emoteMenu" | "chatPanel" | "playerCard" | "guestbookPanel">;
type Reset = { reset(): unknown };
type Destroy = { destroy(): unknown };
type Close = { close(): unknown };
type Suspend = { suspend(): unknown };
type Maybe<T> = T | null | undefined;
export interface WorldRegionBindingsOptions extends Peers {
  roomTransitionInput: Focus;
  biryongRegionTransitionInput: Focus;
  roomLoadingOverlay: { hide(): unknown; isVisible(): boolean; show(options: { onCancel(): unknown }): unknown; stage(text: string): unknown };
  showWorldStatus(message: string): unknown;
  personalRoomInteraction(): Maybe<{ cancelOpen?(): unknown }>;
  rooms(): Maybe<{ cancelPending?(): unknown }>;
  dormShop(): { cancel(): unknown; destroy(): unknown };
  unbindDormShopAccount(): unknown;
  unbindDormShopFocus(): unknown;
  dormShopVendor(): Destroy;
  cookingFeature(): Maybe<Reset>;
  trophyDisplayPanel(): Maybe<{ close(options: {restoreFocus:false}): unknown }>;
  furnitureEditor(): Maybe<{ forceClose(): unknown }>;
  playerAutoMove(): Maybe<{ pause(reason: typeof AUTO_MOVE_CANCEL_REASON.TRANSPORT): unknown }>;
  backgateTransitPanel(): { setOpen(open: false, options: {restoreFocus:false}): unknown };
  fullMap(): Maybe<{close?(): unknown}>;
  zoneEl: { textContent: string | null };
  bodyDataset(): { space?: string; worldRegion?: string };
  biryongPerformance(): Suspend;
  biryongRelationships(): { refresh(reason: "region-enter"): unknown };
  biryongRealm(): Maybe<{ cancelResume(): unknown; dispose(): unknown }>;
  biryongVillageDialogue(): Maybe<Close & Destroy>;
  biryongVillageNpcs(): Maybe<Destroy>;
}
export function createWorldRegionBindings(d: WorldRegionBindingsOptions) {
  // Both adapters intentionally close the same peers in this exact order.
  function closeSharedPanels() {
    d.cookingFeature()?.reset();
    d.trophyDisplayPanel()?.close({ restoreFocus: false });
    d.furnitureEditor()?.forceClose();
    d.emoteMenu().setOpen(false);
    d.chatPanel().setOpen(false, { focus: false });
    d.playerCard().close();
    void d.guestbookPanel().setOpen(false);
    d.shopPanel().setOpen(false);
    d.inventoryPanel().setOpen(false);
    d.mobilityBook().setOpen(false);
    d.wardrobePanel().setOpen(false);
    d.dailyQuizPanel().setOpen(false);
    d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false); d.fishingPanel()?.setOpen(false);
    d.questJournal()?.setOpen(false);
  }
  return {
    roomPageHide() {
      d.personalRoomInteraction()?.cancelOpen?.();
      d.rooms()?.cancelPending?.();
    },
    roomPreparationChange({ active, text }: { active: boolean; text?: string }) {
      if (!active) { d.roomLoadingOverlay.hide(); return; }
      if (!d.roomLoadingOverlay.isVisible()) d.roomLoadingOverlay.show({ onCancel: () => d.rooms()!.cancelPending!() });
      if (text) d.roomLoadingOverlay.stage(text === "furniture" ? "저장된 가구 배치 확인 중" :
        text === "visuals" ? "방과 가구 모습 준비 중" : text);
    },
    roomError({ recovered }: { recovered: boolean }) {
      return d.showWorldStatus(recovered
        ? "방을 전환하지 못했어요. 이전 위치에서 다시 시도해 주세요."
        : "방 전환을 복구하지 못했어요. 새로고침해 주세요.");
    },
    roomBusy(busy: boolean) {
      if (busy) {
        // Forced transitions supersede the old door authority lookup before ownership.
        d.personalRoomInteraction()?.cancelOpen?.();
        d.roomTransitionInput.acquire();
      } else d.roomTransitionInput.release();
    },
    roomClosePanels() {
      d.dormShop().cancel();
      closeSharedPanels();
    },
    getLocationLabel() { return d.zoneEl.textContent; },
    setLocationLabel(text: string | null) { d.zoneEl.textContent = text; },
    markSpace(id: string | null) {
      if (id) d.bodyDataset().space = id; else delete d.bodyDataset().space;
    },
    biryongError({ recovered }: { recovered: boolean }) {
      return d.showWorldStatus(recovered
        ? "지역 이동을 완료하지 못해 원래 위치로 돌아왔어요. 다시 시도해 주세요."
        : "지역 이동을 복구하지 못했어요. 새로고침해 주세요.");
    },
    biryongBusy(busy: boolean) {
      if (busy) d.biryongRegionTransitionInput.acquire();
      else d.biryongRegionTransitionInput.release();
    },
    biryongClosePanels() {
      d.playerAutoMove()?.pause(AUTO_MOVE_CANCEL_REASON.TRANSPORT);
      d.backgateTransitPanel().setOpen(false, { restoreFocus: false });
      d.fullMap()?.close?.();
      closeSharedPanels();
    },
    markRegion(id: string) {
      d.biryongPerformance().suspend();
      d.bodyDataset().worldRegion = id;
      d.fullMap()?.close?.();
    },
    biryongChange(status: { inBiryong: boolean }) {
      if (status.inBiryong) void d.biryongRelationships().refresh("region-enter");
      else d.biryongVillageDialogue()?.close();
    },
    biryongPageHide(event: HideEvent) {
      d.biryongRealm()?.cancelResume();
      if (!event.persisted) {
        d.biryongRealm()?.dispose();
        d.biryongVillageDialogue()?.destroy();
        d.biryongVillageNpcs()?.destroy();
      }
    },
    dormShopPageHide(event: HideEvent) {
      d.dormShop().cancel();
      if (!event.persisted) {
        d.unbindDormShopAccount(); d.unbindDormShopFocus();
        d.dormShop().destroy(); d.dormShopVendor().destroy();
      }
    }
  };
}
type Callback = () => void;
export interface BiryongVisualLifecycleOptions {
  app: { off(name: "update" | "postrender", listener: Callback): unknown; once(name:"destroy", listener: Callback): unknown };
  document: { removeEventListener(name:"visibilitychange", listener: Callback): unknown };
  window: { addEventListener(name:"pagehide", listener:(event: HideEvent) => void): unknown };
  updateBiryongDensity: Callback;
  updateBiryongLighting: Callback;
  updateBiryongAtmosphere: Callback;
  updateBiryongPerformance: Callback;
  suspendBiryongPerformance: Callback;
  biryongAtmosphere: Destroy;
  biryongVisualLighting: Destroy;
  biryongRealmScene: {environmentDensity: Destroy};
  biryongPerformance: Suspend & Reset;
}
// Non-persisted teardown releases the region experiment; BFCache retains its live graph.
export function bindBiryongVisualLifecycle(d: BiryongVisualLifecycleOptions) {
  let biryongVisualDestroyed = false;
  function destroyBiryongVisualLab() {
    if (biryongVisualDestroyed) return;
    biryongVisualDestroyed = true;
    d.app.off("update", d.updateBiryongDensity);
    d.app.off("update", d.updateBiryongLighting);
    d.app.off("update", d.updateBiryongAtmosphere);
    d.app.off("postrender", d.updateBiryongPerformance);
    d.document.removeEventListener("visibilitychange", d.suspendBiryongPerformance);
    d.biryongAtmosphere.destroy();
    d.biryongVisualLighting.destroy();
    d.biryongRealmScene.environmentDensity.destroy();
    d.biryongPerformance.reset();
  }
  d.window.addEventListener("pagehide", event => {
    d.biryongPerformance.suspend();
    if (!event.persisted) destroyBiryongVisualLab();
  });
  d.app.once("destroy", destroyBiryongVisualLab);
}
