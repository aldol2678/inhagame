export function createWorldHousingPanelBindings(d) {
    let cookingOpening = false;
    return {
        furniture(open) {
            if (open) {
                d.cookingFeature()?.panel.close({ restoreFocus: false });
                d.trophyDisplayPanel()?.close({ restoreFocus: false });
                d.seating.standUp("furniture-edit");
                d.furnitureInput.acquire();
                d.inventoryPanel().setOpen(false);
                d.shopPanel().setOpen(false);
                d.wardrobePanel().setOpen(false);
                d.dailyQuizPanel().setOpen(false);
                d.attendancePanel().setOpen(false);
                d.lifeSkillBookPanel()?.setOpen(false);
                d.fishingPanel()?.setOpen(false);
                d.questJournal()?.setOpen(false);
                d.emoteMenu().setOpen(false);
                d.chatPanel().setOpen(false, { focus: false });
                d.playerCard().close();
                void d.guestbookPanel().setOpen(false);
            }
            else {
                d.furnitureInput.release();
                d.moveOutOfFurniture();
                // The next edit session must read the latest revision after a conflicting draft.
                if (d.rooms().currentSpace === "ROOM_PERSONAL_BASIC" && d.roomFurniture()?.state().roomId)
                    void d.roomFurniture().refresh();
            }
        },
        trophy(open) {
            if (open) {
                d.trophyDisplayInput.acquire();
                d.emoteMenu().setOpen(false);
                d.chatPanel().setOpen(false, { focus: false });
                d.playerCard().close();
            }
            else
                d.trophyDisplayInput.release();
        },
        cooking(open) {
            if (!open) {
                d.cookingInput.release();
                return;
            }
            cookingOpening = true;
            try {
                d.trophyDisplayPanel()?.close({ restoreFocus: false });
                if (d.furnitureEditor()?.open)
                    d.furnitureEditor().forceClose();
                d.inventoryPanel().setOpen(false);
                d.shopPanel().setOpen(false);
                d.wardrobePanel().setOpen(false);
                d.mobilityBook().setOpen(false);
                d.dailyQuizPanel().setOpen(false);
                d.attendancePanel().setOpen(false);
                d.lifeSkillBookPanel()?.setOpen(false);
                d.fishingPanel()?.setOpen(false);
                d.questJournal()?.setOpen(false);
                d.fullMap()?.close();
                d.smartphone()?.close();
                d.emoteMenu().setOpen(false);
                d.chatPanel().setOpen(false, { focus: false });
                d.playerCard().close();
                void d.guestbookPanel().setOpen(false);
                d.cookingInput.acquire();
            }
            finally {
                cookingOpening = false;
            }
        },
        observeFocus(snapshot) {
            d.trophyDisplayPanel().observeFocus(snapshot);
            if (!cookingOpening && d.cookingFeature().panel.open && snapshot.topOwners.some(owner => owner !== "room-cooking"))
                d.cookingFeature().panel.close({ restoreFocus: false });
        },
        photoPageHide(event) {
            // BFCache keeps drafts; only the guided callback expires.
            if (event.persisted) {
                if (d.furnitureEditor()?.guided)
                    d.furnitureEditor().detachGuide();
            }
            else {
                if (d.furnitureEditor()?.guided)
                    d.furnitureEditor().forceClose();
                d.roomPhotoStory().destroy();
            }
        },
        housingPageHide() {
            d.cookingFeature().reset();
            d.trophyDisplayPanel().close({ restoreFocus: false });
            d.trophyDisplay().reset();
        },
        beforeUnload(event) {
            const state = d.roomFurniture().state();
            if (state.editing && (state.dirty || state.pending)) {
                event.preventDefault();
                event.returnValue = "";
            }
        }
    };
}
