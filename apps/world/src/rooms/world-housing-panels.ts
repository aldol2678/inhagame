// World presentation/lifecycle composition only: retain the existing panel ordering,
// focus owners, synchronous reentrancy guard and BFCache handling. No persistence authority.
import type { WorldLifePanelOptions } from "../life/world-life-panels.js";

type Focus = { acquire(): unknown; release(): unknown };
type CloseOptions = { restoreFocus: false };
type FurnitureEditor = { readonly open: boolean; readonly guided: boolean; forceClose(): unknown; detachGuide(): unknown };
type FurnitureClient = { state(): { roomId?: string | null; editing: boolean; dirty: boolean; pending: boolean }; refresh(): unknown };
type TrophyPanel = { close(options: CloseOptions): unknown; observeFocus(snapshot: FocusSnapshot): unknown };
type CookingFeature = { panel: { open: boolean; close(options: CloseOptions): unknown }; reset(): unknown };
export type FocusSnapshot = { topOwners: readonly string[] };
type Peers = Pick<WorldLifePanelOptions, "inventoryPanel" | "shopPanel" | "wardrobePanel" | "mobilityBook" | "dailyQuizPanel" | "attendancePanel" | "lifeSkillBookPanel" | "fishingPanel" | "questJournal" | "emoteMenu" | "chatPanel" | "playerCard" | "guestbookPanel">;

export interface WorldHousingPanelOptions extends Peers {
  furnitureInput: Focus;
  trophyDisplayInput: Focus;
  cookingInput: Focus;
  rooms(): { currentSpace: string };
  furnitureEditor(): FurnitureEditor | null | undefined;
  roomFurniture(): FurnitureClient | null | undefined;
  cookingFeature(): CookingFeature | null | undefined;
  trophyDisplayPanel(): TrophyPanel | null | undefined;
  trophyDisplay(): { reset(): unknown };
  roomPhotoStory(): { destroy(): unknown };
  fullMap(): { close(): unknown } | null | undefined;
  smartphone(): { close(): unknown } | null | undefined;
  seating: { standUp(reason: "furniture-edit"): unknown };
  moveOutOfFurniture(): unknown;
}

export function createWorldHousingPanelBindings(d: WorldHousingPanelOptions) {
  let cookingOpening = false;
  return {
    furniture(open: boolean) {
      if (open) {
        d.cookingFeature()?.panel.close({ restoreFocus: false });
        d.trophyDisplayPanel()?.close({ restoreFocus: false });
        d.seating.standUp("furniture-edit");
        d.furnitureInput.acquire();
        d.inventoryPanel().setOpen(false); d.shopPanel().setOpen(false); d.wardrobePanel().setOpen(false);
        d.dailyQuizPanel().setOpen(false); d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false); d.fishingPanel()?.setOpen(false); d.questJournal()?.setOpen(false);
        d.emoteMenu().setOpen(false); d.chatPanel().setOpen(false, { focus: false }); d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
      } else {
        d.furnitureInput.release(); d.moveOutOfFurniture();
        // The next edit session must read the latest revision after a conflicting draft.
        if (d.rooms().currentSpace === "ROOM_PERSONAL_BASIC" && d.roomFurniture()?.state().roomId) void d.roomFurniture()!.refresh();
      }
    },
    trophy(open: boolean) {
      if (open) {
        d.trophyDisplayInput.acquire();
        d.emoteMenu().setOpen(false); d.chatPanel().setOpen(false, { focus: false }); d.playerCard().close();
      } else d.trophyDisplayInput.release();
    },
    cooking(open: boolean) {
      if (!open) { d.cookingInput.release(); return; }
      cookingOpening = true;
      try {
        d.trophyDisplayPanel()?.close({ restoreFocus: false });
        if (d.furnitureEditor()?.open) d.furnitureEditor()!.forceClose();
        d.inventoryPanel().setOpen(false); d.shopPanel().setOpen(false); d.wardrobePanel().setOpen(false); d.mobilityBook().setOpen(false);
        d.dailyQuizPanel().setOpen(false); d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false);
        d.fishingPanel()?.setOpen(false); d.questJournal()?.setOpen(false);
        d.fullMap()?.close(); d.smartphone()?.close();
        d.emoteMenu().setOpen(false); d.chatPanel().setOpen(false, { focus: false }); d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
        d.cookingInput.acquire();
      } finally { cookingOpening = false; }
    },
    observeFocus(snapshot: FocusSnapshot) {
      d.trophyDisplayPanel()!.observeFocus(snapshot);
      if (!cookingOpening && d.cookingFeature()!.panel.open && snapshot.topOwners.some(owner => owner !== "room-cooking"))
        d.cookingFeature()!.panel.close({ restoreFocus: false });
    },
    photoPageHide(event: Pick<PageTransitionEvent, "persisted">) {
      // BFCache keeps drafts; only the guided callback expires.
      if (event.persisted) { if (d.furnitureEditor()?.guided) d.furnitureEditor()!.detachGuide(); }
      else {
        if (d.furnitureEditor()?.guided) d.furnitureEditor()!.forceClose();
        d.roomPhotoStory().destroy();
      }
    },
    housingPageHide() {
      d.cookingFeature()!.reset(); d.trophyDisplayPanel()!.close({ restoreFocus: false }); d.trophyDisplay().reset();
    },
    beforeUnload(event: Pick<BeforeUnloadEvent, "preventDefault" | "returnValue">) {
      const state = d.roomFurniture()!.state();
      if (state.editing && (state.dirty || state.pending)) { event.preventDefault(); event.returnValue = ""; }
    }
  };
}
