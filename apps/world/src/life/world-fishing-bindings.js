export function createWorldFishingBindings(d) {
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
        if (!event.persisted) {
            d.app.off("update", updateFishingVisuals);
            d.fishingVisuals.destroy();
        }
    });
    d.window.addEventListener("pageshow", event => {
        if (event.persisted) {
            fishingPageHidden = false;
            updateFishingVisuals();
        }
    });
    d.player.once("destroy", () => { d.app.off("update", updateFishingVisuals); d.fishingVisuals.destroy(); });
    return {
        onOpenChange(open) {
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
