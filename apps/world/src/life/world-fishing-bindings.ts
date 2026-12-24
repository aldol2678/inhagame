// Connect the fishing renderer to existing World UI and browser/scene lifecycle.
// No fishing state, reward arithmetic, authority, or authentication is owned here.
import type { WorldLifePanelOptions } from "./world-life-panels.js";

type EventSource = { on(event: "update", callback: () => void): unknown; off(event: "update", callback: () => void): unknown };
type EquipmentFrame = { enabled?: boolean; parent?: { enabled?: boolean } | null };
type Visuals = { setSuppressed(value: boolean): unknown; update(): unknown; destroy(): unknown; setOpen(open: boolean): unknown };
type Focus = { acquire(): unknown; release(): unknown };
type Readback = { refresh(reason: "fishing"): unknown };
type Peers = Pick<WorldLifePanelOptions, "lifeSkillBookPanel" | "attendancePanel" | "questJournal" | "dailyQuizPanel" | "shopPanel" | "inventoryPanel" | "mobilityBook" | "wardrobePanel" | "emoteMenu" | "chatPanel" | "playerCard" | "guestbookPanel">;
export interface WorldFishingOptions extends Peers {
  app: EventSource;
  window: Pick<Window, "addEventListener">;
  document: Pick<Document, "hidden">;
  player: { once(event: "destroy", callback: () => void): unknown };
  character: { getEquipmentAnchor(name: "ACCESSORY"): { parent?: EquipmentFrame | null } | null | undefined };
  fishingVisuals: Visuals;
  fishingInput: Focus;
  rooms(): { insideRoom: boolean; status(): { busy: boolean } };
  biryongRealm(): { inCampus?: boolean; busy?: boolean } | null | undefined;
  lobbyWorld: { active: boolean };
  lobbyTransition: { active: boolean };
  cinematic: { active: boolean };
  controller: { mounted: boolean };
  seats: { isSeated: boolean };
  lifeSkillBook: Readback;
  inventory: Readback;
}

export function createWorldFishingBindings(d: WorldFishingOptions) {
  let fishingPageHidden = false;
  const updateFishingVisuals = () => {
    const equipmentFrame = d.character.getEquipmentAnchor("ACCESSORY")?.parent;
    d.fishingVisuals.setSuppressed(fishingPageHidden || d.document.hidden || !equipmentFrame?.enabled ||
      !equipmentFrame?.parent?.enabled || d.rooms().insideRoom || d.rooms().status().busy || d.biryongRealm()?.inCampus === false ||
      d.biryongRealm()?.busy || d.lobbyWorld.active || d.lobbyTransition.active || d.cinematic.active || d.controller.mounted || d.seats.isSeated);
    d.fishingVisuals.update();
  };
  d.app.on("update", updateFishingVisuals);
  d.window.addEventListener("pagehide", event => {
    fishingPageHidden = true;
    d.fishingVisuals.setSuppressed(true);
    if (!event.persisted) { d.app.off("update", updateFishingVisuals); d.fishingVisuals.destroy(); }
  });
  d.window.addEventListener("pageshow", event => {
    if (event.persisted) { fishingPageHidden = false; updateFishingVisuals(); }
  });
  d.player.once("destroy", () => { d.app.off("update", updateFishingVisuals); d.fishingVisuals.destroy(); });

  return {
    onOpenChange(open: boolean) {
      d.fishingVisuals.setOpen(open);
      if (open) {
        d.fishingInput.acquire();
        d.lifeSkillBookPanel()?.setOpen(false);
        d.attendancePanel().setOpen(false);
        d.questJournal()?.setOpen(false);
        d.dailyQuizPanel().setOpen(false);
        d.shopPanel().setOpen(false);
        d.inventoryPanel().setOpen(false);
        d.mobilityBook().setOpen(false);
        d.wardrobePanel().setOpen(false);
        d.emoteMenu().setOpen(false);
        d.chatPanel().setOpen(false, { focus: false });
        d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
        return;
      }
      d.fishingInput.release();
    },
    // A settled catch changed Fishing XP and the carp stack: re-read the owning views.
    onSettled() {
      void d.lifeSkillBook.refresh("fishing");
      void d.inventory.refresh("fishing");
    }
  };
}
